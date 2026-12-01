"""app.py —— 应用入口：创建 Flask 应用、注册蓝图与请求钩子、错误处理、启动服务。"""

import os
import sys
import time
import socket
import secrets
from datetime import timedelta
from pathlib import Path
from flask import (Flask, abort, g, jsonify, make_response,
                   request, send_from_directory, session)
from flask_cors import CORS

from config import (
    ALERT_MAIL_TO,
    ALLOWED_EXTENSIONS,
    BOT_TOKEN,
    CLAIM_ALERT_ENABLED,
    CLAIM_ALERT_MINUTES,
    DATABASE_PATH,
    DEBUG_MODE,
    LOGIN_LOCK_SECONDS,
    LOGIN_MAX_FAILS,
    LOG_ACCESS,
    LOG_BACKUP_COUNT,
    LOG_DIR,
    LOG_LEVEL_NAME,
    LOG_MAX_BYTES,
    LOG_TO_CONSOLE,
    MAIL_FROM,
    MAX_UPLOAD_BYTES,
    MAX_UPLOAD_MB,
    SECRET_KEY,
    SMTP_HOST,
    SMTP_PORT,
    SMTP_SECURITY,
    START_MAX_ATTEMPTS,
    START_RETRY_SECONDS,
    STATUS_ACTIVE,
    UPLOAD_FOLDER,
    _BIND_IN_USE_CODES,
    _BIND_NO_ADDRESS_CODES,
    _BIND_PERMISSION_CODES,
    access_logger,
    env_bool,
    env_int,
    logger,
)
from db import db_conn, ensure_database_directory, init_database, seed_super_admin
from identity import check_roster_schema
from mail import mask_address
from notifier import start_claim_watcher
from pickup_notifier import start_pickup_watcher
from archiver import start_archive_watcher
from printer_worker import start_printer_worker
from lottery_worker import start_lottery_watcher
from security import actor_label, client_ip, ensure_csrf_token, sanitize_log, security_event

from routes import register_blueprints

# 创建应用
app = Flask(__name__)

app.config['MAX_CONTENT_LENGTH'] = MAX_UPLOAD_BYTES


# 会话安全：HttpOnly 让 JS 读不到 Cookie，SameSite 挡跨站携带，Secure 只在 HTTPS 下开
app.config['SECRET_KEY'] = SECRET_KEY

app.config['SESSION_COOKIE_HTTPONLY'] = True

app.config['SESSION_COOKIE_SAMESITE'] = 'Lax'

app.config['SESSION_COOKIE_SECURE'] = env_bool('SESSION_COOKIE_SECURE', False)

app.config['PERMANENT_SESSION_LIFETIME'] = timedelta(days=env_int('SESSION_DAYS', 7))

app.json.ensure_ascii = False  # 返回中文不转义成 \uXXXX


# 跨域：默认只允许同源。确实要给小程序或别的域名调用时，在 .env 里配 CORS_ORIGINS
_cors_origins = [o.strip() for o in os.getenv('CORS_ORIGINS', '').split(',') if o.strip()]

if _cors_origins:
    CORS(app, origins=_cors_origins, allow_headers=['Content-Type', 'X-CSRF-Token'])



register_blueprints(app)


