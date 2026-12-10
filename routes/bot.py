"""QQ Bot 专用接口，只接受 app.py 已验证的受限 Bearer 身份。

鉴权闸门不在本模块 —— app.py 的 identify_bot_request 在 CSRF 之前
按路径前缀 /api/bot/ 统一拦截（没配 BOT_TOKEN 整组 503、令牌不对 401）。
本蓝图因此**不重复**校验令牌，但依赖关系是单向的：这里只写业务，
「谁能进」永远由 app.py 那一道管。新增 bot 接口时路径必须留在
/api/bot/ 前缀下，否则就会绕过闸门直接裸奔。

身份模型（产品决策 2026-09-20）：**QQ 号本身就是身份**。
用户注册时必填的 QQ 号（users.qq）就是 bot 侧的账号凭证 ——
OneBot 事件里的发送者 user_id 由登录态给出、伪造不了，
拿它到 users.qq 里找账号，找到就是这个人在操作，不再需要任何
验证码 / 密码。代价与边界（都已被产品决策接受）：
  - users.qq 是用户自己填的，填错成别人的 QQ，等于把 bot 操作权让了出去
    —— 注册与改资料两处判重 + idx_users_qq_live 唯一索引保证「一号一账号」，
    但填错号这件事只能靠用户自己核对；
  - 没注册过的 QQ 会得到「先去网页端注册」的引导，bot 不代注册
    （代注册会绕开学号名单这道身份闸门）。

建单全部复用 routes/orders.py 的共享函数（create_order_from_saved_file /
create_order_from_saved_files / create_preset_order），上传频控也与网页端
**共用同一把计数器** —— 不管从哪条路下单，一分钟内的下单额度是同一个，
分 open 两把就是翻倍漏洞。

## 批量（2026-09-28 起）

QQ 里一次发好几份文件是常态（「这几份都打一下」）。批量那条路**不是**
一次请求塞多个文件：Flask 的 MAX_CONTENT_LENGTH 是**整个请求体** 50MB，
三份 20MB 的讲义合在一个请求里当场 413 —— 而那不是用户做错了什么。

所以走的是网页端那条「先上传、后下单」的两段式：
  ① 一份文件一个请求 POST /api/bot/upload/prepare → 收进 .pending，换 file_token；
  ② 一组同参数的文件一个请求 POST /api/bot/order/prepared → 建**一张**订单。
机器人在国内那台机器上按顺序打这几个请求，多出来的是几次跨洋往返（各 200ms），
比让用户重发一遍文件便宜得多。
"""

import sqlite3
import time

from flask import Blueprint, Response, g, jsonify, request

import botcard
import prefs
import preset_doc_render
import pricing

from config import (BATCH_ORDER_MAX_FILES,
                    ORDER_SOURCE_BOT, PICKUP_NOTIFY_MAX_AGE_HOURS, PRESET_DOC_FOLDER,
                    ROLE_USER, SITE_URL, ST_DONE, ST_PENDING, ST_PRINTING, ST_READY,
                    ST_UNCLAIMED, ST_UNPRICED, STATUS_ACTIVE, STATUS_DISABLED,
                    TICKET_BODY_MAX, TICKET_CLOSED, TICKET_MAX_OPEN, TICKET_SUBJECT_MAX,
                    logger)
from db import db_conn, find_preset
from security import client_ip, hit_limit, rate_limited, security_event
from utils import parse_copies, resolve_contained_file
from .doc_preview import make_token
from .estimate import (_group_item_label, _group_item_log, _saved_duplex_and_copies,
                       commit_prepared_group, discard_prepared, pages_for_pending,
                       store_pending_file, validate_order_groups)
from .orders import (create_order_from_saved_file, create_preset_order,
                     discard_upload_file, quota_snapshot,
                     resolve_preset_item, resolve_price_item, save_incoming_file,
                     withdraw_own_order, UPLOAD_MAX_IN_WINDOW, UPLOAD_WINDOW_SECONDS)

bp = Blueprint('bot', __name__)

# /api/bot/events 一次最多回多少条。这个接口跨用户取数（推送是一对多，没法按人收口），
# 加个上限，别让一次调用变成一次全量导出。
BOT_EVENTS_LIMIT = 200

# （这里原先有个 `BOT_ORDERS_LIMIT = 10`：机器人的订单条数现在是**用户偏好**
#   `orders_page_size`（3–20，见 prefs.py），常量留着只会让人以为改它有用。已删。）

# 使用说明的**唯一来源**（2026-09-20）。以前这段文案只住在 printbot 里，
# 现在「使用说明」也要渲染成卡片，卡片是服务端画的 —— 两边各存一份必然漂移：
# 改了这边、那边还是老话术，而且不报错。
# 所以：服务端存结构（`/api/bot/help` 出 JSON），**printbot 拿它拼文本、服务端拿它画卡**。
# 帮助属于「机器人自己」的东西，与具体账号无关，因此不需要 qq 参数、也不查库。
BOT_HELP_SECTIONS = [
    # ⚠️ `desc` 控制在 ~18 个汉字以内：卡片上说明列只有 550px 宽（T_META 26px 的中文
    # 约 21 字），超了会被截成「…印…」那种读不出意思的碎片 —— 试过写长句，
    # 结果五条里三条被截。要讲细节就在命令自己的回复里讲（如「设置」）。
    {'title': '下单', 'items': [
        {'cmd': '直接发文件', 'desc': 'pdf / word / 图片都行'},
        {'cmd': '文件 + 「黑白 2份 单面」', 'desc': '一句话说完，直接下单'},
        #    2026-11：单双面成了**必答项**（不默认）。这一条单独列出来，
        #    否则学生照着上面那句抄、漏了单双面，只会被判「还没说清楚」。
        {'cmd': '单面 / 双面', 'desc': '每次下单都要说，不默认'},
        #    v24：一批文件不再按参数拆单 —— 一次发几份就是**一张单、一个单号**，
        #    每份可以带自己的档位/份数/单双面。所以这里不再写「同参数的合成一张单」
        #    （那句话现在会让人以为参数不同就会分成几张单、拿几个号）。
        {'cmd': '一次发多份文件', 'desc': '合成一张单、只给一个单号'},
        {'cmd': '备注 内容', 'desc': '下单过程中随时发，加到这一单上'},
        {'cmd': '打印服务', 'desc': '看有哪些现成服务；带编号下单'},
    ]},
    {'title': '查询', 'items': [
        {'cmd': '价目表', 'desc': '各档纸张与单价、注意事项（卡片）'},
        {'cmd': '订单', 'desc': '最近的订单与状态（卡片）'},
        {'cmd': '单号 25124', 'desc': '查某一单；单号就是取件报的那串'},
        {'cmd': '我的', 'desc': '下单概况与存储用量（卡片）'},
        {'cmd': '公告', 'desc': '看最新公告'},
    ]},
    {'title': '设置', 'items': [
        {'cmd': '设置', 'desc': '看当前偏好；网页端改的是同一份'},
        {'cmd': '通知 开/关', 'desc': '可取件时要不要推到这个 QQ'},
        {'cmd': '免打扰 22:00-08:00', 'desc': '这段时间先不推、白天补推'},
        {'cmd': '隐藏已取件 开/关', 'desc': '「订单」里不显示已取件的单'},
        {'cmd': '卡片 开/关', 'desc': '关掉后表格类查询改用纯文字'},
        {'cmd': '默认 3 双面 2份', 'desc': '下单默认参数（3 是价目表里的编号）'},
    ]},
    {'title': '其它', 'items': [
        {'cmd': '反馈 你的问题', 'desc': '提交工单；「工单」看进展'},
        {'cmd': '工单', 'desc': '看工单进展与管理员回复'},
        {'cmd': '撤回 单号', 'desc': '撤回未被接单的订单（要再确认一次）'},
        #    下面两条是 2026-09-28 补的：命令表里一直有它们（_ZH_EXACT 的「取消」
        #    与「帮助」），但帮助卡漏了 —— 学生按卡片学不到「怎么反悔」和
        #    「怎么看这份清单」。帮助卡是唯一一份对外的命令说明，漏一条就等于
        #    那条命令对只看卡片的人不存在。
        {'cmd': '取消', 'desc': '下单途中发，作废这一批文件'},
        {'cmd': '帮助', 'desc': '看这份命令清单（卡片）'},
    ]},
]


@bp.get('/api/bot/ping')
def api_bot_ping():
    """供独立 printbot 进程验证后端地址与令牌是否可用。"""
    return jsonify({'code': 0, 'msg': 'QQ Bot 接口可用'})


