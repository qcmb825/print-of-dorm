# -*- coding: utf-8 -*-
"""routes/preview.py —— 文件预览（kkFileView 代理）。

浏览器永远只访问 Flask（8080）；kkFileView 只监听回环 127.0.0.1:660。
一条预览链路分成四步：

  1. 前端调用 `GET /api/preview/ticket/order/<order_id>/file/<file_id>`
     （或预设的 `.../ticket/preset/<preset_id>`），服务端校验登录态与归属，
     签出一张短时票据（HMAC，绑定用户、目标文件、过期时间）。
  2. 前端把 iframe 指向 `/api/preview/kk/<ticket>/onlinePreview?...`。
  3. Flask 代理层校验票据与当前用户一致，**忽略浏览器传来的 url 参数**，
     自己构造指向内部源文件接口的签名 URL，再附带 `kk.key` 去请求 kkFileView。
  4. kkFileView 需要读取源文件时，访问 `/api/preview-source/<ticket>/<name>`；
     该接口只允许回环来源、校验签名与过期时间，并按票里的目标重新查库取文件。

这样 kkFileView 既不可被反向代理直接暴露（它只监听回环），
也不能被当成任意 URL 的 SSRF 预览器（`onlinePreview`/`getCorsFile` 的源地址由服务端写死）。
"""

import base64
import hashlib
import hmac
import io
import mimetypes
import os
import zipfile
import posixpath
import re
import socket
import time
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urlencode, urlparse
from urllib.request import ProxyHandler, Request, build_opener

from flask import Blueprint, Response, g, jsonify, request, send_file, stream_with_context

from auth import login_required
from config import (KKFILEVIEW_BASE_URL, KKFILEVIEW_KEY, PRESET_DOC_FOLDER,
                    PREVIEW_DOCX_NORMALIZE_GRID, PREVIEW_ENABLED,
                    PREVIEW_INTERNAL_BASE_URL, PREVIEW_PROXY_TIMEOUT,
                    PREVIEW_PUBLIC_BASE_URL, PREVIEW_TICKET_TTL_SECONDS,
                    ROLE_ADMIN, ROLE_SUPER, SECRET_KEY, UPLOAD_FOLDER, logger)
from db import db_conn, files_for_orders, find_preset
from security import client_ip, security_event
from utils import resolve_contained_file

bp = Blueprint('preview', __name__)

# 代理层只放行这些 kkFileView 路径前缀/精确端点。
# 文件上传、删除、建目录、队列任务、首页与监控端点全部拒绝 ——
# 它们要么是写操作，要么会把 kkFileView 的管理面暴露出来。
_FORBIDDEN_FIRST_SEGMENTS = frozenset({
    'actuator', 'addtask', 'createfolder', 'deletefile', 'fileupload',
    'listfiles', 'index', 'record', 'sponsor', 'integrated', 'contact',
    'picturespreview',
})

_LOOPBACK_ADDRS = frozenset({'127.0.0.1', '::1', '::ffff:127.0.0.1'})

# 访问回环 kkFileView 的请求必须绕过系统/环境代理，否则代理可能把 127.0.0.1:660
# 的请求改道到外部；与 printer.py 的处理保持一致。
_NO_PROXY_OPENER = build_opener(ProxyHandler({}))



def _signing_secret():
    return ('print-of-dorm-preview:' + (SECRET_KEY or '')).encode('utf-8')


def _sign(payload):
    return hmac.new(_signing_secret(), payload.encode('utf-8'), hashlib.sha256).hexdigest()[:40]


_PENDING_TOKEN_RE = re.compile(r'^[0-9a-f]{32}$')


def make_ticket(kind, object_id, file_id, user_id, ttl=None):
    """签一张预览票据：`<kind>.<object_id>.<file_id>.<user_id>.<exp>.<sig>`。"""
    expires = int(time.time()) + int(ttl if ttl is not None else PREVIEW_TICKET_TTL_SECONDS)
    payload = '%s.%d.%d.%d.%d' % (kind, int(object_id), int(file_id), int(user_id), expires)
    return payload + '.' + _sign(payload)