def log_startup_summary():
    """启动横幅，把关键配置一次性写进日志。

    排查故障先看这一段，能马上确认服务到底读了哪些配置，
    比如 .env 改了却不生效，看一眼这里基本就明白了。
    """
    logger.info('=' * 62)
    logger.info('小猫娘打印服务 —— 启动')
    logger.info('  数据文件 : %s', DATABASE_PATH)
    logger.info('  上传目录 : %s', UPLOAD_FOLDER)
    logger.info('  日志目录 : %s', LOG_DIR)
    logger.info('  日志策略 : 级别=%s 单文件上限=%sMB 保留备份=%s 个 控制台=%s 访问日志=%s',
                LOG_LEVEL_NAME, LOG_MAX_BYTES // (1024 * 1024), LOG_BACKUP_COUNT,
                LOG_TO_CONSOLE, LOG_ACCESS)
    logger.info('  允许上传 : %s', '、'.join(sorted(ALLOWED_EXTENSIONS)))
    logger.info('  登录策略 : 连续失败 %s 次锁定 %s 秒；登录态保持 %s 天',
                LOGIN_MAX_FAILS, LOGIN_LOCK_SECONDS, env_int('SESSION_DAYS', 7))
    # 这里写死 'vue' 而不是引 UI_VUE：横幅在模块加载到一半时就被调用，
    # 那时 UI_VUE 还没赋值（它在下面「界面选择」那一段），引它会直接 NameError
    # —— 而且是把整个服务起不来的那种崩。界面版本真要改，两处一起改。
    logger.info('  界面版本 : %s（界面切换已关闭，?ui= 参数不再生效）', 'vue')
    # 这一行只报「配了什么」。「到底开没开」由 notifier.start_claim_watcher()
    # 在真正拉线程那一刻再打一条 —— 横幅是模块加载时执行的，那时线程还没起来。
    # 发件人地址打码，和 mail/recipients.py 里「日志中的邮箱一律打码」保持同一口径。
    if not CLAIM_ALERT_ENABLED:
        logger.info('  邮件提醒 : 已关闭（CLAIM_ALERT_ENABLED=false）')
    elif SMTP_HOST:
        logger.info('  邮件提醒 : SMTP=%s:%s(%s) 发件人=%s 门槛=%s 分钟 固定收件人=%s 个',
                    SMTP_HOST, SMTP_PORT, SMTP_SECURITY,
                    mask_address(MAIL_FROM) if MAIL_FROM else '(未配置)',
                    CLAIM_ALERT_MINUTES, len(ALERT_MAIL_TO))
    else:
        logger.info('  邮件提醒 : 未配置 SMTP_HOST，未接单提醒不会启用')
    logger.info('  调试模式 : %s', DEBUG_MODE)
    if DEBUG_MODE:
        logger.warning('调试模式已开启！该模式会暴露源码并允许执行任意代码，仅供本地开发，'
                       '上线前请把 .env 的 DEBUG 改为 false')
    if not app.config['SESSION_COOKIE_SECURE']:
        logger.info('  会话 Cookie : 未启用 Secure 标记（HTTP 环境正常；接入 HTTPS 后建议设为 true）')

    # 名单库结构自检。放在横幅最后，因为它是唯一一条可能报 error 的 ——
    # 前面全是「配了什么」，读日志的人一眼就能看出这一条不在同一个层级上。
    roster_ok, roster_detail = check_roster_schema()
    if roster_ok is None:
        # 文件就没在：这不算配置错误（本地开发常常不配），但必须说清代价 ——
        # 闸门读不到名单时会一律不放行，也就是**谁都没法注册**。
        logger.warning('  身份名单 : 未配置（%s）；注册闸门将一律拒绝', roster_detail)
    elif roster_ok:
        logger.info('  身份名单 : 结构正常（students 四列齐备）')
    else:
        # ★ 这一条要足够刺眼：结构对不上时，回填姓名那条路径会**静默失败**
        #   （只记 warning、不抛异常），症状是「注册都成功，但名单里的空名字
        #   一个都补不上」。不在这里报出来，就只能等哪天有人手工去查。
        logger.error('  身份名单 : 结构对不上，姓名回填将一直静默失败 —— %s', roster_detail)
        logger.error('  身份名单 : 请用 build_roster_db.py 重新生成名单库，'
                     '或在服务停止后按 EXPECTED_STUDENT_COLUMNS 补齐列')

    logger.info('=' * 62)



ensure_database_directory()

init_database()  # 模块加载时就建好表，gunicorn/waitress 这类部署方式一样生效

seed_super_admin()

log_startup_summary()



# 鉴权 / 会话