def _resolve_bot_user(conn, qq):
    """按 QQ 号解析账号，返回 (账号行, None) 或 (None, (响应, 状态码))。

    三种结果刻意分开说话：
      没有账号   → 引导去网页注册（bot 不代注册，那会绕开学号名单闸门）；
      已停用/注销 → 明说账号状态，让人知道该找管理员而不是反复重试；
      多个在用账号 → 存量脏数据（唯一索引建成前的历史遗留），拒绝并留痕，
                    这种时候选哪一个都是替用户猜，猜错就是把单下到别人头上。
    """
    rows = conn.execute(
        'SELECT id, nickname, real_name, role, status, qq FROM users WHERE qq = ?',
        (qq,)).fetchall()
    if not rows:
        return None, (jsonify({
            'code': 404,
            'msg': '还没有账号关联这个 QQ 号。请先在网页端用学号注册，'
                   '注册时把 QQ 号填成这个号，再来找我',
        }), 404)
    live = [r for r in rows if r['status'] == STATUS_ACTIVE]
    if not live:
        state = '已注销' if rows[0]['status'] != STATUS_DISABLED else '已被停用'
        return None, (jsonify({
            'code': 403, 'msg': '这个 QQ 关联的账号%s，请联系管理员处理' % state,
        }), 403)
    if len(live) > 1:
        security_event('bot_identity_ambiguous',
                       'qq=%s 命中 %s 个在用账号，已拒绝操作' % (qq, len(live)))
        return None, (jsonify({
            'code': 409, 'msg': '这个 QQ 关联了多个账号，请找管理员核对处理',
        }), 409)
    return live[0], None


def _identify(requested_qq):
    """解析 QQ 并把账号装进 g.user，之后的共享建单函数/留痕都以这个人署名。

    返回 None 表示已应答错误响应，调用方直接 return 那个响应。
    """
    qq = str(requested_qq or '').strip()
    #    isascii 也要判：`'１２３'.isdigit()` 是 True —— 全角数字能一路走到查库，
    #    结果是把「这个 QQ 注册过没有」变成一个 200/404 的探测接口。
    if (not qq.isdigit() or not qq.isascii()
            or not (5 <= len(qq) <= 12) or qq.startswith('0')):
        return jsonify({'code': 400, 'msg': 'qq 缺失或格式不合法'}), 400
    with db_conn() as conn:
        user, error = _resolve_bot_user(conn, qq)
    if error is not None:
        return error
    # g.user 是本请求内的临时身份：identify_bot_request 只放了请求进来，
    # 这里才把「这个 QQ 是谁」定下来。建单、留痕都认它。
    g.user = dict(user)
    return None


@bp.get('/api/bot/orders')
def api_bot_orders():
    """这个 QQ 的最近订单（含状态与单号）。都是本人自己的数据。"""
    error = _identify(request.args.get('qq'))
    if error is not None:
        return error
    # nickname 一定要带上：机器人那边用它称呼本人，测试里也钉着这条
    # （重构取数时漏过一次，test_bot_features 当场报出来）
    return jsonify({'code': 0, 'msg': 'ok', 'nickname': g.user['nickname'],
                    **_orders_payload(g.user['id'])})


def _orders_payload(uid, conn=None):
    """本人最近订单。文本回复与卡片**共用这一份取数** —— 两处各算一遍迟早对不上。

    conn 传进来就复用调用方的连接（卡片那条路要连查好几张表，
    每张表各开一次连接既慢、又容易在写库时互相撞锁）。
    """
    # 条数与「隐藏已取件」来自用户偏好：**在 SQL 里生效**，不是让机器人少画几行 ——
    # 少画的那些数据还是出了库，而用户以为自己关掉了。
    user_prefs = prefs.get_prefs(uid, conn)
    sql = '''
        SELECT o.id, o.status, o.claimed_by, o.pickup_code, o.price, o.est_price, o.filename,
               o.preset_content, o.copies, o.duplex,
               datetime(o.create_time, 'localtime') AS create_time
        FROM orders o WHERE o.user_id = ?%s ORDER BY o.id DESC LIMIT ?
    ''' % (" AND o.status <> '%s'" % ST_DONE if user_prefs['hide_done_orders'] else '')
    limit = user_prefs['orders_page_size']
    if conn is None:
        with db_conn() as own:
            rows = own.execute(sql, (uid, limit)).fetchall()
    else:
        rows = conn.execute(sql, (uid, limit)).fetchall()
    orders = []
    for row in rows:
        # 文件单报文件名、预设单报服务内容：bot 端拼的是同一条「这单要打什么」。
        title = (row['preset_content'] or row['filename'] or '').replace('\n', ' ')
        orders.append({
            'order_id': row['id'],
            'status': row['status'],
            'claimed_by': row['claimed_by'],
            'pickup_code': row['pickup_code'],
            'price': row['price'],
            #    预估价与最终价**两个都给**，让机器人那边的卡片/文本自己决定怎么显示
            #    （还没定价的单显示「预估 ¥x」，定过价的显示实际金额）——
            #    在服务端挑一个塞进 price，等于让「哪个才是要收的钱」变得看不出来。
            'est_price': row['est_price'],
            #    v24：整单的份数是**总份数**，单双面在几份不一样时是 'mixed'。
            #    两个都原样给出去，让卡片/文字自己决定怎么说 —— 服务端在这一层
            #    替它挑一个值，等于把「混合」这件事藏起来（打印员按那一列备纸）。
            'copies': row['copies'],
            'duplex': row['duplex'],
            'title': title[:60],
            'create_time': row['create_time'],
        })
    return {'orders': orders}


@bp.get('/api/bot/order')
def api_bot_order():
    """按**单号**查一张单（状态 + 单号）。

    2026-09-21：用户面前只保留一个标识 —— **单号**（5 位数字、首位非 0；老单可能还是 4 位，查询同时兼容两种长度）。
    内部自增 ID 不再出库给用户看，所有操作都拿单号来。
    `order_id` 参数作兼容保留，但只对**还没取件**的单生效（已取件的单
    用旧编号也能查到，方便老消息里的引用不至于立刻失效）。

    只认自己的单：别人的单按「不存在」回答 —— 这个接口不能被拿来当探测仪。
    """
    error = _identify(request.args.get('qq'))
    if error is not None:
        return error
    handle = (request.args.get('handle') or '').strip()
    legacy_id = (request.args.get('order_id') or '').strip()
    with db_conn() as conn:
        row = None
        if handle:
            # 单号可能被历史数据复用（唯一索引只保证**未取件**的单之间不重复），
            # 所以优先回还没取件的那张 —— 与柜台「凭码核对」同一个口径。
            row = conn.execute(
                'SELECT id, status, claimed_by, pickup_code FROM orders '
                'WHERE pickup_code = ? AND user_id = ? '
                "ORDER BY (status = '%s') ASC, id DESC LIMIT 1" % ST_DONE,
                (handle, g.user['id'])).fetchone()
        #    `int()` 只对**合理长度**的数字串安全（P2-4）：CPython 对超过 4300 位的
        #    十进制串直接抛 ValueError（防 DoS 的那道限制），而这里是请求参数 ——
        #    一个超长数字串就能把接口打成 500。isascii() 也要判，理由同 _identify：
        #    全角数字 `'１２３'.isdigit()` 是 True，放进去等于绕过格式校验查库。
        #    12 位是 orders.id 的宽松上限（现在还是 4~5 位），够兼容到很久以后。
        elif legacy_id.isdigit() and legacy_id.isascii() and len(legacy_id) <= 12:
            row = conn.execute(
                'SELECT id, status, claimed_by, pickup_code FROM orders WHERE id = ? AND user_id = ?',
                (int(legacy_id), g.user['id'])).fetchone()
        else:
            return jsonify({'code': 400, 'msg': '用法：单号 1234'}), 400
    if row is None:
        return jsonify({'code': 404, 'msg': '没有找到这张单，核对一下单号'}), 404
    if row['status'] == ST_DONE:
        return jsonify({'code': 0, 'msg': '这张单已经取件了', 'status': row['status'],
                        'pickup_code': None})
    return jsonify({'code': 0, 'msg': 'ok', 'status': row['status'],
                    'claimed_by': row['claimed_by'], 'pickup_code': row['pickup_code']})


@bp.get('/api/bot/presets')
def api_bot_presets():
    """当前可用的预设打印服务清单（学生选一条来下单）。

    **刻意不查身份**（P2-3）。项目文档写的是「帮助卡是唯一不查身份的例外」，
    与这里不一致 —— 差别是有意的，理由如下：
      · 这条清单是一份**价目化的服务单**（有描述、有定价、有绑定的档位），
        和价目表 / 公告是同一种东西：贴在柜台上的公开信息，不含任何人的数据；
      · 没注册的 QQ 问「打印服务」时，先被要求去注册、再看到清单，
        顺序反了 —— 他得先知道有什么服务、多少钱，才谈得上要不要注册；
      · 下**预设单**（POST /api/bot/order/preset）照旧要身份，公开的只是「看」这一步。
    文档那句话以后要不要跟着改由业主定；代码这一侧保持公开，注释钉住原因，
    免得下一次整理时被人「顺手补齐」成查身份，把这条路径又弄回原来的样子。
    """
    return jsonify({'code': 0, 'msg': 'ok', **_presets_payload()})


def _presets_payload(conn=None):
    """预设清单。文本回复与卡片共用（见 _orders_payload 的说明）。"""
    if conn is None:
        with db_conn() as own:
            rows = _active_presets(own)
    else:
        rows = _active_presets(conn)
    return {'presets': [_preset_dict(row) for row in rows]}