def make_pending_ticket(token, user_id, ttl=None):
    """预上传文件（还没下单）的预览票据：`u.<user_id>.<token>.<exp>.<sig>`。"""
    expires = int(time.time()) + int(ttl if ttl is not None else PREVIEW_TICKET_TTL_SECONDS)
    payload = 'u.%d.%s.%d' % (int(user_id), token, expires)
    return payload + '.' + _sign(payload)


def parse_ticket(ticket):
    """验票，返回 `(payload_dict, reason)`；失败时 payload 为 None。

    reason: 'bad'（格式/签名不对）、'expired'（过期）。
    两种形状：
      · 订单 / 预设：`<o|p>.<object_id>.<file_id>.<user_id>.<exp>.<sig>`
      · 预上传文件：`u.<user_id>.<token>.<exp>.<sig>`
    """
    parts = (ticket or '').split('.')
    if len(parts) == 5 and parts[0] == 'u':
        _, user_text, token, exp_text, sig = parts
        payload = '.'.join(parts[:4])
        if not hmac.compare_digest(sig, _sign(payload)):
            return None, 'bad'
        try:
            user_id = int(user_text)
            expires = int(exp_text)
        except (TypeError, ValueError):
            return None, 'bad'
        if not _PENDING_TOKEN_RE.match(token or ''):
            return None, 'bad'
        if expires < int(time.time()):
            return None, 'expired'
        return {
            'kind': 'u',
            'token': token,
            'user_id': user_id,
            'expires': expires,
        }, None
    if len(parts) != 6:
        return None, 'bad'
    kind, object_id, file_id, user_id, exp_text, sig = parts
    if kind not in ('o', 'p'):
        return None, 'bad'
    payload = '.'.join(parts[:5])
    if not hmac.compare_digest(sig, _sign(payload)):
        return None, 'bad'
    try:
        object_id = int(object_id)
        file_id = int(file_id)
        user_id = int(user_id)
        expires = int(exp_text)
    except (TypeError, ValueError):
        return None, 'bad'
    if expires < int(time.time()):
        return None, 'expired'
    return {
        'kind': kind,
        'object_id': object_id,
        'file_id': file_id,
        'user_id': user_id,
        'expires': expires,
    }, None


_DOCX_NORM_SUFFIX = '-docgrid-v2'
_DOC_GRID_LINES_RE = re.compile(rb'<w:docGrid\b[^>]*\bw:type=(["\x27])lines\1')
_DOC_GRID_TYPE_RE = re.compile(rb'(<w:docGrid\b[^>]*\bw:type=(["\x27]))lines(\2)')
_TBL_PR_RE = re.compile(rb'<w:tblPr\b[^>]*>.*?</w:tblPr>', re.S)
_TBLP_PR_RE = re.compile(rb'<w:tblpPr\b[^>]*/>')
_TBL_IND_RE = re.compile(rb'<w:tblInd\b[^>]*/>')
_TBL_W_RE = re.compile(rb'<w:tblW\b[^>]*/>')
_PG_MAR_LEFT_RE = re.compile(rb'<w:pgMar\b[^>]*\bw:left="(\d+)"[^>]*/>')
_XML_ATTR_RE = re.compile(rb'\bw:([A-Za-z0-9]+)="([^"]*)"')


def _preview_filename(kind, object_id, file_id, original_name, token=None):
    """给 kkFileView 用的稳定文件名。

    kkFileView 按文件名缓存下载/转换结果，直接拿原始文件名会撞名
    （两张订单都有「a.pdf」时第二张会命中第一张的缓存）。所以用目标 id 组成
    前缀，同时保留扩展名给 kkFileView 识别文件类型。

    开启 DOCX 兼容性规范化时给 .docx 加版本后缀：kkFileView 的转换缓存
    按源文件名生成，后缀变化会让旧的缓存自然失效、重新转换。
    """
    orig = original_name or ''
    ext = orig.rsplit('.', 1)[-1].lower() if '.' in orig else ''
    if not ext or not ext.isalnum() or len(ext) > 10:
        ext = 'bin'
    if kind == 'o':
        base = 'order-%d-file-%d' % (object_id, file_id)
    elif kind == 'u':
        base = 'upload-%s' % ((token or '')[:16])
    else:
        base = 'preset-%d' % object_id
    if ext == 'docx' and PREVIEW_DOCX_NORMALIZE_GRID:
        base += _DOCX_NORM_SUFFIX
    return '%s.%s' % (base, ext)