# bot 只允许访问 /api/bot/*，也不借用任何真实账号。认证必须排在 CSRF 之前，
# 否则它的写请求会先被浏览器专用的 CSRF 校验挡掉。
@app.before_request
def identify_bot_request():
    """验证 bot 专用 Bearer 令牌，并给后续钩子标记受限的虚拟身份。"""
    g.bot_endpoint = False
    if not request.path.startswith('/api/bot/'):
        return
    if not BOT_TOKEN:
        return jsonify({'code': 503, 'msg': 'QQ Bot 服务未配置'}), 503

    authorization = request.headers.get('Authorization', '')
    scheme, separator, token = authorization.partition(' ')
    token = token.strip()
    #    ⚠️ `compare_digest` 的两个参数都必须是 ASCII 字符串（或 bytes）：
    #    HTTP 头是按 latin-1 解码的，客户端塞一个 ≥0x80 的字节进来就会让它抛
    #    TypeError —— 未认证就能打出一个 500，而且**这条路径不记 bot_auth_failed**
    #    （真实探测不留痕）。所以先自己判 ASCII，非 ASCII 直接当鉴权失败。
    token_ok = bool(token) and token.isascii() and secrets.compare_digest(BOT_TOKEN, token)
    if (not separator or scheme.lower() != 'bearer' or not token_ok):
        security_event('bot_auth_failed', 'path=%s' % request.path)
        return jsonify({'code': 401, 'msg': 'Bot 鉴权失败'}), 401

    g.bot_endpoint = True


# CSRF 校验必须排在「读取登录用户」之前。顺序在这里有实际后果：
# 账号被禁用或注销后，浏览器里那份旧 Cookie 再发写请求时，应该先过安全校验，
# 再到下面那步把无效会话清掉，最后视图给出干净的 401，前端据此回登录页。
# 反过来写就会出现：会话先被清掉、令牌跟着没了，返回的却是一句
# 「请求校验失败，请刷新页面后重试」—— 用户完全看不出真正原因是被停用了。
@app.before_request
def csrf_protect():
    """所有写操作都要带上与会话匹配的 X-CSRF-Token，防止跨站伪造请求（CSRF）。"""
    if g.get('bot_endpoint'):
        return
    if request.method not in ('POST', 'PUT', 'PATCH', 'DELETE'):
        return
    expected = session.get('csrf')
    sent = request.headers.get('X-CSRF-Token', '')
    if not expected or not sent or not secrets.compare_digest(expected, sent):
        # 令牌对不上一般就两种情况：页面放太久令牌过期，或者有人在跨站伪造请求。
        # 两种都值得记一笔，后者要是密集出现，就是被攻击的信号。
        security_event('csrf_failed',
                       'method=%s path=%s has_session_token=%s has_header_token=%s'
                       % (request.method, request.path, bool(expected), bool(sent)))
        payload = {'code': 403, 'msg': '请求校验失败，请刷新页面后重试'}
        if not expected:
            # 会话里压根没有令牌，说明前端手里那张票过期了（退出登录后没刷新页面、
            # 会话到期、账号被禁用后会话被清），这不是攻击信号。
            # 补发一张并在响应里标出来，前端据此自动重握手 + 重发一次原请求，
            # 用户不用知道「刷新一下就好」这件事。
            # 只在「本来就没有」时才补发：令牌存在但对不上属于可疑情形，
            # 这时把有效令牌回给请求方，等于替伪造者把门打开。
            payload['csrf'] = ensure_csrf_token()
            payload['reason'] = 'csrf'
        return jsonify(payload), 403



