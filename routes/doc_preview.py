# -*- coding: utf-8 -*-
"""预设样张的**临时链接**：发给 QQ 里已经看过九合一、还想看更多页的那个人。

三条硬边界，改之前先读完：

**① 十分钟，过期一律 410。**
链接会永久留在聊天记录里。学生随手转给同学、或者过一周再点，
都应该已经失效 —— 这既是隐私（样张是给下单的人看的），也是「别把它当资源存起来」。
窗口内可以反复访问：翻页要发好几次请求，真做成「看一次就废」的话翻到第 2 页就断。

**② 这条路上拿不到原文件。**
页面只发**渲染好的图片**，一次一页；没有 PDF 字节、没有下载按钮、
响应头里不出现 `Content-Disposition`。想存下来只能截图 —— 那是任何屏幕内容都躲不掉的，
不是这个接口能解决的，所以别把这条写成「防拷贝」。
（网页端 `/api/preset-doc/<id>` 仍然返回原始字节：pdf.js 必须拿到 PDF 才能渲染，
那是**登录用户**的路径。两条链路解决的是两件事，不要为了统一而把 pdf.js 弄坏。）

**③ 不需要登录，token 就是凭证。**
从手机 QQ 点进来时没有会话；逼他去登录等于把「看一眼样张」变成一次注册流程，
而他很可能已经在 QQ 里下过单了。

token 是**无状态签名**（preset_id + 过期时刻 + HMAC），不落库：
一份十分钟的东西不值得占一张表，而且谁能签出 token 谁就能验，
多进程部署时也不需要共享内存。
"""
import hashlib
import hmac
import time

from flask import Blueprint, Response, request

import preset_doc_render
from config import PRESET_DOC_FOLDER, SECRET_KEY, logger
from db import db_conn, find_preset
from utils import resolve_contained_file

bp = Blueprint('doc_preview', __name__)

#    十分钟。用户的原话是「10 分钟以内」。
TOKEN_TTL_SECONDS = 600


def _secret():
    #    SECRET_KEY 没配时 config 会临时生成一个随机值 —— 那种情况下重启后
    #    旧 token 全部失效，正是我们想要的（而不是崩掉）。
    return (SECRET_KEY or 'print-of-dorm-doc-preview').encode('utf-8')


def _sign(payload):
    return hmac.new(_secret(), payload.encode('utf-8'), hashlib.sha256).hexdigest()[:40]


def make_token(preset_id, ttl=TOKEN_TTL_SECONDS):
    """签一个 token：`<pid>.<过期时刻>.<签名>`。"""
    payload = '%d.%d' % (int(preset_id), int(time.time()) + int(ttl))
    return '%s.%s' % (payload, _sign(payload))


def parse_token(token):
    """验 token，返回 `(preset_id, None)` 或 `(None, 'expired' | 'bad')`。"""
    parts = (token or '').split('.')
    if len(parts) != 3:
        return None, 'bad'
    pid_text, exp_text, sig = parts
    payload = '%s.%s' % (pid_text, exp_text)
    #    常数时间比对：签名是可以被暴力猜的东西，而这里的「猜对了」意味着一份
    #    别人没给过他的样张。
    if not hmac.compare_digest(sig, _sign(payload)):
        return None, 'bad'
    try:
        pid, exp = int(pid_text), int(exp_text)
    except (TypeError, ValueError):
        return None, 'bad'
    if exp < int(time.time()):
        return None, 'expired'
    return pid, None


def _doc_path(preset_id):
    """拿到这条服务的文档全路径；没有就 None。"""
    with db_conn() as conn:
        row = find_preset(conn, preset_id)
    if row is None or not row['doc_file']:
        return None, None
    return row['content'] or '样张', resolve_contained_file(PRESET_DOC_FOLDER, row['doc_file'])