def _normalize_docx_tables(doc, left_margin):
    """把 Word 的浮动表格（w:tblpPr）在预览副本里改为按页面左边距定位的内联表格。

    LibreOffice 忽略 w:tblpPr 里的水平位置（tblpX），会把表格贴到页边距内侧；
    Word 则按 horzAnchor=page 时的 tblpX（相对页面左缘）摆放。这里把浮动表格
    转成内联表格，并用 tblInd = tblpX - leftMargin 还原 Word 的位置。

    只在 vertAnchor=text（随段落流动）且 horzAnchor=page/margin 时转换，
    其他锚定方式保持原样（无法用内联缩进等价表达）。
    """
    try:
        if not _TBL_PR_RE.search(doc):
            return doc

        def fix_tbl(match):
            block = match.group(0)
            pos = _TBLP_PR_RE.search(block)
            if not pos:
                return block
            attrs = {k.decode('ascii'): v.decode('ascii')
                     for k, v in _XML_ATTR_RE.findall(pos.group(0))}
            horz = (attrs.get('horzAnchor') or 'text').lower()
            vert = (attrs.get('vertAnchor') or 'text').lower()
            raw_x = attrs.get('tblpX', '')
            if vert != 'text' or horz not in ('page', 'margin'):
                return block
            try:
                tblp_x = int(raw_x)
            except (TypeError, ValueError):
                return block
            if horz == 'page':
                indent = tblp_x - int(left_margin)
            else:
                indent = tblp_x
            new_block = _TBLP_PR_RE.sub(b'', block)
            indent_tag = ('<w:tblInd w:w="%d" w:type="dxa"/>' % indent).encode('ascii')
            if _TBL_IND_RE.search(new_block):
                new_block = _TBL_IND_RE.sub(indent_tag, new_block, count=1)
            else:
                m_w = _TBL_W_RE.search(new_block)
                if m_w:
                    new_block = (new_block[:m_w.end()] + indent_tag
                                 + new_block[m_w.end():])
                else:
                    # 没有 tblW 时插在 tblPr 开标签之后
                    end_tag = new_block.find(b'>')
                    new_block = new_block[:end_tag + 1] + indent_tag + new_block[end_tag + 1:]
            return new_block

        return _TBL_PR_RE.sub(fix_tbl, doc)
    except Exception as exc:  # noqa: BLE001
        logger.warning('预览 DOCX 表格定位规范化失败：%s', exc.__class__.__name__)
        return doc


def _normalize_docx_preview_bytes(raw):
    """只作用于预览副本的 DOCX 兼容性规范化：
      1. docGrid 的 type=lines -> type=default（缓解 LibreOffice 分页偏移）；
      2. 浮动表格按 Word 的 tblpX 还原水平位置（改为内联 + tblInd）。
    其余 zip 成员原样保留；不需要改或读不出来时返回原字节。"""
    try:
        with zipfile.ZipFile(io.BytesIO(raw)) as zf:
            names = zf.namelist()
            if 'word/document.xml' not in names:
                return raw
            doc = zf.read('word/document.xml')
            new_doc = doc
            if _DOC_GRID_LINES_RE.search(new_doc):
                new_doc = _DOC_GRID_TYPE_RE.sub(rb'\1default\3', new_doc)
            left_match = _PG_MAR_LEFT_RE.search(new_doc)
            left_margin = int(left_match.group(1)) if left_match else 0
            new_doc = _normalize_docx_tables(new_doc, left_margin)
            if new_doc == doc:
                return raw
            out = io.BytesIO()
            with zipfile.ZipFile(out, 'w') as zout:
                for info in zf.infolist():
                    data = new_doc if info.filename == 'word/document.xml' else zf.read(info.filename)
                    # 保留压缩方式，避免整包重新按默认方式压缩后体积明显变化
                    zout.writestr(info.filename, data,
                                  compress_type=info.compress_type or zipfile.ZIP_DEFLATED)
            return out.getvalue()
    except Exception as exc:  # noqa: BLE001 - 预览宁可退回原文件，也不能 500
        logger.warning('预览 DOCX 规范化失败，按原文件发送：%s', exc.__class__.__name__)
        return raw