def _preset_dict(row):
    """一条预设对机器人的样子。

    文本清单、卡片、下单流程共用这一份 —— 各拼一次迟早出现
    「清单上写着 ¥5、卡片上却没有价」这种同一件事两个说法。
    v22 起带上定价与绑定的价目项：学生选服务时该看到的正是
    「这条服务多少钱、用什么纸」，而不是只看到一句描述。
    """
    return {
        'preset_id': row['id'],
        # 换行压成空格：QQ 消息里一段多行说明会把清单顶得没法看
        'content': (row['content'] or '').replace('\n', ' '),
        'price_item_id': row['price_item_id'],
        'price_item_label': pricing.format_item_label(
            {'paper': row['item_paper'], 'kind': row['item_kind']}),
        'preset_price': row['preset_price'],
        #    与网页端同一个判据：**看 doc_file（文件在不在），不看 doc_name（显示名可空）**。
        #    详见 utils.doc_kind 那段 —— 拿显示名判存在，会出现「文件在、入口没有」。
        'has_doc': bool(row['doc_file']),
    }


def _active_presets(conn):
    """启用中的预设打印服务。三个端点共用一份 SQL，避免「一个改了另一个忘」。

    带上绑定的价目项与定价（v22），理由见 _preset_dict。
    """
    return conn.execute('''
        SELECT p.id, p.content, p.price_item_id, p.preset_price, p.doc_file, p.doc_name,
               i.paper AS item_paper, i.kind AS item_kind
        FROM print_presets p
        LEFT JOIN price_items i ON i.id = p.price_item_id
        WHERE p.is_active = 1
        ORDER BY p.id
        LIMIT 20
    ''').fetchall()


def _price_items_payload(conn=None):
    """启用中的价目表（机器人追问流程与价目表卡共用这一份取数）。

    与网页端 `pricing.list_items(only_active=True)` **同一个函数** ——
    机器人那边的菜单编号必须与网页端下拉里的条目一一对应，
    各查各的迟早出现「机器人的 3 号是相纸、网页的 3 号是 A4」。
    """
    return [{
        'price_item_id': item['id'],
        'label': pricing.format_item_label(item),
        'paper': item['paper'],
        'kind': item['kind'],
        'color': item['color'],
        'price_single': item['price_single'],
        'price_double': item['price_double'],
        #    双面价为空 = **不支持双面**。机器人据此决定要不要问那一句 ——
        #    让它先问、用户答了再说"不行"，比不问更糟。
        'supports_duplex': pricing.supports_duplex(item),
        'note': item['note'] or '',
    } for item in pricing.list_items(conn, only_active=True)]


@bp.get('/api/bot/print-options')
def api_bot_print_options():
    """下单要用的两份清单：预设服务 + **价目表**（对应网页端 /api/print-options）。

    一次全给，和网页端一样的理由：这两份清单是下单流程的两步，
    拆成两个请求只会多一次往返、多一种「一个到了一个没到」的中间态。

    **不查身份**，理由同 api_bot_presets 的 docstring（P2-3）：这里的两个返回值
    都是公开的价目信息（预设服务 + 价目表），不含任何账号数据；真正要身份的是
    下单那一步。与文档「只有帮助卡不查身份」那句不一致，是有意的取舍。
    """
    with db_conn() as conn:
        presets = _active_presets(conn)
        items = _price_items_payload(conn)
    return jsonify({
        'code': 0,
        'msg': 'ok',
        'presets': [_preset_dict(r) for r in presets],
        'price_items': items,
        #    与网页端 /api/print-options 同一个字段：printbot 启动自检拿它核对
        #    自己的 BATCH_MAX_FILES —— 那条「必须 ≤ 服务端」的约定原先只活在
        #    注释里，超了的话学生传完文件才在最后一步被顶回来。
        'batch_max_files': BATCH_ORDER_MAX_FILES,
    })


@bp.get('/api/bot/preset-doc/<int:pid>')
def api_bot_preset_doc(pid):
    """把预设的附带文档渲染成**图片**发给机器人（手机 QQ 里没有「打开 PDF」这回事）。

    网页端走的是 `/api/preset-doc/<id>`，那边把原始字节交给 pdf.js —— 翻页、
    缩放、高清都是浏览器的事。QQ 这条路上唯一能显示的东西是图片，
    所以这里返回 PNG，并把总页数放在 `X-Doc-Pages` 里，让机器人知道该发几张。

    **要身份**（与网页端 `@login_required` 对齐）：样张是给学生看的，
    不是贴在墙上的价目表。注意 `/api/bot/print-options` 不查身份 ——
    那份清单只有服务名和价格，与这里的边界不是同一条线。

    渲染不出来时回 500 并给一句人话，**绝不发半张图**。
    """
    error = _identify(request.args.get('qq'))
    if error is not None:
        return error

    try:
        page = int(request.args.get('page') or 1)
    except (TypeError, ValueError):
        page = 1
    if page < 1:
        page = 1

    with db_conn() as conn:
        row = find_preset(conn, pid)
    if row is None or not row['doc_file']:
        return jsonify({'code': 404, 'msg': '这条打印服务没有附带文档'}), 404
    path = resolve_contained_file(PRESET_DOC_FOLDER, row['doc_file'])
    if path is None:
        #    库里记着文件名、盘上却没有：运维事故，但要有一句能看懂的话
        #    （与网页端 `/api/preset-doc` 的 404 同一个口径）。
        logger.warning('预设文档文件不见了：preset=%s', pid)
        return jsonify({'code': 404, 'msg': '文档文件不见了，让管理员重新传一次'}), 404

    data = preset_doc_render.render_page(path, page)
    if data is None:
        return jsonify({'code': 500, 'msg': '这份文档渲染不出来（可能文件坏了）'}), 500
    pages = preset_doc_render.doc_pages(path) or 1
    resp = Response(data,
                    mimetype=('image/jpeg'
                              if preset_doc_render.is_image(path) else 'image/png'))
    resp.headers['X-Doc-Pages'] = str(pages)
    resp.headers['X-Doc-Page'] = str(page)
    #    不要让它被中间层缓存：管理员随时可以换掉这份文档，而图片没有任何
    #    版本标识可以进 URL（预设表没有 version 列），缓存住就只能靠用户自己清。
    resp.headers['Cache-Control'] = 'no-store'
    return resp


@bp.get('/api/bot/preset-doc/<int:pid>/grid')
def api_bot_preset_doc_grid(pid):
    """九合一：前 9 页缩成一格一页拼成**一张**图，一屏看完。

    为什么换掉「一页一条消息」：六条消息发下去，学生还是不知道「这份东西整体
    长什么样」，而手机上连着六张图只是刷屏。一张九合一解决的是同一个问题，
    代价只有一条消息。

    **超过 9 页的部分不在这里发**：响应头 `X-Doc-Link` 给一个十分钟的临时链接，
    那边能一页页翻，而且只能看不能存（见 routes/doc_preview.py 的三条边界）。
    链接用 `config.SITE_URL` 拼，**不用 `request.host_url`** —— app.py 只信任
    `x-forwarded-for`，反代后面的 host 会是内网地址，学生点开就是个死链。
    """
    error = _identify(request.args.get('qq'))
    if error is not None:
        return error

    with db_conn() as conn:
        row = find_preset(conn, pid)
    if row is None or not row['doc_file']:
        return jsonify({'code': 404, 'msg': '这条打印服务没有附带文档'}), 404
    path = resolve_contained_file(PRESET_DOC_FOLDER, row['doc_file'])
    if path is None:
        logger.warning('预设文档文件不见了：preset=%s', pid)
        return jsonify({'code': 404, 'msg': '文档文件不见了，让管理员重新传一次'}), 404

    data = preset_doc_render.render_grid(path)
    if data is None:
        return jsonify({'code': 500, 'msg': '这份文档渲染不出来（可能文件坏了）'}), 500
    pages = preset_doc_render.doc_pages(path) or 1
    resp = Response(data, mimetype='image/png')
    resp.headers['X-Doc-Pages'] = str(pages)
    if pages > preset_doc_render.GRID_MAX_PAGES:
        resp.headers['X-Doc-Link'] = '%s/d/%s' % (SITE_URL, make_token(pid))
    resp.headers['Cache-Control'] = 'no-store'
    return resp


@bp.get('/api/bot/price-table')
def api_bot_price_table():
    """机器人的「价目表」命令：价目项 + 说明文字。

    与网页端 /api/price-table 同源（同一个取数函数），**不查身份** ——
    价目表本来就是贴在柜台上给人看的那张纸，没注册的 QQ 问一句「多少钱」
    也该得到答案，而不是先被要求去注册（与帮助卡同一个取舍）。
    """
    with db_conn() as conn:
        items = _price_items_payload(conn)
        rules = pricing.get_rules(conn)
    return jsonify({'code': 0, 'msg': 'ok', 'items': items,
                    'notes': rules.get('notes') or '',
                    'enabled': bool(rules.get('enabled'))})