@app.before_request
def load_current_user():
    """每个请求开头把当前登录用户放进 g.user，后面的视图直接用。"""
    g.user = None
    # 静态资源（CSS / JS / 字体 / 图片，Vue 产物也在 /static/app 下）不需要登录态：
    # 它们和请求者是谁毫无关系，模板和前端也不靠 g.user 渲染。
    # 而这里每命中一次就是「开一个连接 + 一次 SELECT users」——
    # 登录状态下刷新一次页面要拉几十个静态文件，等于白跑几十次查库，全是浪费。
    # 认前缀而不是逐条列路径：static 下的文件会随前端构建变来变去，
    # 白名单式的写法迟早漏掉新类型（漏掉不报错，只是每次都多查一次库，没人会发现）。
    if request.path.startswith('/static/'):
        return
    uid = session.get('uid')
    if not uid:
        return
    with db_conn() as conn:
        row = conn.execute('SELECT id, nickname, real_name, student_id, dorm, qq, contact_type, contact, pay_qr_file, role, status, create_time, last_login, session_epoch FROM users WHERE id = ?', (uid,)).fetchone()
    if row is None or row['status'] != STATUS_ACTIVE:
        session.clear()  # 账号被注销、被禁用之后，已登录的 Cookie 立刻失效
        logger.info('会话已失效：uid=%s 账号不存在、已禁用或已注销 ip=%s', uid, client_ip())
        return
    # 会话里那份 epoch 是「登录那一刻」从库里抄下来的快照，和库里现在的值对不上，
    # 就说明这条 Cookie 已经被吊销了：本人登出、管理员重置密码都会把库里的值 +1。
    # 必须这么反向验，因为登录态整个存在客户端 Cookie 里，服务端没有一份可以删掉的会话表。
    # 缺失（session.get 拿到 None）同样按失效处理：这一手之前发出的 Cookie 根本没有这个字段，
    # 顺带就把跨越这次升级的老登录态清干净了，不用另外写一段迁移。
    if session.get('epoch') != row['session_epoch']:
        session.clear()
        logger.info('会话已失效：uid=%s 登录态已被吊销（改密码或退出登录） ip=%s', uid, client_ip())
        return
    who = dict(row)
    # session_epoch 只是服务端记账用的，留在库里比对即可。
    # 不把它 pop 掉的话，它会跟着 g.user 一路进 /api/me 的响应体 ——
    # 多出一个谁也没要求过、前端也用不上的字段，等于悄悄改了对外接口。
    who.pop('session_epoch', None)
    g.user = who



@app.after_request
def set_security_headers(resp):
    """补几个常见的安全响应头，降低点击劫持、MIME 嗅探的风险。"""
    resp.headers.setdefault('X-Content-Type-Options', 'nosniff')
    resp.headers.setdefault('X-Frame-Options', 'DENY')
    resp.headers.setdefault('Referrer-Policy', 'same-origin')
    return resp



@app.before_request
def record_request_start():
    """记下请求开始时刻，after_request 里用来算耗时。"""
    g.request_start = time.perf_counter()



@app.after_request
def log_request(resp):
    """访问日志，每个请求一行，含状态码、耗时、响应大小、来源 IP 和账号身份。

    按级别写（页面每 10 秒自动刷一次，全按 INFO 记会把日志刷爆）：
    5xx 记 ERROR，服务端出错，要一眼看到；
    4xx 记 WARNING，参数错 / 未登录 / 越权 / 被限流；
    写操作记 INFO，谁改了什么，算业务留痕；
    只读成功记 DEBUG，默认不落盘，要全量排查就把 LOG_LEVEL 改成 DEBUG。
    """
    if not LOG_ACCESS:
        return resp
    try:
        start = g.get('request_start')
        duration_ms = (time.perf_counter() - start) * 1000 if start else -1.0
        query = '?' + request.query_string.decode('utf-8', 'replace') if request.query_string else ''
        size = resp.calculate_content_length()
        message = '%s %s%s -> %s %.1fms size=%s ip=%s user=%s ua="%s"' % (
            request.method,
            request.path,
            query,
            resp.status_code,
            duration_ms,
            size if size is not None else '-',
            client_ip(),
            actor_label(),
            (request.headers.get('User-Agent') or '-')[:120],
        )
        # 整行过一遍转义再落盘：路径（含被解码的 %0A）、query string、UA、反向代理
        # 传来的 X-Forwarded-For 全是外部可控的，任何一个没转义，一条请求就能在
        # access.log 里伪造出若干行看着像真的记录。放在拼完之后统一做，
        # 而不是逐个变量挑着转 —— 以后这行再加字段（比如 referer），也不会漏掉。
        # 日志分级不动：转义只改内容，不改这条记录该记成 ERROR 还是 WARNING。
        message = sanitize_log(message)
        if resp.status_code >= 500:
            access_logger.error(message)
        elif resp.status_code >= 400:
            access_logger.warning(message)
        elif request.method in ('POST', 'PUT', 'PATCH', 'DELETE'):
            access_logger.info(message)
        else:
            access_logger.debug(message)
    except Exception:
        logger.exception('写访问日志失败')  # 记日志本身不能影响正常响应
    return resp