# 旧名字保留给已有调用/测试；等同预览副本规范化。
_normalize_docx_grid_bytes = _normalize_docx_preview_bytes


_WORD_EXTENSIONS = ('doc', 'docx')
_WORD_PREVIEW_NOTICE = 'Word 文档由 LibreOffice 渲染，版式与分页可能与 Microsoft Word 略有差异。'


def _is_word_filename(name):
    lower = (name or '').lower()
    return '.' in lower and lower.rsplit('.', 1)[-1] in _WORD_EXTENSIONS


def _word_notice_for(name):
    return _WORD_PREVIEW_NOTICE if _is_word_filename(name) else ''


def _target_preview_filename(payload, original_name):
    return _preview_filename(
        payload['kind'], payload.get('object_id'), payload.get('file_id'),
        original_name, token=payload.get('token'))


def _is_own_converted_path(local_safe, expected_name):
    """转换产物只能取当前票据自己那份：`order-X-file-Y*` / `preset-X*`。

    kkFileView 的缓存文件名由下载时的文件名派生（例如 `order-3-file-3.docx`
    转成 `order-3-file-3docx.pdf`，PDF 转图目录是 `order-3-file-3docx/0.jpg`）。
    票据自己那份之外的一律拒绝，避免登录用户借缓存名读取别人的转换结果。
    """
    first = local_safe.split('/', 1)[0]
    if not expected_name or not first:
        return False
    dot = expected_name.rfind('.')
    stem = expected_name[:dot] if dot > 0 else expected_name
    ext = expected_name[dot + 1:] if dot > 0 else ''
    allowed_roots = {expected_name, stem}
    if ext:
        allowed_roots.add(stem + ext)
    for root in allowed_roots:
        if first == root or first.startswith(root + '.'):
            return True
    return False


def _contained_file(root, path_value):
    """绝对路径必须位于 root 内且真实存在；否则返回 None 并留安全事件。"""
    if not path_value:
        return None
    root_path = Path(root).resolve()
    try:
        path = Path(path_value).resolve()
        path.relative_to(root_path)
    except (OSError, ValueError):
        security_event('preview_path_blocked',
                       '预览文件路径不在允许目录内（root=%s）' % os.path.basename(str(root_path)))
        return None
    return path if path.is_file() else None


def _resolve_target(payload):
    """按票据里的目标重新查库并定位文件，返回 `(path, original_name)` 或 `(None, None)`。"""
    if payload['kind'] == 'u':
        # 预上传文件（还没下单）：住在 UPLOAD_FOLDER/.pending/<user_id>/，按票据里的
        # user_id + token 直接定位；token 只在本账号目录里存在。
        from .estimate import lookup_pending
        found = lookup_pending(payload['user_id'], payload['token'])
        if found is None:
            return None, None
        path = _contained_file(UPLOAD_FOLDER, found[0])
        if path is None:
            return None, None
        return path, os.path.basename(found[0])

    if payload['kind'] == 'o':
        with db_conn() as conn:
            row = conn.execute('SELECT id, filename, file_path FROM orders WHERE id = ?',
                               (payload['object_id'],)).fetchone()
            if row is None:
                return None, None
            listed = files_for_orders(conn, [row['id']]).get(row['id'], [])
        target = next((entry for entry in listed if entry['id'] == payload['file_id']), None)
        if target is None:
            # 老库回填之前留下的行兜底：只认第一份（file_id 由票据固定）
            if listed or not row['file_path']:
                return None, None
            target = {'filename': row['filename'], 'file_path': row['file_path']}
        path = _contained_file(UPLOAD_FOLDER, target['file_path'])
        if path is None:
            return None, None
        return path, target['filename']

    if payload['kind'] == 'p':
        with db_conn() as conn:
            row = find_preset(conn, payload['object_id'])
        if row is None:
            return None, None
        doc_file = row['doc_file'] if 'doc_file' in row.keys() else None
        path = resolve_contained_file(PRESET_DOC_FOLDER, doc_file)
        if path is None:
            return None, None
        name = (row['doc_name'] if 'doc_name' in row.keys() else None) or doc_file
        return path, name

    return None, None