@bp.get('/api/bot/announcement')
def api_bot_announcement():
    """当前生效的公告（没有就 announcement=null）—— 与网页端公告栏同一个口径：
    只取 is_active=1 里最新的一条。

    **不查身份**，理由同 api_bot_presets 的 docstring（P2-3）：公告是写给全校看的
    那张纸，未注册的 QQ 也该读得到 —— 它恰好还承担着「告诉他怎么注册」的作用。
    真正该守的是**谁能改**公告（管理端），不是谁能看。与文档那句「只有帮助卡
    不查身份」不一致，这是有意留下的公开口子。
    """
    with db_conn() as conn:
        row = conn.execute('''
            SELECT id, content, datetime(update_time, 'localtime') AS update_time
            FROM announcements WHERE is_active = 1 ORDER BY id DESC LIMIT 1
        ''').fetchone()
    return jsonify({'code': 0, 'msg': 'ok', 'announcement': dict(row) if row else None})


@bp.get('/api/bot/me')
def api_bot_me():
    """个人汇总：订单分档计数、累计花费、在盘用量。

    口径逐项对齐网页端设置页（`api_me_overview`）：进行中 = 待计费+待打印+打印中
    （对本人来说待计费这单还没结束），花费只算已定价的；用量走 quota_snapshot
    那一套。两处算法一致，才不会出现「网页说还剩 3GB、bot 说已满」。
    """
    error = _identify(request.args.get('qq'))
    if error is not None:
        return error
    return jsonify({'code': 0, 'msg': 'ok', **_me_payload(g.user['id'], g.user['nickname'])})


def _me_payload(uid, nickname, conn=None):
    """个人汇总（文本回复与卡片共用）。口径见上面的 docstring，别在这里另算一套。"""
    sql_counts = 'SELECT status, COUNT(*) AS c FROM orders WHERE user_id = ? GROUP BY status'
    sql_spent = 'SELECT COALESCE(SUM(price), 0) AS s FROM orders WHERE user_id = ?'
    if conn is None:
        with db_conn() as own:
            counts = {r['status']: r['c'] for r in own.execute(sql_counts, (uid,)).fetchall()}
            spent = own.execute(sql_spent, (uid,)).fetchone()['s']
    else:
        counts = {r['status']: r['c'] for r in conn.execute(sql_counts, (uid,)).fetchall()}
        spent = conn.execute(sql_spent, (uid,)).fetchone()['s']
    return {
        'nickname': nickname,
        'orders': {
            'total': sum(counts.values()),
            'in_progress': sum(counts.get(s, 0) for s in (ST_UNPRICED, ST_PENDING, ST_PRINTING)),
            # 同 account.py：未取件也是「还没取」，一并算给 ready。
            'ready': counts.get(ST_READY, 0) + counts.get(ST_UNCLAIMED, 0),
            'unclaimed': counts.get(ST_UNCLAIMED, 0),
            'done': counts.get(ST_DONE, 0),
            'spent': round(spent or 0.0, 2),
        },
        'usage': quota_snapshot(uid),
    }


@bp.post('/api/bot/order/withdraw')
def api_bot_order_withdraw():
    """自助撤回「自己的、还没被接单的」订单（与网页端 /api/order/<id>/withdraw 同一套规则）。

    这是**唯一真会删数据**的 bot 接口。守卫与删除收口在
    orders.withdraw_own_order（网页端同一份实现）：别人的单 403 并留痕、
    已接单 400、已取件 400、条件 DELETE + rowcount 兜并发 —— 这里只负责
    「按单号找到是哪一单」与限流。
    """
    data = request.get_json(silent=True) or {}
    error = _identify(data.get('qq'))
    if error is not None:
        return error
    uid = g.user['id']
    #    撤回是**真删数据**的接口，给它一把宽松的频率闸（10 次 / 分钟）：
    #    正常学生一分钟顶多撤一两单，而脚本拿着一个 QQ 号刷的代价是库里留痕被灌满、
    #    盘上的文件被反复删。阈值取得松是刻意的 —— 它挡的是刷量，不是手抖。
    #    ⚠️ `hit_limit` 返回 True 表示**超过**了（写成 `if not` 会把第一次请求拦掉）。
    if hit_limit('bot_withdraw:%s' % uid, 10, 60):
        return rate_limited('bot_withdraw_rate_limited',
                            '账号 %s 一分钟内提交超过 10 次撤回（QQ）' % g.user['nickname'],
                            '操作太频繁了，稍等一会儿再试')
    # 用户面前只有一个标识：**单号**。`order_id` 作兼容保留（老消息里可能还有），
    # 但优先用单号 —— 它才是「以后所有操作都用它」的那个号。
    handle = str(data.get('handle') or '').strip()
    legacy_id = data.get('order_id')
    with db_conn() as conn:
        if handle:
            row = conn.execute(
                'SELECT id, user_id, claimed_by, status, filename, file_path FROM orders '
                'WHERE pickup_code = ? AND user_id = ? '
                "ORDER BY (status = '%s') ASC, id DESC LIMIT 1" % ST_DONE,
                (handle, uid)).fetchone()
        elif isinstance(legacy_id, int) and not isinstance(legacy_id, bool) and legacy_id > 0:
            row = conn.execute(
                'SELECT id, user_id, claimed_by, status, filename, file_path '
                'FROM orders WHERE id = ?', (legacy_id,)).fetchone()
        else:
            return jsonify({'code': 400, 'msg': '用法：撤回 1234（1234 是单号）'}), 400
        if row is None:
            return jsonify({'code': 404, 'msg': '没有找到这张单，核对一下单号'}), 404
        order_id = row['id']

    #    守卫与删除收口在 orders.withdraw_own_order（网页端同一份实现）——
    #    这里曾经是它的近全文拷贝，已经漂过一处（删文件失败的日志口径不一致）。
    #    删除用户数据的守卫两条路必须永远一个口径。
    row, file_paths, error = withdraw_own_order(
        order_id, uid, timeline_prefix='（QQ，单号 %s）' % (handle or '—'))
    if error is not None:
        return error
    logger.info('订单 #%s 被 %s 通过 QQ 撤回，文件=%s（%d 份） ip=%s',
                order_id, g.user['nickname'],
                row['filename'] or '（无文件）',
                len(file_paths), client_ip())
    return jsonify({'code': 0, 'msg': '订单已撤回'})


# ---- 工单（问题反馈）：QQ 那一侧的三件事 —— 发起 / 看进展 / 回复 ----------------
# 复用的是网页端同一套表与同一套守卫：只有普通用户能发起（管理员直接在工单列表回复）、
# 进行中的工单数上限 TICKET_MAX_OPEN、只有本人能看和回、已关闭要先在网页端重开。
# 差别只在「谁在看」：网页端点开详情算已读，bot 这边**看列表就算已读** ——
# 列表里带着最新回复的正文，用户确实看到了，再留着未读标记只会让网页端白闪一个红点。

@bp.post('/api/bot/ticket')
def api_bot_ticket_create():
    data = request.get_json(silent=True) or {}
    error = _identify(data.get('qq'))
    if error is not None:
        return error
    if g.user['role'] != ROLE_USER:
        return jsonify({'code': 403, 'msg': '管理员无需发起工单，直接在网页端工单列表里回复即可'}), 403
    subject = (data.get('subject') or '').strip()
    body = (data.get('body') or '').strip()
    if not (2 <= len(subject) <= TICKET_SUBJECT_MAX):
        return jsonify({'code': 400, 'msg': '标题需为 2-%s 个字' % TICKET_SUBJECT_MAX}), 400
    if not (2 <= len(body) <= TICKET_BODY_MAX):
        return jsonify({'code': 400, 'msg': '内容需为 2-%s 个字' % TICKET_BODY_MAX}), 400

    with db_conn() as conn:
        open_count = conn.execute(
            "SELECT COUNT(*) AS c FROM tickets WHERE user_id = ? AND status = 'open'",
            (g.user['id'],)).fetchone()['c']
        if open_count >= TICKET_MAX_OPEN:
            return jsonify({'code': 429,
                            'msg': '你有 %s 个进行中的工单，请等处理完再发起新的'
                                   % TICKET_MAX_OPEN}), 429
        cursor = conn.execute(
            "INSERT INTO tickets (user_id, subject, status) VALUES (?, ?, 'open')",
            (g.user['id'], subject))
        ticket_id = cursor.lastrowid
        conn.execute('''
            INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
            VALUES (?, ?, ?, ?)
        ''', (ticket_id, g.user['id'], g.user['role'], body))
        conn.commit()
    logger.info('工单 #%s 由 %s 通过 QQ 发起 ip=%s', ticket_id, g.user['nickname'], client_ip())
    return jsonify({'code': 0, 'msg': '已提交', 'ticket_id': ticket_id})


@bp.get('/api/bot/tickets')
def api_bot_tickets():
    """我的工单（最近的在前）。未读数照网页端的算法现算，顺手标记已读。"""
    error = _identify(request.args.get('qq'))
    if error is not None:
        return error
    return jsonify({'code': 0, 'msg': 'ok', **_tickets_payload(g.user['id'])})