# 前端产物目录。Vite 的 outDir 直接指向这里（见 frontend/vite.config.ts），
# 所以后端不需要 Node，也不需要在部署机上构建。
SPA_DIR = Path(app.static_folder or '') / 'app'
SPA_INDEX = SPA_DIR / 'index.html'


def _spa_missing_response():
    """产物不存在时给一句能直接照做的话，而不是丢一个 500 或白屏。"""
    logger.error('前端产物缺失：%s 不存在。请在 frontend/ 目录下执行：'
                 'npm install && npm run build', SPA_INDEX)
    # 返回完整响应，调用方可以继续统一处理响应头。
    return make_response((
        '<!doctype html><meta charset="utf-8"><title>前端产物缺失</title>'
        '<body style="font-family:system-ui;padding:40px;line-height:1.7">'
        '<h1 style="font-size:20px">前端产物缺失</h1>'
        '<p>没有找到 <code>static/app/index.html</code>，页面无法渲染。</p>'
        '<p>构建一次即可：</p>'
        '<pre style="background:#f4f4f4;padding:12px;border-radius:8px">'
        'cd frontend\nnpm install\nnpm run build</pre>'
        '<p>后端接口不受影响，可以先访问 <code>/hello</code> 自检。</p>'
        '</body>'
    ), 503)


def _serve_spa():
    """下发 SPA 外壳：确保会话里有 CSRF 令牌，并禁止缓存入口 HTML。

    带 hash 的静态资源可以长缓存，但入口 HTML 绝不能缓存，
    否则发新版本后用户会一直拿着旧的 index.html 去请求已经不存在的资源。
    """
    ensure_csrf_token()  # 前端启动时还会通过 /api/me 再领一张，这里先垫一张
    if not SPA_INDEX.is_file():
        return _spa_missing_response()
    resp = send_from_directory(SPA_DIR, 'index.html')
    resp.headers['Cache-Control'] = 'no-store, must-revalidate'
    return resp


def _page_response():
    return _serve_spa()


@app.route('/')
def index():
    """下发 Vue 入口；登录页、学生端和管理端由前端路由接管。"""
    return _page_response()


@app.route('/<path:path>')
def spa_fallback(path):
    """前端路由兜底 —— 少一个这个，刷新页面就会挂。

    Vue 版用的是 history 模式：/upload、/my-orders、/staff/dashboard 这些路径
    只存在于它的路由表里。用户刷新页面、点书签、或者从别的站跳进来时，
    浏览器是真的拿这个路径来请求后端的；没有这条兜底就会返回一个 JSON 404，
    用户看到的是"接口不存在"而不是页面。
    带 /api 前缀的路径不在此列 —— 那些是真接口，认不出来就该老实返回 JSON 404。
    """
    if path == 'api' or path.startswith('api/') or path == 'favicon.ico':
        abort(404)
    return _page_response()



# 统一错误处理