def _source_url(ticket, payload):
    """kkFileView 拉取源文件时使用的内部签名 URL。

    文件名放在 URL 路径末尾，kkFileView 靠后缀识别类型；它只是目标 id 拼出来的
    稳定别名，真实文件由票据查库得到，不接受客户端指定路径。
    """
    _, original = _resolve_target(payload)
    filename = _target_preview_filename(payload, original)
    return '%s/api/preview-source/%s/%s' % (
        PREVIEW_INTERNAL_BASE_URL.rstrip('/'), ticket, quote(filename))


def _kkfileview_reachable():
    """给前端一个明确的「预览服务没起来」提示，而不是等 iframe 超时。"""
    parsed = urlparse(KKFILEVIEW_BASE_URL)
    host = parsed.hostname or '127.0.0.1'
    port = parsed.port or (443 if parsed.scheme == 'https' else 80)
    try:
        with socket.create_connection((host, port), timeout=1.0):
            return True
    except OSError:
        return False


def _preview_ready_response():
    if not PREVIEW_ENABLED:
        return jsonify({'code': 503, 'msg': '文件预览服务未启用'}), 503
    if not KKFILEVIEW_KEY:
        return jsonify({'code': 503, 'msg': '文件预览服务尚未配置（缺少 KKFILEVIEW_KEY）'}), 503
    if not _kkfileview_reachable():
        return jsonify({'code': 503, 'msg': '预览服务暂不可用，请稍后重试'}), 503
    return None


def _is_staff():
    return g.user['role'] in (ROLE_ADMIN, ROLE_SUPER)


def _ticket_payload(ticket, filename, notice=None):
    base = '/api/preview/kk/%s/' % ticket
    payload = {
        'code': 0,
        'ticket': ticket,
        'filename': filename or '',
        'url': base + 'onlinePreview?officePreviewType=pdf',
    }
    if notice is None:
        notice = _word_notice_for(filename)
    if notice:
        payload['notice'] = notice
    return jsonify(payload)