def _tickets_payload(uid):
    """我的工单列表。文本回复与卡片共用。

    **「看列表即已读」的口径写在这里**：两条路都必须做同一次标记，
    否则用卡片看一遍、未读还在，用户会以为没看到过回复。
    """
    with db_conn() as conn:
        rows = conn.execute('''
            SELECT t.id, t.subject, t.status,
                   datetime(t.update_time, 'localtime') AS update_time,
                   (SELECT COUNT(*) FROM ticket_messages m
                     WHERE m.ticket_id = t.id AND m.sender_role <> 'user'
                       AND (t.user_read_time IS NULL OR m.create_time > t.user_read_time)) AS unread,
                   (SELECT COUNT(*) FROM ticket_messages m WHERE m.ticket_id = t.id) AS msg_count,
                   (SELECT m.body FROM ticket_messages m WHERE m.ticket_id = t.id
                     ORDER BY m.id DESC LIMIT 1) AS last_body
            FROM tickets t WHERE t.user_id = ?
            ORDER BY t.update_time DESC, t.id DESC LIMIT 5
        ''', (uid,)).fetchall()
        if rows:
            # 列表里就带着最新回复，用户看到了 —— 与网页端「点开即已读」同一个口径。
            # ⚠️ 只标**这一次真的返回的那几条**（P1-2）：上面那句 LIMIT 5 之外还有
            # 工单，按 user_id 全表更新会把用户根本没看过的那些也标成已读 ——
            # 回复从此不再显示未读，而这件事不报错，只是「我明明有 8 个工单，
            # 机器人只说 5 个，剩下 3 个的回复再也没提醒过」。
            ticket_ids = [r['id'] for r in rows]
            conn.execute(
                'UPDATE tickets SET user_read_time = CURRENT_TIMESTAMP WHERE user_id = ? '
                'AND id IN (%s)' % ','.join('?' * len(ticket_ids)),
                (uid, *ticket_ids))
            conn.commit()
    return {'tickets': [{'ticket_id': r['id'], 'subject': r['subject'], 'status': r['status'],
                         'unread': r['unread'], 'msg_count': r['msg_count'],
                         'last_body': r['last_body'] or '', 'update_time': r['update_time']}
                        for r in rows]}


@bp.post('/api/bot/ticket/reply')
def api_bot_ticket_reply():
    data = request.get_json(silent=True) or {}
    error = _identify(data.get('qq'))
    if error is not None:
        return error
    #    工单回复是纯写入（每条都落一行 ticket_messages 并把会话顶上来），
    #    一把 20 次 / 分钟的闸挡的是「脚本拿着一个 QQ 号刷回复」。
    #    正常对话远到不了这个频率（一句话想两分钟的人有的是）。
    #    ⚠️ `hit_limit` 返回 True 表示**超过**了，别写成 `if not`。
    if hit_limit('bot_ticket_reply:%s' % g.user['id'], 20, 60):
        return rate_limited('bot_ticket_reply_rate_limited',
                            '账号 %s 一分钟内提交超过 20 次工单回复（QQ）'
                            % g.user['nickname'], '回复太频繁了，稍等一会儿再发')
    ticket_id = data.get('ticket_id')
    body = (data.get('body') or '').strip()
    if isinstance(ticket_id, bool) or not isinstance(ticket_id, int) or ticket_id < 1:
        return jsonify({'code': 400, 'msg': '工单号应为数字'}), 400
    if not (1 <= len(body) <= TICKET_BODY_MAX):
        return jsonify({'code': 400, 'msg': '回复内容需为 1-%s 个字' % TICKET_BODY_MAX}), 400

    uid = g.user['id']
    with db_conn() as conn:
        ticket = conn.execute('SELECT * FROM tickets WHERE id = ?', (ticket_id,)).fetchone()
        if ticket is None:
            return jsonify({'code': 404, 'msg': '工单不存在'}), 404
        if ticket['user_id'] != uid:
            security_event('ticket_reply_denied',
                           '工单 #%s 属于 uid=%s，bot 请求来自 uid=%s'
                           % (ticket_id, ticket['user_id'], uid))
            return jsonify({'code': 403, 'msg': '无权回复该工单'}), 403
        if ticket['status'] == TICKET_CLOSED:
            return jsonify({'code': 400,
                            'msg': '这个工单已经关闭了，要接着聊请到网页端重新开一个'}), 400
        conn.execute('''
            INSERT INTO ticket_messages (ticket_id, sender_id, sender_role, body)
            VALUES (?, ?, ?, ?)
        ''', (ticket_id, uid, g.user['role'], body))
        # 回复即刷新会话时间，并推进自己这一侧的已读（刚发完不该还显示未读）
        conn.execute('''
            UPDATE tickets
            SET update_time = CURRENT_TIMESTAMP, last_reply_by = ?,
                user_read_time = CURRENT_TIMESTAMP
            WHERE id = ?
        ''', (uid, ticket_id))
        conn.commit()
    logger.info('工单 #%s 收到来自 QQ 的回复 回复人=%s ip=%s',
                ticket_id, g.user['nickname'], client_ip())
    return jsonify({'code': 0, 'msg': '已发送'})


@bp.post('/api/bot/order/preset')
def api_bot_order_preset():
    """用预设打印服务下单（没有文件，机器人代学生提交）。

    打印参数用默认值（黑白 / 单面 / 1 份）：QQ 里追问颜色单双面会把流程
    拖成审问，参数留给网页端改（大纲第 10 节的既定取舍）。
    """
    data = request.get_json(silent=True) or {}
    error = _identify(data.get('qq'))
    if error is not None:
        return error

    # 与网页端共用同一把下单频控（见模块注释）。
    if hit_limit('upload:%s' % g.user['id'], UPLOAD_MAX_IN_WINDOW, UPLOAD_WINDOW_SECONDS):
        return rate_limited('bot_preset_order_rate_limited',
                            '账号 %s 在 %s 秒内提交超过 %s 次下单'
                            % (g.user['nickname'], UPLOAD_WINDOW_SECONDS, UPLOAD_MAX_IN_WINDOW),
                            '提交太频繁了，稍等一会儿再试')

    preset_id = data.get('preset_id')
    if isinstance(preset_id, bool) or not isinstance(preset_id, int) or preset_id < 1:
        return jsonify({'code': 400, 'msg': '请先发 /preset 看看有哪些服务，再发 /preset 编号 下单'}), 400

    #    v20 起没有 color 参数：颜色由价目项本身决定（resolve_price_item 会取
    #    pricing.item_color）。这里只收单双面。
    duplex = (data.get('duplex') or 'single').strip()
    duplex = duplex if duplex in ('single', 'double') else 'single'
    # 学生没写备注就是**空**。原先这里兜一句「通过 QQ 机器人下单」——
    # 那是系统往学生的备注里写字，订单台上就再也分不清哪句是学生说的
    # （用户实测报上来的）。来源改由 source 列表达，见 config.ORDER_SOURCE_*。
    remark = (data.get('remark') or '').strip()[:200]

    copies, error = parse_copies(data.get('copies'))
    if error:
        return jsonify({'code': 400, 'msg': error}), 400

    with db_conn() as conn:
        try:
            preset = find_preset(conn, preset_id)
            if preset is None:
                return jsonify({'code': 400, 'msg': '这个预设服务不存在了，重新发 /preset 看一下清单'}), 400
            if preset['is_active'] != 1:
                return jsonify({'code': 400, 'msg': '这个预设服务已经停用了，重新发 /preset 看一下清单'}), 400
            item, duplex, error = resolve_preset_item(conn, preset, data)
            if error:
                return jsonify({'code': 400, 'msg': error}), 400
            order_id, pickup_code, est_price = create_preset_order(
                preset, copies, item, duplex, remark, source=ORDER_SOURCE_BOT)
        except Exception:
            logger.exception('bot 预设下单失败：下单人=%s 预设#%s ip=%s',
                             g.user['nickname'], preset_id, client_ip())
            return jsonify({'code': 500, 'msg': '下单失败，请稍后重试'}), 500

    logger.info('新订单 #%s 下单人=%s（QQ） 预设#%s 份数=%s 单号=%s ip=%s',
                order_id, g.user['nickname'], preset_id, copies, pickup_code, client_ip())
    return jsonify({'code': 0, 'msg': '下单成功', 'order_id': order_id,
                    'pickup_code': pickup_code,
                    # v22 起预设单也可能有预估价（预设价 × 份数，或按附带文档的页数算）。
                    # 键必须在，理由同网页端。
                    'est_price': est_price})