_PAGE_HTML = """<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>%(title)s · 打印服务</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body { margin:0; background:#f4f4f2; color:#1a1a18;
         font-family: system-ui,"Microsoft YaHei",Arial,sans-serif; }
  header { position:sticky; top:0; background:#1a1a18; color:#f5f5f0;
           padding:10px 14px; display:flex; gap:10px; align-items:baseline; }
  header b { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
  header span { font-size:12px; color:#aaa; margin-left:auto; white-space:nowrap; }
  main { padding:12px; display:flex; justify-content:center; }
  img { max-width:100%%; height:auto; display:block;
        box-shadow:0 1px 3px rgba(0,0,0,.18); background:#fff; }
  nav { position:sticky; bottom:0; background:#fff; border-top:1px solid #ddd;
        padding:10px 14px; display:flex; gap:12px; align-items:center;
        justify-content:center; }
  button { font:inherit; padding:8px 18px; border:1px solid #ccc; border-radius:8px;
           background:#fff; }
  button:disabled { color:#bbb; }
  #no { font-variant-numeric:tabular-nums; min-width:5em; text-align:center; }
  .tip { padding:0 14px 14px; font-size:12px; color:#777; text-align:center; }
</style></head>
<body>
<header><b>%(title)s</b><span>临时链接 · 有效期至 %(until)s</span></header>
<main><img id="shot" alt="样张第 1 页"></main>
<nav>
  <button id="prev" type="button" disabled>上一页</button>
  <span id="no">1 / %(pages)d</span>
  <button id="next" type="button">下一页</button>
</nav>
<p class="tip">链接 10 分钟后失效；这里只提供查看，没有下载。</p>
<script>
(function () {
  var total = %(pages)d, page = 1;
  var img = document.getElementById('shot');
  var no = document.getElementById('no');
  var prev = document.getElementById('prev');
  var next = document.getElementById('next');
  var base = location.pathname.replace(/\\/$/, '');
  function show(n) {
    page = Math.min(Math.max(1, n), total);
    //    换页时先清掉 src 再设：某些安卓 WebView 在同一个 <img> 上连续换图
    //    会保留上一张的尺寸，导致「明明翻页了却看不出变化」。
    img.removeAttribute('src');
    img.src = base + '/page/' + page;
    no.textContent = page + ' / ' + total;
    prev.disabled = page <= 1;
    next.disabled = page >= total;
  }
  prev.addEventListener('click', function () { show(page - 1); });
  next.addEventListener('click', function () { show(page + 1); });
  //    手机上横向滑一下也翻页 —— 这个页面几乎只会被手机打开。
  var startX = null;
  img.addEventListener('touchstart', function (e) {
    startX = e.touches[0].clientX;
  }, { passive: true });
  img.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    if (Math.abs(dx) > 40) show(page + (dx < 0 ? 1 : -1));
    startX = null;
  }, { passive: true });
  show(1);
})();
</script>
</body></html>
"""


def _gone(message, code=410):
    return Response(
        '<!doctype html><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width,initial-scale=1">'
        '<body style="font-family:system-ui,sans-serif;padding:40px 20px;text-align:center">'
        '<p style="font-size:16px">%s</p>'
        '<p style="color:#888;font-size:13px">回到 QQ 里再发一次「文档 编号」就能拿到新链接。</p>'
        '</body>' % message,
        status=code, mimetype='text/html; charset=utf-8')


@bp.get('/d/<token>')
def doc_preview_page(token):
    """临时预览页。**不需要登录**（token 就是凭证），也**不出现任何下载入口**。"""
    pid, why = parse_token(token)
    if why == 'expired':
        return _gone('这个链接已经过期了。')
    if why:
        return _gone('这个链接不对。', 404)

    title, path = _doc_path(pid)
    if path is None:
        return _gone('这份样张已经撤下了。', 404)
    pages = preset_doc_render.doc_pages(path) or 1
    #    页面里那个「有效期至」只是给人看的：真正的判定在 parse_token，
    #    这里按 token 自己的 exp 反推（不从 now 重算，否则刷新一次就变一个时间）。
    try:
        until = time.strftime('%H:%M', time.localtime(int(token.split('.')[1])))
    except (IndexError, ValueError):
        until = '十分钟内'
    html = _PAGE_HTML % {'title': (title or '样张')[:60], 'pages': pages, 'until': until}
    resp = Response(html, mimetype='text/html; charset=utf-8')
    #    别让中间层缓存：过期的链接不该还从缓存里翻出来。
    resp.headers['Cache-Control'] = 'no-store'
    resp.headers['Referrer-Policy'] = 'no-referrer'
    return resp


@bp.get('/d/<token>/page/<int:page>')
def doc_preview_image(token, page):
    """第 `page` 页的**图片**。这里永远是 PNG，永远不是 PDF —— 这就是「不能下载」的实现。"""
    pid, why = parse_token(token)
    if why == 'expired':
        return _gone('这个链接已经过期了。')
    if why:
        return _gone('这个链接不对。', 404)

    _title, path = _doc_path(pid)
    if path is None:
        return _gone('这份样张已经撤下了。', 404)
    data = preset_doc_render.render_page(path, page)
    if data is None:
        return _gone('这一页打不开。', 404)
    resp = Response(data,
                    mimetype=('image/jpeg'
                              if preset_doc_render.is_image(path) else 'image/png'))
    resp.headers['Cache-Control'] = 'no-store'
    return resp