@app.errorhandler(404)
def handle_404(err):
    """访问了不存在的路径。

    正常用户走不到这里（我们自己会把错误处理干净），
    所以密集的 404 通常是有人在扫后台路径，值得留痕。
    favicon.ico 跳过，那是浏览器自动请求的，记了只是噪音。
    """
    if request.path != '/favicon.ico':
        #    记下 path：留痕的价值在于答出「他在扫哪些路径」，只有次数没有路径的
        #    留痕答不了这个问题（与 csrf_failed 的 method+path 同一口径）。
        security_event('not_found', '访问了不存在的路径 path=%s' % request.path)
    return jsonify({'code': 404, 'msg': '接口不存在'}), 404



@app.errorhandler(413)
def handle_413(err):
    """请求体超过 MAX_CONTENT_LENGTH 上限，多半是有人传了大文件。"""
    security_event('upload_too_large', '请求体超过 %s MB 上限' % MAX_UPLOAD_MB)
    return jsonify({'code': 413, 'msg': '文件太大，单个文件不能超过 %s MB' % MAX_UPLOAD_MB}), 413



@app.errorhandler(500)
def handle_500(err):
    """未捕获异常：日志里带完整堆栈，返回给用户的只给不含细节的通用提示。

    这两个必须分开，把堆栈暴露给用户等于免费给攻击者送情报。
    """
    original = getattr(err, 'original_exception', None)
    if original is not None:
        logger.error('未捕获异常：%s %s', request.method, request.path, exc_info=original)
    else:
        logger.error('服务端错误：%s %s', request.method, request.path)
    return jsonify({'code': 500, 'msg': '服务器内部错误，请稍后重试'}), 500



def describe_bind_error(exc):
    """把端口绑定失败翻译成 (原因, [处理建议], 处理方式)。

    处理方式有三种：
      'retry'    瞬时故障，自动重试几次，还失败才放弃；
      'continue' 只提醒，不阻断启动（有些报错其实不影响最终绑定成功）；
      'stop'     确定性问题，把原因和建议说清楚后退出。

    认不出来的错误返回 None，交给上层原样抛出，不能把没见过的问题也一起吞掉，
    否则以后真出了别的故障很难排查。
    """
    code = getattr(exc, 'winerror', None) or getattr(exc, 'errno', None)
    if code in _BIND_PERMISSION_CODES:
        return (
            '端口 {port} 被操作系统拒绝（注意：不是被占用，而是「不允许使用」）',
            [
                '这类拒绝通常来自代理 / VPN / 加速器一类软件（它们会在系统里保留或过滤端口，'
                '本机就装了一块 Wintun 隧道网卡）；',
                '退出那类软件后再启动，一般就恢复正常了；',
                '若反复出现，把 .env 里的 PORT 换成一个不常用的端口（例如 8090）可以彻底绕开；',
                '也可以先看看当前是谁在用这个端口：netstat -ano | findstr :{port}',
            ],
            'retry',
        )
    if code in _BIND_IN_USE_CODES:
        return (
            '端口 {port} 看起来已被占用',
            [
                '很可能已经启动过一个本服务的实例，先在任务管理器里结束多余的 python.exe；',
                '确认占用者：netstat -ano | findstr :{port}',
                '或者把 .env 里的 PORT 换成别的端口。',
            ],
            # 只提醒不阻断：werkzeug 自己开了 SO_REUSEADDR，多数情况还能绑上；
            # 而且刚停掉服务又立刻重启时端口可能还在 TIME_WAIT，也会报这个错，
            # 在这里直接退出会把正常的重启误伤。
            'continue',
        )
    if code in _BIND_NO_ADDRESS_CODES:
        return (
            '要监听的地址 {host} 不是本机的 IP',
            [
                '检查 .env 里的 HOST 是否写成了本机并不存在的地址；',
                '本机开发一般写 0.0.0.0（监听所有网卡）或 127.0.0.1（只允许本机访问）。',
            ],
            'stop',
        )
    return None



def probe_port(host, port):
    """先用普通 socket 试绑端口，成功返回 None，失败返回那个 OSError。

    这里故意不设 SO_REUSEADDR，原因见本段开头实测结论的第二条。
    """
    probe = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    try:
        probe.bind((host, port))
        return None
    except OSError as exc:
        return exc
    finally:
        probe.close()