@bp.post('/api/bot/order/file')
def api_bot_order_file():
    """QQ 里发来的文件落成订单：机器人取回文件后传到这里，与网页端
    /api/upload 走同一套校验（白名单 / 空文件 / 文件头 / 配额）和同一套
    建单函数。差别只有身份来源 —— 会话换成了「按 QQ 号解析出的账号」。"""
    error = _identify(request.form.get('qq'))
    if error is not None:
        return error

    # 与网页上传、预设下单共用同一把频控。
    if hit_limit('upload:%s' % g.user['id'], UPLOAD_MAX_IN_WINDOW, UPLOAD_WINDOW_SECONDS):
        return rate_limited('bot_file_order_rate_limited',
                            '账号 %s 在 %s 秒内提交超过 %s 次上传'
                            % (g.user['nickname'], UPLOAD_WINDOW_SECONDS, UPLOAD_MAX_IN_WINDOW),
                            '上传太频繁了，稍等一会儿再试')

    file = request.files.get('file')
    if file is None or not file.filename:
        return jsonify({'code': 400, 'msg': '没有收到文件，直接把文件发给我（不要压缩包）'}), 400

    duplex = request.form.get('duplex', 'single')
    duplex = duplex if duplex in ('single', 'double') else 'single'
    remark = (request.form.get('remark') or '').strip()[:200]

    copies, error = parse_copies(request.form.get('copies'))
    if error:
        return jsonify({'code': 400, 'msg': error}), 400
    with db_conn() as conn:
        item, duplex, error = resolve_price_item(conn, request.form)
    if error:
        return jsonify({'code': 400, 'msg': error}), 400

    #    落盘与文件校验收口到 orders.save_incoming_file —— 这里曾经手抄了一遍
    #    「白名单 → 配额（落盘前）→ 落盘 → 空文件 → 内容嗅探 → 配额（落盘后）」，
    #    成了这条规矩的第三份拷贝（直传 / 预上传 / 机器人各一份）；将来给
    #    save_incoming_file 加新校验时，这条老路会静默漏掉，症状就是
    #    「网页能传的文件 QQ 传不了」。顺带：这边原来用的是裸 os.remove，
    #    Windows 上文件被占用时会把本该回 400 的分支变成 500
    #    （save_incoming_file 统一走 discard_upload_file 就是为了这个）。
    info, error_response = save_incoming_file(file)
    if error_response is not None:
        return error_response
    original_name = info['name']
    save_path = info['path']

    try:
        #    color 传 'black' 只是个占位：有价目项时 create_order_from_saved_file
        #    会用 pricing.item_color(item) 覆盖它（颜色由价目项决定）；
        #    没有价目项（管理员还没配）时它才生效，而那正是"没得选"的老规矩。
        order_id, pickup_code, est_price = create_order_from_saved_file(
            original_name, save_path, 'black', duplex, remark, copies, item,
            source=ORDER_SOURCE_BOT)
    except Exception:
        #    create_order_from_saved_files 在它自己的 except 里删过一遍了，但那只
        #    覆盖「落库那一段」；它前面还有一段**纯计算**（把 entries 摊成 plans、
        #    取价目项、判能不能双面）在 try 之外，那一段抛异常时它根本走不到删除。
        #    所以这里必须自己兜一刀（判存在再删，幂等）—— 与网页端 /api/upload
        #    至今保留的那一刀同一个理由。少了它，这份文件就留在上传目录根下：
        #    没有订单认领、清理机制（只认订单指着的文件）与配额（只算未接单订单的
        #    文件）都不认它 —— 永久占盘、无人可见、日志里只有一条 500。
        discard_upload_file(save_path)
        logger.exception('bot 文件下单失败：下单人=%s 文件=%s ip=%s',
                         g.user['nickname'], original_name, client_ip())
        return jsonify({'code': 500, 'msg': '下单失败，请稍后重试'}), 500

    logger.info('新订单 #%s 下单人=%s（QQ） 文件=%s 大小=%sKB 单号=%s ip=%s',
                order_id, g.user['nickname'], original_name, info['size'] // 1024,
                pickup_code, client_ip())
    return jsonify({'code': 0, 'msg': '下单成功', 'order_id': order_id,
                    'pickup_code': pickup_code, 'est_price': est_price})


# ---- 批量下单：先逐份上传、再一组一张单（2026-09-28）------------------------
#
# 为什么不把几份文件塞进一个 multipart 请求：Flask 的 MAX_CONTENT_LENGTH 卡的是
# **整个请求体**（默认 50MB），三份 20MB 的讲义合在一起当场 413 —— 而用户
# 没做错任何事，他只是想一次打三份材料。所以走网页端那套两段式：
#   ① 一份文件一个请求（POST /api/bot/upload/prepare）→ 收进 .pending、换 token；
#   ② 一组**同参数**的文件一个请求（POST /api/bot/order/prepared）→ 建一张订单。
# 多出来的是几次跨洋往返（每次约 200ms），比让用户把文件重发一遍便宜得多。
#
# 这一批接口与网页端共用 routes/estimate.py 里的同一批函数（save_incoming_file /
# store_pending_file / validate_order_groups / commit_prepared_group）——
# 各写一遍的话，迟早出现「网页传的文件会搬出 .pending、机器人传的留在里面」，
# 而后者要等 TTL 清理删掉文件才会暴露（那时订单还指着它）。


@bp.post('/api/bot/upload/prepare')
def api_bot_upload_prepare():
    """把一份文件先传上来，**不下单**，换一个 file_token。"""
    error = _identify(request.form.get('qq'))
    if error is not None:
        return error

    if hit_limit('upload:%s' % g.user['id'], UPLOAD_MAX_IN_WINDOW, UPLOAD_WINDOW_SECONDS):
        return rate_limited('bot_upload_prepare_rate_limited',
                            '账号 %s 在 %s 秒内提交超过 %s 次上传'
                            % (g.user['nickname'], UPLOAD_WINDOW_SECONDS, UPLOAD_MAX_IN_WINDOW),
                            '上传太频繁了，稍等一会儿再试')

    file = request.files.get('file')
    if file is None or not file.filename:
        return jsonify({'code': 400, 'msg': '没有收到文件，直接把文件发给我（不要压缩包）'}), 400

    # 落盘 + 文件本身的校验（白名单 / 空文件 / 内容嗅探 / 配额）与网页端
    # 和单文件下单那条路完全共用，见 orders.save_incoming_file 的 docstring。
    info, error_response = save_incoming_file(file)
    if error_response is not None:
        return error_response

    try:
        token = store_pending_file(g.user['id'], info['path'], info['ext'])
    except OSError:
        discard_upload_file(info['path'])
        logger.exception('bot 预上传收进 .pending 失败：账号=%s 文件=%s',
                         g.user['nickname'], info['name'])
        return jsonify({'code': 500, 'msg': '文件没能存下来，请重新发一次'}), 500

    pages, note = pages_for_pending(g.user['id'], token)
    logger.info('bot 预上传完成：账号=%s 文件=%s 大小=%sKB 页数=%s ip=%s',
                g.user['nickname'], info['name'], info['size'] // 1024,
                pages if pages is not None else '（%s）' % note, client_ip())
    return jsonify({
        'code': 0,
        'file_token': token,
        'filename': info['name'],
        'size': info['size'],
        'pages': pages,
        'pages_note': note,
    })


@bp.post('/api/bot/order/prepared')
def api_bot_order_prepared():
    """用**已经传上来**的文件建单。**一个 group = 一张订单 = 一个单号**。

    v24 起组内每份文件可以带自己的档位 / 份数 / 单双面（`files[i]` 上的
    `price_item_id / copies / duplex`，缺了落组级）。这里**刻意不做任何按参数
    分组的事**：分组（`resolve_spec` 那一步）在 printbot 里，它决定「一批文件
    该发几个 group」；服务端只按收到的 group 建单，收到的份数就是一张单的份数。
    在服务端再拆一次的话，学生一次发五份就会拿到好几个单号 —— 而 v24 的全部
    意义就是「一次提交只拿一个单号」。实际判据只有一处：routes/estimate.py 的
    validate_order_groups。
    """
    data = request.get_json(silent=True) or {}
    error = _identify(data.get('qq'))
    if error is not None:
        return error

    # 与网页下单、单文件下单共用同一把频控计数器（分开计数 = 额度翻倍）。
    if hit_limit('upload:%s' % g.user['id'], UPLOAD_MAX_IN_WINDOW, UPLOAD_WINDOW_SECONDS):
        return rate_limited('bot_batch_order_rate_limited',
                            '账号 %s 在 %s 秒内提交超过 %s 次下单'
                            % (g.user['nickname'], UPLOAD_WINDOW_SECONDS, UPLOAD_MAX_IN_WINDOW),
                            '提交太频繁了，稍等一会儿再试')

    groups = data.get('groups')
    if not isinstance(groups, list) or not groups:
        groups = [{
            'files': data.get('files'),
            'price_item_id': data.get('price_item_id'),
            'copies': data.get('copies'),
            'duplex': data.get('duplex'),
            'remark': data.get('remark'),
        }]
    #    这里的口径是**组数**，不是文件数（P2-5）：一组 = 一张订单（同参数的文件
    #    合并成一张单），组内可以有好几份文件。常量名里的 FILES 是历史命名 ——
    #    它最初用来限「一批最多几份文件」，现在实际比较的是 len(groups)。
    #    所以文案对学生说「张订单」是对的：他只知道发了几份文件、拿到几张单，
    #    「组」是服务端的说法（见下面 validate_order_groups 失败时那句注释）。
    #    行为不变，只把注释和文案统一到同一个口径上。
    if len(groups) > BATCH_ORDER_MAX_FILES:
        return jsonify({'code': 400, 'msg': '一次最多提交 %d 张订单' % BATCH_ORDER_MAX_FILES}), 400

    prepared, error = validate_order_groups(g.user['id'], groups)
    if error is not None:
        #    机器人侧不带「第 N 组」那种前缀：这条消息最终会原样转给学生，
        #    而对他来说「组」是不存在的概念（他只知道发了几份文件）。
        return jsonify({'code': 400, 'msg': error[1]}), 400

    orders = []
    for index, group in enumerate(prepared):
        try:
            order_id, pickup_code, est_price = commit_prepared_group(
                group['entries'], group['options'], ORDER_SOURCE_BOT)
        except Exception:
            logger.exception('bot 批量下单失败：下单人=%s 第 %s/%s 组 文件=%s ip=%s',
                             g.user['nickname'], index + 1, len(prepared),
                             '、'.join(entry['name'] for entry in group['entries']),
                             client_ip())
            return jsonify({
                'code': 500,
                #    已经建成的几单照实回给机器人：它要照着这几张单回执给学生。
                # 说「整批失败」会让他把已经下过的文件再传一遍（下单是真实发生的），
                # 说「全部成功」更是撒谎。
                'msg': '第 %d 组没下成，前面 %d 单已经提交' % (index + 1, len(orders)),
                'orders': orders,
            }), 500
        #    单双面与份数**从落库的那一行读**，不拿组级 options ——
        #    与网页端 /api/order/prepared 完全同一条口径（见 estimate.py 那段
        #    「用户报的就是这个」）。机器人发来的建单请求里根本**没有组级**
        #    duplex/copies（printbot 只给逐份的），组级那两个值于是落到默认
        #    「1 份 / 单面」；拿它回执就是：纸按学生说的双面打、
        #    QQ 里回一句「单面」，学生照着回执去核对又会以为打错了。
        saved = _saved_duplex_and_copies(order_id)
        logger.info('新订单 #%s（QQ 批量·第 %s/%s 组）下单人=%s 文件=%s 单双面=%s 份数=%s '
                    '价目项=%s 单号=%s ip=%s',
                    order_id, index + 1, len(prepared), g.user['nickname'],
                    '、'.join(entry['name'] for entry in group['entries']),
                    saved['duplex'], saved['copies'],
                    _group_item_log(group['entries']),
                    pickup_code, client_ip())
        orders.append({
            'order_id': order_id,
            'pickup_code': pickup_code,
            'est_price': est_price,
            'files': [entry['name'] for entry in group['entries']],
            #    逐份档位不同时给 null（回执里退回显示文件名）——
            #    与网页端同一条口径，见 routes/estimate._group_item_label。
            'price_item_name': _group_item_label(group['entries']),
            **saved,
        })

    return jsonify({
        'code': 0,
        'msg': '下单成功' if len(orders) == 1 else '已提交 %d 张订单' % len(orders),
        'orders': orders,
        # 单组时额外给老形状的键：printbot 的旧版本只认它们（服务器先升级、
        # 机器人后升级是可能的，反过来也在跑），少一个键它就报「未知原因」。
        'order_id': orders[0]['order_id'],
        'pickup_code': orders[0]['pickup_code'],
        'est_price': orders[0]['est_price'],
    })