def _html_error(status, message):
    body = (
        '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>文件预览</title>'
        '<style>body{margin:0;padding:32px;font-family:system-ui,"Microsoft YaHei",sans-serif;'
        'background:#f8f7f4;color:#1b1917}div{max-width:420px;margin:10vh auto;text-align:center}'
        '</style></head><body><div><p>%s</p></div></body></html>'
    ) % (str(message).replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;'))
    resp = Response(body, status=status, mimetype='text/html')
    resp.headers['X-Frame-Options'] = 'SAMEORIGIN'
    return resp


# ---------------------------------------------------------------------------
# 票据入口（登录 + 归属校验）
# ---------------------------------------------------------------------------

@bp.get('/api/preview/ticket/order/<int:order_id>/file/<int:file_id>')
@login_required
def api_preview_order_file_ticket(order_id, file_id):
    ready = _preview_ready_response()
    if ready is not None:
        return ready
    with db_conn() as conn:
        row = conn.execute(
            'SELECT id, user_id, filename, file_path FROM orders WHERE id = ?',
            (order_id,)).fetchone()
        if row is None:
            return jsonify({'code': 404, 'msg': '订单不存在'}), 404
        if not _is_staff() and row['user_id'] != g.user['id']:
            security_event('preview_denied',
                           'uid=%s 试图预览他人订单 #%s 的文件'
                           % (g.user['id'], order_id))
            return jsonify({'code': 403, 'msg': '没有权限预览这份文件'}), 403
        listed = files_for_orders(conn, [order_id]).get(order_id, [])
        target = next((entry for entry in listed if entry['id'] == file_id), None)
        if target is None:
            if listed or not row['file_path'] or not row['filename']:
                return jsonify({'code': 404, 'msg': '这一单里没有这份文件'}), 404
            target = {'id': file_id, 'filename': row['filename'], 'file_path': row['file_path']}
    path = _contained_file(UPLOAD_FOLDER, target['file_path'])
    if path is None:
        return jsonify({'code': 404, 'msg': '文件不存在或已被清理'}), 404
    ticket = make_ticket('o', order_id, file_id, g.user['id'])
    logger.info('预览票据签发：订单 #%s 文件 #%s 预览人=%s 角色=%s ip=%s',
                order_id, file_id, g.user['nickname'], g.user['role'], client_ip())
    return _ticket_payload(ticket, target['filename'])


@bp.get('/api/preview/ticket/preset/<int:preset_id>')
@login_required
def api_preview_preset_doc_ticket(preset_id):
    ready = _preview_ready_response()
    if ready is not None:
        return ready
    with db_conn() as conn:
        row = find_preset(conn, preset_id)
    if row is None:
        return jsonify({'code': 404, 'msg': '这条打印服务不存在'}), 404
    doc_file = row['doc_file'] if 'doc_file' in row.keys() else None
    path = resolve_contained_file(PRESET_DOC_FOLDER, doc_file)
    if path is None:
        return jsonify({'code': 404, 'msg': '这条服务没有附带文档'}), 404
    name = (row['doc_name'] if 'doc_name' in row.keys() else None) or doc_file
    ticket = make_ticket('p', preset_id, 0, g.user['id'])
    logger.info('预览票据签发：预设 #%s 文档 预览人=%s 角色=%s ip=%s',
                preset_id, g.user['nickname'], g.user['role'], client_ip())
    return _ticket_payload(ticket, name)


@bp.get('/api/preview/ticket/pending/<token>')
@login_required
def api_preview_pending_file_ticket(token):
    """预上传文件（还没下单）的预览票据：只能预览本人 .pending 目录里的文件。"""
    ready = _preview_ready_response()
    if ready is not None:
        return ready
    from .estimate import lookup_pending
    found = lookup_pending(g.user['id'], token)
    if found is None:
        return jsonify({'code': 404, 'msg': '文件已不在预上传区，请重新选择'}), 404
    path = _contained_file(UPLOAD_FOLDER, found[0])
    if path is None:
        return jsonify({'code': 404, 'msg': '文件不存在或已被清理'}), 404
    ticket = make_pending_ticket(token, g.user['id'])
    logger.info('预览票据签发：预上传文件 预览人=%s ip=%s', g.user['nickname'], client_ip())
    # 预上传区磁盘名是 uuid，不是原文件名；空着让前端用自己手里的 row.name 当标题。
    notice = _word_notice_for('x.' + (found[1] or ''))
    return _ticket_payload(ticket, '', notice=notice)


# ---------------------------------------------------------------------------
# 内部源文件接口（只给本机 kkFileView 拉取，浏览器/外网拿不到）
# ---------------------------------------------------------------------------

@bp.get('/api/preview-source/<ticket>/<path:filename>')
def api_preview_source(ticket, filename):
    remote = (request.remote_addr or '').strip()
    if remote not in _LOOPBACK_ADDRS:
        security_event('preview_source_denied',
                       '非回环来源请求预览源文件 remote=%s' % remote)
        return jsonify({'code': 403, 'msg': 'forbidden'}), 403
    payload, reason = parse_ticket(ticket)
    if payload is None:
        security_event('preview_ticket_invalid', '源文件票据无效 reason=%s' % reason)
        return jsonify({'code': 410 if reason == 'expired' else 403,
                        'msg': '预览链接已失效'}), (410 if reason == 'expired' else 403)
    path, original = _resolve_target(payload)
    if path is None:
        return jsonify({'code': 404, 'msg': '文件不存在'}), 404
    expected = _target_preview_filename(payload, original)
    if filename != expected:
        security_event('preview_source_denied', '预览源文件名与票据不符')
        return jsonify({'code': 403, 'msg': 'forbidden'}), 403
    mimetype = mimetypes.guess_type(filename)[0] or 'application/octet-stream'
    download_name = original or filename
    if filename.lower().endswith('.docx') and PREVIEW_DOCX_NORMALIZE_GRID:
        try:
            raw = path.read_bytes()
        except OSError:
            return jsonify({'code': 404, 'msg': '文件不存在'}), 404
        normalized = _normalize_docx_preview_bytes(raw)
        if normalized is not raw:
            resp = send_file(io.BytesIO(normalized), mimetype=mimetype,
                             as_attachment=False, download_name=download_name, max_age=0)
            resp.headers['Cache-Control'] = 'no-store'
            return resp
    resp = send_file(path, mimetype=mimetype, as_attachment=False,
                     download_name=download_name, max_age=0)
    resp.headers['Cache-Control'] = 'no-store'
    return resp


# ---------------------------------------------------------------------------
# 代理层（浏览器 -> Flask -> kkFileView）
# ---------------------------------------------------------------------------

def _safe_subpath(subpath):
    """只允许读取类路径，且不允许跳出、不允许碰 kkFileView 的管理端点。"""
    if not subpath:
        return None
    decoded = unquote(subpath)
    if '\\' in decoded or '\x00' in decoded:
        return None
    normalized = posixpath.normpath(decoded)
    if normalized in ('.', '..') or normalized.startswith('../') or normalized.startswith('/'):
        return None
    first = normalized.split('/', 1)[0].lower()
    if first in _FORBIDDEN_FIRST_SEGMENTS:
        return None
    return normalized


def _forward_to_upstream(path_with_query, ticket):
    """向 kkFileView 转发并回传响应；HTML/文本响应会抹掉密钥。"""
    url = KKFILEVIEW_BASE_URL.rstrip('/') + '/' + path_with_query.lstrip('/')
    # 必须给绝对 baseUrl：pdf.js 的 viewer.mjs 会用 new URL(file) 解析 file 参数，
    # 相对地址会抛出异常并退化成 encodeURIComponent()，把 getCorsFile?urlPath=...
    # 整条查询串编进路径，请求变成 .../getCorsFile%3FurlPath... -> kkFileView 404。
    # 外部基地址优先用显式配置，避免反代丢端口/协议时生成错误的 URL。
    public_base = PREVIEW_PUBLIC_BASE_URL or request.host_url.rstrip('/')
    headers = {
        'Accept': '*/*',
        'X-Base-Url': public_base + '/api/preview/kk/%s/' % ticket,
    }
    req = Request(url, headers=headers, method='GET')
    try:
        upstream = _NO_PROXY_OPENER.open(req, timeout=PREVIEW_PROXY_TIMEOUT)
    except HTTPError as exc:
        upstream = exc
    except (URLError, TimeoutError, OSError) as exc:
        logger.warning('预览服务请求失败：%s', exc.__class__.__name__)
        return _html_error(503, '预览服务暂不可用，请稍后重试')

    content_type = upstream.headers.get('Content-Type', '')
    status = getattr(upstream, 'status', 200) or 200
    try:
        if content_type.startswith(('text/html', 'text/css', 'application/javascript',
                                    'text/javascript')):
            data = upstream.read()
            if KKFILEVIEW_KEY:
                data = data.replace(KKFILEVIEW_KEY.encode('utf-8'), b'')
            resp = Response(data, status=status, content_type=content_type)
        else:
            def generate():
                try:
                    while True:
                        chunk = upstream.read(64 * 1024)
                        if not chunk:
                            break
                        yield chunk
                finally:
                    try:
                        upstream.close()
                    except Exception:
                        pass

            resp = Response(stream_with_context(generate()), status=status,
                            content_type=content_type or 'application/octet-stream')
    except Exception:
        try:
            upstream.close()
        except Exception:
            pass
        raise
    resp.headers['X-Frame-Options'] = 'SAMEORIGIN'
    return resp


@bp.get('/api/preview/kk/<ticket>/<path:subpath>')
@login_required
def api_preview_proxy(ticket, subpath):
    payload, reason = parse_ticket(ticket)
    if payload is None:
        security_event('preview_ticket_invalid', '代理请求票据无效 reason=%s' % reason)
        return _html_error(410 if reason == 'expired' else 403,
                           '预览链接已失效，请返回页面重新打开')
    if payload['user_id'] != g.user['id']:
        security_event('preview_denied', 'uid=%s 使用了他人的预览票据' % g.user['id'])
        return _html_error(403, '没有权限查看这份文件')

    if not PREVIEW_ENABLED or not KKFILEVIEW_KEY:
        return _html_error(503, '文件预览服务未启用')

    safe = _safe_subpath(subpath)
    if safe is None:
        security_event('preview_proxy_blocked',
                       '拦截了不允许的预览路径：%s' % subpath[:120])
        return _html_error(403, '不允许访问该预览路径')

    if safe == 'onlinePreview':
        source = _source_url(ticket, payload)
        encoded = base64.b64encode(source.encode('utf-8')).decode('ascii')
        params = {
            'url': encoded,
            'key': KKFILEVIEW_KEY,
            'kkagent': 'true',
        }
        option = request.args.get('officePreviewType', 'pdf')
        if option in ('pdf', 'image'):
            params['officePreviewType'] = option
        page = request.args.get('page', '')
        if page.isdigit():
            params['page'] = page
        highlight = request.args.get('highlightall')
        if highlight in ('true', 'false'):
            params['highlightall'] = highlight
        return _forward_to_upstream('onlinePreview?' + urlencode(params), ticket)

    if safe == 'getCorsFile':
        expected = _source_url(ticket, payload)
        raw = request.args.get('urlPath', '')
        try:
            decoded = base64.b64decode(raw.replace(' ', '+')).decode('utf-8')
        except Exception:
            decoded = ''
        if decoded == expected:
            encoded = base64.b64encode(expected.encode('utf-8')).decode('ascii')
            return _forward_to_upstream(
                'getCorsFile?' + urlencode({'urlPath': encoded, 'key': KKFILEVIEW_KEY}), ticket)
        # 转换结果（如 Office 转出的 PDF）走的是同一个代理前缀下的相对路径，
        # 例如 /api/preview/kk/<ticket>/order-x-file-y.pdf。它同样要经 getCorsFile
        # 读取，但只能落在当前票据的预览前缀内，不能指向别处。
        base_prefix = '/api/preview/kk/%s/' % ticket
        local_subpath = None
        # 模板生成的转换产物地址可能是相对路径，也可能是带 http(s)://host 的绝对路径
        # （X-Base-Url 现在是绝对地址）。两种形状都按 URL 的 path 部分认前缀。
        try:
            decoded_path = urlparse(decoded).path if '://' in decoded else decoded.split('?', 1)[0]
        except ValueError:
            decoded_path = ''
        if decoded_path.startswith(base_prefix):
            local_subpath = decoded_path[len(base_prefix):].split('?', 1)[0]
        if local_subpath:
            local_safe = _safe_subpath(local_subpath)
            _, original = _resolve_target(payload)
            expected_name = _target_preview_filename(payload, original)
            if local_safe and _is_own_converted_path(local_safe, expected_name):
                # 转换结果文件住在 kkFileView 的 file.dir 下，由它自己的静态资源
                # 处理器提供（只监听回环）。这里把浏览器传来的相对路径改写成
                # 回环上的静态地址，避免 kkFileView 回头访问需要登录态的代理路径。
                target_url = KKFILEVIEW_BASE_URL.rstrip('/') + '/' + local_safe
                encoded = base64.b64encode(target_url.encode('utf-8')).decode('ascii')
                return _forward_to_upstream(
                    'getCorsFile?' + urlencode({'urlPath': encoded, 'key': KKFILEVIEW_KEY}), ticket)
        security_event('preview_proxy_blocked',
                       '拦截了指向非当前文件的 getCorsFile 请求')
        return _html_error(403, '不允许访问该文件')

    upstream_path = quote(safe, safe='/')
    query = request.query_string.decode('latin-1')
    return _forward_to_upstream(upstream_path + ('?' + query if query else ''), ticket)