def report_bind_failure(exc, host, port, reason, hints):
    """把失败原因和处理建议一次写清楚，控制台和日志文件都能看到。"""
    logger.error('=' * 62)
    logger.error('启动失败：%s', reason.format(host=host, port=port))
    logger.error('  监听地址：%s:%s', host, port)
    logger.error('  系统原始报错：%s', exc)
    for index, hint in enumerate(hints, 1):
        logger.error('  %s. %s', index, hint.format(host=host, port=port))
    logger.error('=' * 62)



def _run_dev_server(host, port):
    """Flask 内置服务器，只适合本地调试，并发差还有安全限制，生产别用。

    关掉自动重载：重载会 fork 出子进程重复导入本模块，
    结果就是启动横幅打印两遍、日志文件被两个进程同时写。
    """
    app.run(host=host, port=port, debug=DEBUG_MODE, use_reloader=False)



def start_server(host, port):
    """启动服务器，端口不可用时给中文说明，瞬时故障自动重试。"""
    for attempt in range(1, START_MAX_ATTEMPTS + 1):
        exc = probe_port(host, port)
        described = describe_bind_error(exc) if exc is not None else None

        # 端口可用，或者碰到我们没见过的错误，都交给服务器自己处理
        if described is None:
            break

        reason, hints, action = described
        if action == 'continue':
            logger.warning('%s，仍尝试启动（若紧接着出现异常，请检查是否重复启动了实例）',
                           reason.format(host=host, port=port))
            break
        if action == 'retry' and attempt < START_MAX_ATTEMPTS:
            logger.warning('%s，%s 秒后自动重试（第 %s/%s 次）',
                           reason.format(host=host, port=port), START_RETRY_SECONDS,
                           attempt, START_MAX_ATTEMPTS)
            time.sleep(START_RETRY_SECONDS)
            continue
        report_bind_failure(exc, host, port, reason, hints)
        sys.exit(1)

    # waitress 能不能用，在真正开服务器之前就定下来，而且**必须放在下面那个 try 之外**：
    # 那个 try 顺带接住了 SystemExit（werkzeug 绑定失败时就是直接 sys.exit(1) 退出的），
    # 把这里的退出放进去会被它接住，然后按「端口在启动瞬间被抢占」报一遍 ——
    # 一个「没装 waitress」的问题，日志上却写着端口，排查方向当场就被带偏了。
    serve = None
    if not DEBUG_MODE:
        try:
            # 局部导入，不放到文件顶部：waitress 是生产环境才需要的依赖，
            # 调试模式或本地改代码时不该因为没装它就 import 失败。
            from waitress import serve
        except ImportError:
            # 这里以前是「回退到 Flask 内置服务器」，那条路其实是死的：
            # 文件顶部原本还有一句同样的 from waitress import serve，
            # 真没装 waitress 时模块加载阶段就已经抛 ModuleNotFoundError 了，
            # 根本走不到这个 except。现在顶部那句去掉，这条分支才第一次真的会被执行，
            # 于是得认真对待它 —— 内置服务器是给本地调试用的（单线程、无并发保护），
            # 在非调试模式下悄悄拿它顶生产流量，会比启动即失败更糟：
            # 服务看着是活的，只是慢、连接会排队、超时和 502 会随机出现，
            # 排查时还没人想得到真正的原因是「跑的根本不是 waitress」。
            # 所以这里明确退出，让部署的人立刻看到该装什么。
            logger.error('未安装 waitress。生产模式必须用它启动（Flask 内置服务器'
                         '单线程、无并发保护，不能承载实际流量），'
                         '请执行：pip install waitress（或 pip install -r requirements.txt）')
            sys.exit(1)

    try:
        if DEBUG_MODE:
            logger.info('使用 Flask 开发服务器启动（调试模式开启）：http://%s:%s', host, port)
            _run_dev_server(host, port)
        else:
            logger.info('使用 waitress 生产服务器启动：http://%s:%s（8 线程）', host, port)
            # waitress 出于防伪造，默认会把 X-Forwarded-* 从 WSGI environ 里整个删掉：
            # security.client_ip() 因此读不到 nginx 写进来的真实 IP，全站请求都记成
            # 127.0.0.1。而注册、身份审核那几个限流是**按 IP 记账**的（那时还没有账号，
            # 键只按 IP），全校于是共用一把计数器 —— 迎新季 20 次/小时的注册额度会被
            # 一批新生打满，3 次/小时的审核申请更是一碰就满；日志与安全留痕里的 ip=
            # 也全部失真，等于失去了「谁在做什么」这一维。
            # （登录失败锁定用的是「IP+学号」，不受这条影响。）
            #
            # 信任边界：只信**来自 127.0.0.1 的连接**（应用本身也只监听回环）。开启后
            # waitress 还会顺手净化：按 trusted_proxy_count（默认 1）只取 XFF 的
            # **最右一跳**、丢掉左边那些客户端可能自己填的部分再写回 environ，不在
            # 白名单里的其它 forwarded 头（X-Forwarded-Proto 之类）也一律清除 ——
            # 所以 nginx 那边就算换成追加式写法，伪造的值同样进不来。
            serve(app, host=host, port=port, threads=8,
                  trusted_proxy='127.0.0.1',
                  trusted_proxy_headers={'x-forwarded-for'})
    except (OSError, SystemExit) as exc:
        # 自检通过、真正绑定时仍然失败：属于极小概率的竞争（自检释放端口到服务器绑定
        # 之间被别的程序抢走），这种情况没什么好办法，如实报出来就行。
        # 这里必须连 SystemExit 一起接住，werkzeug 绑定失败时是直接 sys.exit(1) 退出的。
        report_bind_failure(exc, host, port,
                            '端口在启动瞬间被抢占或被拒绝（自检通过之后又被占用）',
                            ['先关掉多余的实例后重试；',
                             '或把 .env 里的 PORT 换成别的端口。'])
        sys.exit(1)