@bp.post('/api/bot/upload/discard')
def api_bot_upload_discard():
    """丢弃几份还没下单的预上传文件。

    机器人批量上传是「一份一份传上来、最后一次性建单」，中途任何一份失败
    （超了服务端的份数上限、网络断了）都必须能把已经传上来的收回去 ——
    不收的话，那几份会一直占着「每账号最多几份」的额度，用户看到的是
    「我什么都没下成，可它说我还有 5 份没下单」，而他在 QQ 里没有任何办法处理。
    """
    data = request.get_json(silent=True) or {}
    error = _identify(data.get('qq'))
    if error is not None:
        return error
    tokens = data.get('file_tokens')
    if not isinstance(tokens, list):
        tokens = [data.get('file_token')] if data.get('file_token') else []
    removed = discard_prepared(g.user['id'], tokens)
    logger.info('bot 丢弃预上传文件：账号=%s 请求 %s 份、实删 %s 份',
                g.user['nickname'], len(tokens), removed)
    return jsonify({'code': 0, 'msg': '已丢弃 %d 份未下单的文件' % removed, 'removed': removed})


@bp.get('/api/bot/prefs')
def api_bot_prefs():
    """读偏好（机器人「设置」命令用）。"""
    error = _identify(request.args.get('qq'))
    if error is not None:
        return error
    current = prefs.get_prefs(g.user['id'])
    return jsonify({'code': 0, 'msg': 'ok', 'prefs': current, 'lines': prefs.describe(current)})


@bp.put('/api/bot/prefs')
def api_bot_prefs_save():
    """改偏好（机器人命令走这里）。字段白名单在 prefs.EDITABLE，不认的直接忽略。"""
    data = request.get_json(silent=True)
    #    `"abc"` / `[1]` 是合法 JSON 但不是对象：`.get()` 会抛 AttributeError
    #    （未捕获的 500，本该 400）。入口统一挡一道。
    if data is not None and not isinstance(data, dict):
        return jsonify({'code': 400, 'msg': '请求格式不对'}), 400
    data = data or {}
    error = _identify(data.get('qq'))
    if error is not None:
        return error
    #    设置页改一次偏好就是一次 UPSERT。30 次 / 分钟对学生来说等于无限
    #    （「设置」「通知 开」「通知 关」来回点也不会到），但脚本能靠它把
    #    user_prefs 刷成高频写入、顺带把库锁住。阈值刻意宽松。
    #    ⚠️ `hit_limit` 返回 True 表示**超过**了，别写成 `if not`。
    if hit_limit('bot_prefs:%s' % g.user['id'], 30, 60):
        return rate_limited('bot_prefs_rate_limited',
                            '账号 %s 一分钟内提交超过 30 次偏好修改（QQ）'
                            % g.user['nickname'], '改得太频繁了，稍等一会儿再改')
    fields = data.get('prefs') or {}
    if not isinstance(fields, dict):
        return jsonify({'code': 400, 'msg': '偏好格式不对'}), 400
    #    免打扰三道校验收口在 prefs.validate_quiet_fields（网页入口同一份）——
    #    静默忽略会让用户以为设上了、夜里照样被吵，所以这里明确拒绝。
    error = prefs.validate_quiet_fields(fields)
    if error:
        return jsonify({'code': 400, 'msg': error}), 400
    saved = prefs.save_prefs(g.user['id'], fields)
    return jsonify({'code': 0, 'msg': 'ok', 'prefs': saved, 'lines': prefs.describe(saved)})


@bp.get('/api/bot/help')
def api_bot_help():
    """使用说明的结构化文本（机器人拼正文用）。内容与卡片同源，见 BOT_HELP_SECTIONS。"""
    return jsonify({'code': 0, 'msg': 'ok', 'sections': BOT_HELP_SECTIONS})


@bp.get('/api/bot/card')
def api_bot_card():
    """把「表格型」回复渲染成一张 PNG 卡（订单 / 工单 / 预设 / 我的）。

    为什么要它：那几类回复在手机 QQ 里是一大坨等宽文字，层级全糊；
    渲染成一张卡更像站内的面板。**一句话能说清的内容不要做成卡**
    （单号、下单成功这些仍然走文本）—— 在手机里点开一张图比读一行字慢。

    取数一律走 *_payload() 那几个共用函数，卡片与文本看到的是同一份数据。

    渲染不出来（服务器没有中文字体）时回 **501**，机器人会自己退回纯文本 ——
    宁可难看，也不能发一张全是方块的图。
    """
    kind = (request.args.get('kind') or '').strip()
    if kind not in ('orders', 'tickets', 'presets', 'me', 'help', 'price'):
        return jsonify({'code': 400, 'msg': '卡片类型不对'}), 400
    #    ⚠️ **帮助卡不查身份**。它讲的是「机器人怎么用」，与账号无关 ——
    #    服务端的 /api/bot/help 早就是「不需要 qq 参数、也不查库」的口径，
    #    偏偏这里曾经无条件先 _identify，于是**没注册的 QQ 发「帮助」拿到的是文字**，
    #    而注册过的那个号拿到的是同一张卡（用户实测报上来的「换个号就区别对待」）。
    #    这条差别还特别难查：服务端两个号都返回 200（注册的那个），
    #    机器人那边只看到一次 ApiError，日志里只有一行 warning。
    #    其余四种卡取的都是**本人的数据**，身份照旧是硬前提。
    #    **价目表卡与帮助卡一样不查身份**：它是贴在柜台上给人看的那张纸，
    #    与账号无关。其余四种卡取的都是本人数据，身份照旧是硬前提。
    if kind in ('help', 'price'):
        payload = ({'help': BOT_HELP_SECTIONS} if kind == 'help'
                   else {'items': _price_items_payload()})
        nickname, uid = '', None
        #    这个 qq 只用来在卡片页脚印一行「这张卡是谁要的」，**不做身份解析**。
        #    仍然过一遍数字校验：它会被画到图片上，一个几百字符的串能把页脚顶穿
        #    （不打这一道的话，卡片本身的版式就成了可被输入影响的东西）。
        raw_qq = (request.args.get('qq') or '').strip()
        qq_number = raw_qq if (raw_qq.isascii() and raw_qq.isdigit() and len(raw_qq) <= 12) else ''
    else:
        error = _identify(request.args.get('qq'))
        if error is not None:
            return error
        uid = g.user['id']
        nickname, qq_number = g.user['nickname'], g.user['qq']
    #    渲染是纯 CPU 活（一张 0.15-0.9 秒）：8 个线程被并发打满时整站接口都会排队。
    #    按账号限流 —— 正常用户点「订单」远到不了这个频率，误触/脚本会被挡住。
    #    上限取 40/分钟：正常用户查订单远到不了（一次 0.3 秒，40 次就是 12 秒 CPU），
    #    而误触连点与脚本会被挡住。定得太紧会误伤「反复点订单看有没有更新」的人。
    #    ⚠️ 判据是「**超过**了」才拦：`hit_limit` 返回 True 表示这一分钟里第 N 次之外
    #    （与 upload / register 那几处同一个写法）。写成 `if not ...` 会把**第一次**
    #    请求就拦掉（自检时被 test_bot_card 当场抓到）。
    #    限流的键：有身份就按账号（同一个人换个入口刷也是同一个额度），
    #    帮助卡没有身份，退到按 QQ 号 —— 拿 IP 当键的话，同一台机器上的两个人都算一个人；
    #    而走机器人那台的请求全是同一个源 IP，整校的帮助卡会挤进同一把计数器。
    #    qq 参数确实可以换着报，但能走到这里的只有持 BOT_TOKEN 的 printbot ——
    #    换键刷量等于拿自己的令牌刷自己，闸门（identify_bot_request）已经把陌生人挡在外面了。
    #    429 走 rate_limited()：撞线不留痕的话，这种刷量在 security.log 里就是隐形的。
    if hit_limit('bot_card:%s' % (uid if uid is not None else qq_number or 'anon'), 40, 60):
        return rate_limited('bot_card_rate_limited', 'qq=%s kind=%s' % (qq_number or 'anon', kind),
                            '刷得太快了，缓一下再看')
    with db_conn() as conn:
        if kind == 'orders':
            payload = _orders_payload(uid, conn)
        elif kind == 'tickets':
            payload = _tickets_payload(uid)
        elif kind == 'presets':
            payload = _presets_payload(conn)
        elif kind == 'price':
            payload = {'items': _price_items_payload(conn)}
        elif kind == 'help':
            payload = {'help': BOT_HELP_SECTIONS}
        else:
            payload = _me_payload(uid, nickname, conn)
    payload['nickname'] = nickname
    payload['qq'] = qq_number
    payload['stamp'] = time.strftime('%H:%M:%S')
    #    渲染层的任何异常都在这里收口：机器人那边对非 200 一律「这次没图、退回文本」，
    #    所以**不要**让它变成 500 的通用 traceback —— 那样日志里分不清是字体、
    #    是内存还是数据形状的问题，而用户那边只是「怎么又没图」。
    try:
        png = botcard.render(kind, payload)
    except Exception:
        logger.exception('QQ 卡片渲染失败：kind=%s 账号=%s', kind, uid)
        return jsonify({'code': 501, 'msg': '卡片生成失败，先用文字看吧'}), 501
    if png is None:
        return jsonify({'code': 501, 'msg': '服务器没有可用的中文字体，卡片暂不可用'}), 501
    resp = Response(png, mimetype='image/png')
    # 卡片是给人看的快照，别让任何一层缓存住（数据每分钟都在变）
    resp.headers['Cache-Control'] = 'no-store'
    return resp


@bp.get('/api/bot/events')
def api_bot_events():
    """机器人轮询的「该通知谁」清单：自 since 这条留痕以来、**现在仍停在
    「可取件」**的订单。

    游标是 order_logs.id（每个状态变化都会写一条留痕，自增、单调）——
    不用时间戳当游标：留痕 id 不会因为时钟回拨 / 同秒多单而漏行或重行。
    只回当前仍是「可取件」的：期间已经被取走的单（状态走到已取件）不推，
    学生自己刚取完，再推就是骚扰。没有变化时 events 是空数组、cursor
    照常前进 —— 机器人每轮把 cursor 存下来，重启后从那里接着看，
    天然不丢也不重。
    """
    try:
        since = int(request.args.get('since', '0'))
    except ValueError:
        return jsonify({'code': 400, 'msg': 'since 应为数字'}), 400
    since = max(0, since)

    #    events 是机器人每轮都要调的那一个（追问、推送都靠它），所以闸放得很松：
    #    60 次 / 分钟够机器人按秒级轮询。它挡的是「令牌被拿去高频轮询」这一种
    #    —— 而这个接口是全组唯一跨用户取数的，被高频拉走的正是别人的取件码。
    #    键用 IP 而不是账号：本接口**没有身份**（不带 qq，按令牌放行），
    #    而机器人跑在另一台机器上，IP 就是它能被区分出来的那个粒度。
    #    ⚠️ `hit_limit` 返回 True 表示**超过**了，别写成 `if not`。
    if hit_limit('bot_events:%s' % client_ip(), 60, 60):
        return rate_limited('bot_events_rate_limited',
                            '同一来源一分钟内请求超过 60 次事件推送',
                            '轮询太频繁了，稍等一会儿再试')

    with db_conn() as conn:
        cursor_row = conn.execute('SELECT COALESCE(MAX(id), 0) AS m FROM order_logs').fetchone()
        max_cursor = cursor_row['m']
        #    ⚠️ **必须带时间窗与条数上限**。这个接口是按「令牌」放行的、不带 qq 参数，
        #    一次调用会把**所有**用户的单号与 QQ 一起吐出来 —— 它是全组唯一跨用户取数
        #    的接口（推送本来就是一对多，没法按人收口）。`since=0` 再叠上没有时间窗，
        #    等于「一条命令拉走全站取件码」：令牌一旦泄露就能长期轮询做实时监控，
        #    而取件码就是取件的唯一凭证（安全审计抓到的最高危一条）。
        #    窗口取与邮件提醒同一个常数（24 小时）：更早的单本来也不该再推。
        rows = conn.execute('''
            SELECT l.order_id, o.user_id, o.pickup_code, o.price, o.copies,
                   o.filename, o.preset_content, u.qq, MIN(l.id) AS first_log_id
            FROM order_logs l
            JOIN orders o ON o.id = l.order_id
            JOIN users u ON u.id = o.user_id
            WHERE l.id > ? AND o.status = ? AND u.qq <> ''
              AND l.create_time >= datetime('now', ?)
            GROUP BY l.order_id
            ORDER BY MIN(l.id)
            LIMIT ?
        ''', (since, ST_READY, '-%d hours' % PICKUP_NOTIFY_MAX_AGE_HOURS,
              BOT_EVENTS_LIMIT)).fetchall()
        # 顺手把每个下单人的偏好取出来（同一连接，别为每一行再开一次库）
        prefs_by_user = {uid: prefs.get_prefs(uid, conn)
                         for uid in {r['user_id'] for r in rows}}

    # ⚠️ 游标只在**这一页没被截断**时才推到 MAX(id)（P1-1）。
    #    待推的留痕超过 BOT_EVENTS_LIMIT 条时，被 LIMIT 截掉的那些 id 全都小于 MAX，
    #    下一轮 `l.id > since` 不成立 —— 它们**永远不会再出现在结果里**，
    #    学生就这样永久收不到自己的取件单号（不报错、日志里也没有任何异常）。
    #    截断时把游标推到最后一条（本页最小留痕 id）之前：下一轮从它之后接着取，
    #    剩下的排后面继续发。重复的那一两条例由机器人侧的 notified 集合去重。
    if len(rows) < BOT_EVENTS_LIMIT:
        cursor = max_cursor
    else:
        cursor = rows[-1]['first_log_id'] if rows else max_cursor

    events = []
    blocked_from = None
    for row in rows:
        # **推送开关与免打扰在服务端生效**（不是在机器人那边少说一句）：
        # 关掉 QQ 推送的人、正在免打扰时段的人，这里就不给出事件 ——
        # 藏按钮挡不住这条链路，而用户以为自己关掉了。
        if not prefs.should_notify(prefs_by_user.get(row['user_id']) or prefs.DEFAULTS, 'qq'):
            # ⚠️ 被挡下的这一条必须**把游标按住**：游标是 order_logs.id，
            # 机器人每轮把服务端给的 cursor 存下来、下轮从那里接着看 —— 要是这里
            # 照旧回 `MAX(id)`，机器人就会「越过」这条被挡下的事件，**永远不会再收到它**，
            # 而设置页和 prefs.describe 都写着「这段时间的提醒会攒着、过后再发」。
            # 现在游标退到「第一条被挡下的留痕」之前，等出免打扰/重新打开推送，
            # 下一轮自然把它带上（重复项由机器人那边的 notified 集合去重）。
            if blocked_from is None or row['first_log_id'] < blocked_from:
                blocked_from = row['first_log_id']
            continue
        title = (row['preset_content'] or row['filename'] or '').replace('\n', ' ')
        events.append({
            'order_id': row['order_id'],
            'qq': row['qq'],
            'pickup_code': row['pickup_code'],
            'title': title[:60],
        })
    if blocked_from is not None:
        # 两个「往后退」的理由可能同时出现（被截断 + 有事件被偏好挡下），
        # 取**较小**的那个：游标只许往后退，往前进一格就会永久丢掉一条事件。
        cursor = min(cursor, blocked_from - 1)
    return jsonify({'code': 0, 'msg': 'ok', 'events': events, 'cursor': cursor})