if __name__ == '__main__':
    # 两个邮件提醒的守护线程都在这里拉起，**不放模块级**：
    # 放模块级的话，任何一次 import app 都会顺带把它们点着，
    # 而测试脚本、排查工具都会 import 它，里面的练习订单完全可能真的触发发信。
    # 放在这里，就只有「真的被当服务跑起来」时才会有提醒 ——
    # 这也正是这个项目实际的部署方式（python app.py）。
    #
    # 两条线程的职责不重叠：claim-alert 催管理员「有人下单了快去接」，
    # pickup-notify 通知学生「你的单子好了来取」。它们各自扫各自的凭证列
    # （claim_alert_time / ready_notify_time），互不影响。
    start_claim_watcher()
    start_pickup_watcher()
    # 第三条：取件超期归档。可取件摆满 ARCHIVE_AFTER_DAYS 天没人来取，转「未取件」。
    # 它与上面两条的判据完全不同 —— 上面两条是「该发提醒了」，这条是「该挪下柜台了」，
    # 各自扫各自的列（ready_notify_time / ready_at），互不影响。
    start_archive_watcher()
    # 第四条：打印机下发。打印机是数据库实体（打印选项页管理），下发线程按台惰性起
    # ——启动时一台都还没有也照常就绪。其余三条都不碰打印机，
    # 这条是唯一把文件送出服务器的（下载不算 —— 那是人拉走的）。
    start_printer_worker()
    # 第五条：抽奖（v28）。到点开奖、到期归档、给中奖者发邮件。开奖与归档的
    # 幂等判据都在数据库里（status 条件 UPDATE），读接口里另有一份惰性触发 ——
    # 这条线程管的是「没人访问页面时也准时」，两路并发也只有一方生效。
    start_lottery_watcher()
    start_server(os.getenv('HOST', '0.0.0.0'), env_int('PORT', 8080))
