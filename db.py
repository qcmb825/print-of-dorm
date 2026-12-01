"""db.py —— SQLite 连接、建表与迁移、内置管理账号初始化。"""

import os
import shutil
import sqlite3
import sys
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

from config import (DATABASE_PATH, ORDER_LOG_DETAIL_MAX, ORDER_SOURCE_BOT, PICKUP_ADDRESS,
                    ROLE_SUPER, ST_DONE,
                    ST_READY, ST_UNPRICED, STATUS_CLOSED, logger)
from security import audit_action, make_password_records
from utils import generate_pickup_code


def ensure_database_directory():
    """确保 SQLite 数据库所在目录存在，免得目录缺失导致建库失败。"""
    db_dir = Path(DATABASE_PATH).resolve().parent
    db_dir.mkdir(parents=True, exist_ok=True)



def get_db():
    """开一个支持按行名访问的 SQLite 连接，调用方记得 close()。"""
    ensure_database_directory()
    conn = sqlite3.connect(DATABASE_PATH, timeout=10)
    conn.row_factory = sqlite3.Row
    return conn



@contextmanager
def db_conn():
    """开一个连接，退出时**只做 close()** —— 不 commit，也不 rollback。

    它存在的唯一理由是收掉「conn = get_db() / try / finally conn.close()」
    这层关闭样板。事务边界仍然归调用方：调用方原来在哪 commit、在哪 rollback
    一个字都不用动，从 try/finally 换成 with 就是纯粹的等价替换。

    ⚠️ 为什么不能图省事写成 `with get_db() as conn:` ——
    sqlite3.Connection 自己也实现了上下文管理协议，但它的语义是**事务**：
    `with conn:` 退出时成功就 commit、抛异常就 rollback，而且**不关连接**。
    写成那样等于同时做错两件事：把「谁负责提交」悄悄从调用方挪到了这里
    （调用方自己那句 commit 还在，于是提交时机变了），连接则被漏着没人关。
    这个坑之所以危险，是因为那行代码看起来几乎一样 ——
    读代码的人会以为自己在「用 with 管理资源」，实际拿到的是完全另一种东西。

    所以这里必须自己用 contextlib.contextmanager 写，函数体就是
    try: yield conn / finally: conn.close()，够用，也仅此而已。
    """
    conn = get_db()
    try:
        yield conn
    finally:
        conn.close()



def log_order_event(conn, order_id, actor_id, actor_role, action, detail='', to_status=None):
    """往 order_logs 里写一条订单操作留痕。

    这个函数**不 commit**，也不自己开连接 —— 事务归调用方管。
    原因：留痕必须和它记录的那个动作同生共死。改状态和写留痕分成两个事务的话，
    中间那一下崩溃就会留下「状态变了、但没人知道是谁改的」，
    而订单详情页里的操作记录正是拿来回答这个问题的，缺一条它就不成立了。

    操作人按 id + 当时的角色一起存：角色会变（普通管理员后来升成默认管理员），
    事后拿 users.role 去反推，历史记录就会跟着一起变，
    变成「三月份的记录显示他是默认管理员」这种谁都解释不清的事。
    这里存的是**动作发生当时**的身份。

    detail 只是给人看的一句话，不含密码、明文和服务器绝对路径
    （沿项目惯例：这类内容一律不进日志，也不进留痕）。

    to_status 是「这一条把订单改成了哪个状态」（改状态、柜台取件时才有值）：
    历史记录页要按结果状态筛选，而 detail 是展示文案 —— 拿它做匹配等于
    把中文句子当接口用，文案改一个字筛选就静默失效。没有状态含义的动作留 None。
    """
    conn.execute('''
        INSERT INTO order_logs (order_id, actor_id, actor_role, action, detail, to_status)
        VALUES (?, ?, ?, ?, ?, ?)
    ''', (order_id, actor_id, actor_role, action, (detail or '')[:ORDER_LOG_DETAIL_MAX],
          to_status))



# 插入订单时用到的列，顺序固定。
# 写成元组是为了让两条下单路径（传文件 / 用预设，后者没有文件）共用同一条 INSERT：
# 各写一条的话，哪天加了新列只更新了其中一条，就会出现「用预设下的单没记份数、
# 传文件下的单记了」这种一半生效的情形 —— 而页面上两单看起来一样。
_ORDER_INSERT_COLUMNS = (
    'user_id', 'filename', 'file_path', 'color_type', 'duplex', 'remark',
    'status', 'preset_id', 'preset_content', 'copies',
    'paper_type_id', 'paper_name', 'paper_remark',
    'source', 'est_price', 'est_pages',
    'price_item_id', 'price_item_name',
)



def insert_order_row(conn, values):
    """插一行订单，单号交给这里生成，返回 (order_id, pickup_code)。

    **不 commit** —— 订单和它那条「提交订单」留痕必须落在同一个事务里
    （理由同 log_order_event），事务边界归调用方管。

    values 是「列名 -> 值」的字典，缺的列按 NULL 处理。

    「摇单号 → 撞了就重摇」这段刻意只写一份：直传下单、分片合并、预设下单
    三条路都走这里。复制成三份的话，哪天改了重试次数或者码长，
    改漏的那条路会变成偶发报错（「单号连续 5 次都重复」），
    而另外两条一切正常 —— 这种一半好的毛病最难查。
    """
    placeholders = ', '.join(['?'] * (len(_ORDER_INSERT_COLUMNS) + 1))
    sql = 'INSERT INTO orders (%s, pickup_code) VALUES (%s)' % (
        ', '.join(_ORDER_INSERT_COLUMNS), placeholders)
    for attempt in range(5):
        pickup_code = generate_pickup_code(conn)
        try:
            cursor = conn.execute(
                sql, tuple(values.get(column) for column in _ORDER_INSERT_COLUMNS) + (pickup_code,))
            return cursor.lastrowid, pickup_code
        except sqlite3.IntegrityError:
            conn.rollback()
            logger.warning('单号「%s」已被占用（第 %s 次），重摇一个', pickup_code, attempt + 1)
    # 连摇 5 次都撞上已经不是概率问题了，宁可报错也不能写进一个重码的单
    raise RuntimeError('单号连续 5 次都与其他订单重复')


def files_for_orders(conn, order_ids):
    """一次取回多张订单的文件清单，返回 {order_id: [行, ...]}。

    列表接口必须走这个「一次查一批」，不能每行订单各查一次 ——
    订单台一页 20 条就是 20 次查询（N+1），而这个接口本来就是
    每次开台都要跑的热路径。详情页只有一单，用同样这个函数也不吃亏。
    """
    grouped = {}
    ids = [int(value) for value in order_ids if value is not None]
    if not ids:
        return grouped
    # 分批拼 IN：SQLite 的变量个数上限（老版本 999）是按**参数个数**算的，
    # 一页 100 条订单也不会碰到它，但列表接口的 size 是可以调的，
    # 与其在某天有人传 size=2000 时炸掉，不如这里就切成 400 一批。
    for start in range(0, len(ids), 400):
        chunk = ids[start:start + 400]
        placeholders = ','.join('?' * len(chunk))
        # v26 起多带每份文件自己的参数三列（color_type / duplex / copies）：
        # 打印机下发按行拆任务时要读它们；订单台的「下发确认」弹窗也直接用同一份。
        # paper_name 同理（改参数接口支持逐份改纸）—— 下发把纸也按行读，不然就成了
        # 「钱按逐份的纸算、打印机按第一份的纸打」。
        # 别的消费者不读这几列，多出来不碍事 —— 各查各的 SELECT 才是要出事的写法。
        rows = conn.execute(
            'SELECT id, order_id, filename, file_path, size, pages, sort_order, '
            'color_type, duplex, copies, paper_name '
            'FROM order_files WHERE order_id IN (%s) ORDER BY order_id, sort_order, id'
            % placeholders, chunk).fetchall()
        for row in rows:
            grouped.setdefault(row['order_id'], []).append(row)
    return grouped



def find_preset(conn, preset_id):
    """按 id 取一条预设打印服务，没有就返回 None。

    只负责「有没有这一条」，「能不能用」（is_active）留给调用方判断 ——
    管理端要能停用之后再改回来，那它必须读得到停用记录；
    而学生下单时读到停用的就该被拒。同一个查询、两种结论，
    把结论写进这个函数里就必然有一边是错的。
    """
    return conn.execute('SELECT * FROM print_presets WHERE id = ?', (preset_id,)).fetchone()


def find_printer(conn, printer_id):
    """按 id 取一台打印机（含停用的）——「能不能用」留给调用方判断，理由同 find_preset。"""
    return conn.execute('SELECT * FROM printers WHERE id = ?', (printer_id,)).fetchone()


def find_active_printers(conn):
    """启用中的打印机，按创建序排（管理页与下发选择器共用同一份顺序）。"""
    return conn.execute(
        'SELECT * FROM printers WHERE is_active = 1 ORDER BY id'
    ).fetchall()



def find_paper_type(conn, paper_type_id):
    """按 id 取一种纸张类型，没有就返回 None。is_active 的判定同上，留给调用方。"""
    return conn.execute('SELECT * FROM paper_types WHERE id = ?', (paper_type_id,)).fetchone()



# 站点取件信息（site_assets 的两列，v23 起）。读这一处的是三个地方
# （学生订单载荷、取件邮件、管理端表单），所以取值只有这一个函数 ——
# 谁自己拼 SQL，谁就成了第二处真相。
PICKUP_FIELD_MAX = 120


def get_pickup_info(conn=None, apply_fallback=True):
    """读站点取件信息，返回 {'pickup_place':…, 'pickup_hours':…}（值可能为 None）。

    `apply_fallback=True` 时地点为空回退 `config.PICKUP_ADDRESS` —— 老部署只配了
    那个环境变量，升级后卡片与邮件不该因为「库里那列还没填」就空掉。
    管理端表单用 `apply_fallback=False`：它要显示**实际存了什么**，
    把兜底值当已存值回填进输入框，管理员保存后 env 就悄悄变成了库里的数据。

    表读不到（迁移中途挂了）时按「没有」处理，绝不抛：取件信息是锦上添花，
    订单列表不能因为它打不开。
    """
    sql = 'SELECT pickup_place, pickup_hours FROM site_assets WHERE id = 1'
    try:
        if conn is None:
            with db_conn() as own:
                row = own.execute(sql).fetchone()
        else:
            row = conn.execute(sql).fetchone()
    except Exception:
        logger.exception('读取站点取件信息失败，本次按「没有」处理')
        row = None
    place = ((row['pickup_place'] if row is not None else None) or '').strip() or None
    hours = ((row['pickup_hours'] if row is not None else None) or '').strip() or None
    if apply_fallback and place is None:
        place = (PICKUP_ADDRESS or '').strip() or None
    return {'pickup_place': place, 'pickup_hours': hours}



# 数据库结构版本，用来判断是否要做一次性迁移
# v2 -> v3：新增了联系方式列、工单表和公告表，全是加东西，老数据一概保留
# v3 -> v4：users 表那三个列级 UNIQUE 换成「部分唯一索引」，
#          注销的账号不再占用昵称 / 姓名 / 学号（见 _migrate_release_unique_names）
# v4 -> v5：姓名不再要求唯一（接入全校名单后重名是常态），
#          改为普通索引，见 _migrate_relax_real_name_unique
# v5 -> v6：新增身份审核申请表 audit_requests（学号不在名单上时的人工通道）。
#          只加新表、不动老表，所以没有迁移函数 —— CREATE TABLE IF NOT EXISTS 本身幂等。
# v6 -> v7：orders 表新增计费三列（price / priced_by / price_time），
#          同样是纯加列，没有重建表，也就不需要整库备份。
# v7 -> v8：新增订单操作留痕表 order_logs。又是只加新表、不动老表，
#          所以同样没有迁移函数（老库启动时那条 CREATE TABLE IF NOT EXISTS 直接补上）。
#          历史订单在这个新表里是空的 —— 那些步骤本来就没被记下来，
#          不要为了「看起来完整」去用 orders 的列倒推补几条，
#          倒推出来的时间和操作人只会比空白更容易看错。
# v8 -> v9：新增预设打印服务表 print_presets、纸张类型表 paper_types，
#          再给 orders 加六列（preset_id / preset_content / copies /
#          paper_type_id / paper_name / paper_remark）。新表靠
#          CREATE TABLE IF NOT EXISTS 补，新列照抄下面 contact_type 那段
#          幂等的 PRAGMA TABLE_INFO + ALTER TABLE，没有重建表。
#          老订单这六列全是 NULL，含义是「下单时还没有这些选项」——
#          不要给它们补一个默认份数或默认纸张：那时候打的就是一份，
#          但记录里没有这件事，编一个「1 份」出来只会让人分不清
#          哪一单是学生真的选了一份、哪一单是我们替他猜的。
# v9 -> v10：orders 新增 claim_alert_time（「未接单邮件提醒」的发信凭证列）。
#          又是一个纯加列，不需要重建表。
#          它的语义是 **NULL = 这笔单还没提醒过**，据此刻意不对老订单做任何回填：
#          回填一个时间戳，等于把「没提醒过」说成「提醒过了」，
#          这些单以后就再也不会被提醒了 —— 而且从数据上看不出发生过什么。
#          留空则会走正常流程，但受 CLAIM_ALERT_MAX_AGE_HOURS 限制，
#          老单本来也不会被翻出来补发。
# v10 -> v11：users 新增 pay_qr_file（该管理员收款码的**文件名**），
#            orders 新增 ready_notify_time（「可取件邮件提醒」的发信凭证列）。
#            两个都是纯加列，没有重建表。
#            pay_qr_file 存文件名而不是绝对路径：目录由 config.PAY_QR_FOLDER 决定，
#            哪天要换盘或改目录名，改一行配置就行；存绝对路径的话，
#            改配置那一刻全站的收款码会集体失联，而且是静默失联 ——
#            邮件里那块图变成空白，页面上也没有任何提示。
#            NULL 的含义是「这个人还没传过自己的码」，此时邮件走兜底图。
#            据此刻意不给现有管理员补一个默认文件名：那等于宣称他传过，
#            而 PAY_QR_FOLDER 下并没有那个文件，只会把「没配置」伪装成「配置坏了」。
#            ready_notify_time 的语义和 claim_alert_time 完全一样：
#            **NULL = 这笔单还没发过可取件提醒**，同样刻意不回填老订单。
# v11 -> v12：orders 新增 preset_group_id（管理员把它归到哪条打印服务分组）。
#            纯加列，不重建表，也不回填。
#            为什么不直接写 preset_id 而要单开一列：preset_id 的含义是
#            「下单时选了这条预设」（这类单没有文件，preset_content 就是它的全部内容）；
#            而这里要表达的是「这一单的文件其实属于某条服务」—— 学生没选预设、
#            自己传了同一份表格，管理员看了实物把它归进去。
#            两者混用会出一个说不清的状态：一列既表示「用了预设」又表示「被归类」，
#            同一个值有时候有文件、有时候没有。分开存之后，
#            **读的时候用 COALESCE(preset_group_id, preset_id) 当分组键**，
#            下单选的预设天然就是它自己的分组，一行迁移都不需要。
#            不回填老订单同样是有意的：分组这件事得有人看过文件才能定，
#            按文件名猜一遍只会把错的归类固化进库里，而且看不出来。
# v12 -> v13：users 新增 session_epoch（会话吊销用）。
#            会话里存一份登录时的 epoch，改密码/登出时 +1，对不上就让旧 Cookie 失效。
#            全新库写进 DDL，老库走 PRAGMA + ALTER 幂等补列。
# v13 -> v14：users 新增 qq（**必填的 QQ 号**，取件邮件提醒的唯一收件来源）。
#            为什么单开一列、还要改必填 ——
#            原来「联系方式」是 (contact_type, contact) 一对，可填微信 / QQ / 邮箱。
#            微信推不出邮箱（mail/recipients.py 的 NO_MAILBOX_WECHAT），
#            于是填了微信的学生收不到取件提醒，而且从数据上看不出他收不到。
#            QQ 号能确定性拼出 <QQ号>@qq.com，所以取件提醒这条链路必须挂在 QQ 上。
#            现在语义是：qq 必填（收提醒用），contact_type/contact 收窄成
#            「其他联系方式（选填）」——选填的东西不能当通知渠道，这一点由必填来保证。
#            ⚠️ 这里**不回填任何人的 qq**，只有一个例外：老库里 contact_type='qq' 的行
#            把 contact 的值搬进 qq。那不是「编一个 QQ 出来」，而是把本来就存在的
#            QQ 号从旧字段挪到新字段 —— 不搬的话，所有老用户的提醒会当场静默断掉，
#            他们只会发现「以前收得到，现在收不到了」，而日志里什么都没有。
#            老库里填微信/邮箱的行 qq 留空，登录后会弹一次可关闭的补填提示（见前端）。
# v14 -> v15：QQ 号成为机器人的身份凭证，给 users.qq 加部分唯一索引。
#            产品决策（2026-09-20）：用户在 QQ 私聊里发消息，OneBot 给出的
#            发送者 QQ 号就是身份证明 —— 不需要验证码绑定，bot 直接按
#            users.qq（注册必填项）找到账号。既然一个 QQ 号对应至多一个账号
#            成了硬前提，就在数据库这一层守住它：同一 QQ 在两个还在用的
#            账号上出现，从索引这一层就不可能。注册接口的判重也同步加上 qq
#            （见 routes/account.py），索引管存量并发，接口管提前给出人话。
#            排除条件里带 qq <> ''：v13 之前的存量账号 qq 是空串/NULL，
#            「大家都是空」不该算冲突；NULL 天然不参与唯一判重，空串要显式排除。
# v15 -> v16：order_logs 新增 to_status（这条留痕把订单改成了哪个状态）。
#            为什么加一列而不是查的时候去 detail 里抠字：历史记录页要按
#            「被改成待取件/已取件」这类结果状态筛选，拿中文句子做 LIKE 匹配
#            等于把展示文案当接口用 —— 哪天改一个字（比如状态文案微调），
#            筛选就静默失效了。新记录一律写列；**老记录不倒推**（沿项目惯例：
#            没有事实就不编），查询时用 `to_status = ? OR detail LIKE '%→「?」%'`
#            把两种都认下来。纯加列，不重建表。
# v16 -> v17：「可取件」这个状态值改过一次字（见 _migrate_ready_status_wording）。
# v17 -> v18：新增用户偏好表 user_prefs（通知开关 / 免打扰 / 默认打印参数 /
#            显示偏好），一对一挂在 users 上。只加新表，没有迁移函数。
# v20 -> v21：两件事，都是加列加表：
#            ① user_prefs 加 bot_hint_clicks —— QQ 机器人引导悬浮窗被点掉几次。
#               点满 BOT_HINT_MAX_CLICKS 次就永久不再出现（用户能去设置页重新打开）。
#               为什么记在库里而不是浏览器本地：这是「每个登录用户」的状态，
#               换台设备也该带着走，而且服务端据此决定要不要下发引导。
#            ② 新表 site_assets（全站一张的资产，目前只有 QQ 机器人二维码一张图）。
#               存**文件名**、目录由 config.ASSET_FOLDER 决定，与收款码同一个道理。
#            只加新表 + 纯加列，没有重建表，所以没有迁移函数。
# v19 -> v20：「计价规则」重做成**价目表**（price_items）：一条 = 纸张 + 类型 +
#            单面价 + 双面价 + 备注，学生下单时直接选一条。
#            原先的「四档单价（黑白/彩色 × 单面/双面）+ 纸张加价」是"基价 + 加价"
#            的形状，而真实价目表里同一种纸配不同工艺是各自定价的（双面价甚至不是
#            单面价的固定比例，还有整档「不支持双面」）—— 用加价去逼近只会得到一个
#            谁也说不清的近似值。老库的四档单价**换算成两条价目项**（不是编造，
#            是同一份信息摊平），price_rules 同时重建为「只留全局系数 + 说明文字」，
#            单价列删掉 —— 留着它们就是下一个读代码的人以为单价还从那儿来。
#            另给 orders 加 price_item_id / price_item_name（选的是哪一行 + 文本快照）。
# v18 -> v19：三件事，全是加列加表：
#            ① orders 新增 source（这一单从哪条路下的：web / bot）。
#               原先机器人下单会在学生备注里塞一句「通过 QQ 机器人下单」——
#               那是**我们编的一条备注**，而备注是学生自己的话。后果有两层：
#               订单台上看不出哪一栏是学生写的、哪一栏是系统写的；学生自己
#               翻订单时也会看到一句他从来没打过的话（用户实测报上来的）。
#               现在来源是订单自己的属性，备注只放学生的原话，空就是空。
#            ② orders 新增 est_price / est_pages（下单时按文件页数算出来的
#               **预估**价与它依据的页数）。只是给学生看的参考值，
#               最终价永远由管理员接单后自己确认；所以它和 price 是两列，
#               谁也不许拿 est_price 去填 price。
#            ③ paper_types 新增 price_delta（这种纸每页比标准价贵/便宜多少），
#               外加新表 price_rules（计价公式的各项系数，管理员可改）。
#            同一批里还顺手订正了历史数据：备注正好等于那句占位文案的老订单，
#            把备注清空、来源标成 bot —— 那不是学生写的话，留着就是留一条假记录。
# v21 -> v22：print_presets 从「一段文本」扩成「一条服务」，加四列：
#            doc_file / doc_name（这条服务附带的标准文档，学生只能在线看）、
#            price_item_id（绑一条价目项：用什么纸、什么工艺）、
#            preset_price（这条服务的定价，元/份）。
#            纯加列，不重建表，**不回填**老预设 —— 老预设就是只有一句描述，
#            给它猜一个价或猜一档纸，等于把我们的猜测写成管理员的意思，
#            而订单和计费都会照着这个猜测走。
#            文档那一列存的是**文件名**（住 config.PRESET_DOC_FOLDER），
#            与收款码、二维码同一个道理：存绝对路径的话，改配置那一刻全站的
#            预览会集体失联，而且是静默失联。
# v22 -> v23：新增 order_files 表 —— **一单可以带多份文件**（批量打印）。
#            原先 orders 只有 filename / file_path 一对列，一份文件一张单；
#            批量上传之后（QQ 一次发几份、网页一次选几份），同一档参数的文件
#            要合进同一张单：学生只拿一个单号、管理员只接一次、只计一次费。
#            为什么另开一张表而不是往 orders 上再加 file_path_2/3/4：
#            文件份数是开放的（今天 5 份、明天 8 份），加列就得改表结构；
#            而且「这一单有哪些文件」天然是一对多，摊平成多列之后
#            每多一份就要多写一段 COALESCE，漏一段就是静默少显示一份文件。
#            orders.filename / file_path **保留**，含义收窄成「第一份文件」：
#            搜索、邮件、数据卡、老下载链接都还在读它们，一夜之间全改掉
#            只会让某几处悄悄变成空白。真正的清单以 order_files 为准。
#            同一批里回填老订单：每一单照原样插一条 order_files 记录 ——
#            这不是编数据（文件就在那儿、路径也是原路径），
#            不填的话「读 order_files 为准」的那些地方会把老单一律显示成没有文件。
# v23 同批（另一条线）：site_assets 加两列 pickup_place / pickup_hours（取件地点与时间）。
#            原先取件地点只活在 .env 的 PICKUP_ADDRESS 里，改一次要重启服务，
#            而学生端的订单卡片根本读不到它 —— 取件信息全靠公告记忆。
#            现在它是站点级数据，住进那张「全站一行」的表，管理员在公告管理页
#            就能改；env 退居兜底（库里为空时回退），取件邮件与订单载荷读同一处，
#            不留第二处真相。纯加列，不回填 —— 空就是空，回退逻辑替它说话。
# v23 -> v24：order_files 加七列（每份文件自己的参数）+ 新表 password_resets。
# v24 -> v25：orders 加一列 ready_at（进入「可取件」的时刻）。
#            取件超期归档（archiver.py）按它算天数：可取件摆满 ARCHIVE_AFTER_DAYS 天
#            还没人来取，就自动转到「未取件」（红色）。
#            为什么不拿 update_time：那列会被任何一次改状态、改金额刷掉，
#            而「摆了几天」只该从那一次进入可取件算起。
#            老单回填：优先取 order_logs 里最近一次「→可取件」的留痕时刻，
#            没有留痕的退回 update_time / create_time —— 留空的话那些单
#            会永远挂在可取件里，永远不会被归档。
# v25 -> v26：orders 加三列打印机下发凭证（print_job_id / print_sent_time / print_error）。
#            纯加列，不回填 —— 「没下发过」就是空，前端拿空说「还没下发」。
# v26 -> v27：打印机从 .env 单台升级为数据库实体（用户确认有两台、每单手选、网页端配置）。
#            新表 printers（管理员在「打印选项」页增删改启停）与 print_jobs（逐台逐次
#            下发明细 —— 两台并行后 orders 那三列只装得下「最近一次」，逐台历史归表）。
#            orders 的三列凭证保留：print_sent_time = 最近一次成功（防重复判据不变）、
#            print_error = 最近一次失败原因、print_job_id = 最近任务号。
# v27 -> v28：抽奖（促活新功能）。新表 lotteries（一期活动：奖品、份数、开奖/归档时刻、
#            状态）与 lottery_entries（参与记录 + 中奖标记 + 中奖邮件通知凭证）。
#            纯加表，老数据一概不动。结余「同奖品才累计」的口径见 routes/lottery.py。
# v28 -> v29：lotteries 加 audience（参与资格口径：pickup=近 30 天取件成功 / all=登录即可）。
#            纯加列、默认 'pickup'：老活动建的时候只有这一种口径，迁移不许替它们放宽。
# v29 -> v30：一期可以放多个奖品、也可以同时开多期。奖品从 lotteries 拆到新表
#            lottery_prizes（一期多行，各自份数/结余/配图/中奖名额）；去掉
#            idx_lotteries_live —— 「同一时间只有一期在架」不再是业务规矩，
#            学生端变成「列出所有在架的活动」。老数据迁成一个奖品行，份数原样搬过来，
#            所以这一版之后 lotteries 上那三列（prize_name / prize_quantity /
#            carry_in / prize_image_file）只是**首奖品的快照**，读写一律走 prize 表。
SCHEMA_VERSION = '30'



def backup_database_file():
    """改表结构之前，先把整库文件原样复制一份。

    重建表和「加一列」不是一回事：加列随时能撤，重建表里的 DROP TABLE 一执行，
    老表就没了。SQLite 也没有能让我们事后手动回滚的归档日志，
    所以老老实实复制一份文件 —— 真出事就把 .bak 换回去，等于什么都没发生。
    返回备份文件路径，没有可备份的文件（全新库）时返回 None。
    """
    src = Path(DATABASE_PATH)
    if not src.exists():
        return None
    stamp = datetime.now().strftime('%Y%m%d-%H%M%S')
    dst = src.with_name(src.name + '.bak-' + stamp)
    shutil.copy2(src, dst)
    return str(dst)



def _schema_work_pending(cursor, current_version):
    """这一轮启动**真的要改表结构吗**？只用来决定「要不要先备份整库」。

    为什么要问这一句（P1-4）：`backup_database_file()` 原先在 init_database 里
    无条件执行，于是每启动一次就多一个整库副本 —— 实测 data/ 下已经堆了 32 个
    `.bak-*`，而库只会越来越大。盘被备份吃满的那天，最先失败的是**写库**
    （新建订单报错），看起来像「订单存不进去」，而根因是启动脚本默默复制了 32 份库里。

    判据全部是只读查询（sqlite_master + PRAGMA），用的是下面几段迁移本来就要判的条件：
    缺哪一列、哪张表还是老结构、哪个迁移还没跑。**宁可按「有活干」判**（多备份一次
    只是多一个文件），也不能漏判 —— 漏了就是重建表那一步没有退路。

    返回待做事项的短名字列表；空列表 = 结构已经是最新的，这轮不必备份。

    （下面用到的 _table_exists / _table_columns / _migration_version 定义在本函数之后，
    调用点在 init_database，那时它们已经全部就绪 —— 模块级函数在调用时才解析。）
    """
    pending = []

    # 补列类：老库才需要，全新库在 CREATE TABLE 里就带着了。
    if _table_exists(cursor, 'users'):
        users_columns = _table_columns(cursor, 'users')
        for column in ('contact_type', 'contact', 'pay_qr_file', 'session_epoch', 'qq'):
            if column not in users_columns:
                pending.append('users.' + column)
    if _table_exists(cursor, 'orders'):
        order_columns = _table_columns(cursor, 'orders')
        for column in ('price', 'priced_by', 'price_time', 'preset_id', 'preset_content',
                       'copies', 'paper_type_id', 'paper_name', 'paper_remark',
                       'claim_alert_time', 'ready_notify_time', 'preset_group_id',
                       'source', 'est_price', 'est_pages', 'price_item_id',
                       'price_item_name', 'ready_at',
                       'print_job_id', 'print_sent_time', 'print_error'):
            if column not in order_columns:
                pending.append('orders.' + column)
    if _table_exists(cursor, 'order_logs') and 'to_status' not in _table_columns(cursor, 'order_logs'):
        pending.append('order_logs.to_status')
    if _table_exists(cursor, 'print_presets'):
        preset_columns = _table_columns(cursor, 'print_presets')
        for column in ('doc_file', 'doc_name', 'price_item_id', 'preset_price'):
            if column not in preset_columns:
                pending.append('print_presets.' + column)
    if _table_exists(cursor, 'paper_types') and 'price_delta' not in _table_columns(cursor, 'paper_types'):
        pending.append('paper_types.price_delta')
    if _table_exists(cursor, 'user_prefs'):
        pref_columns = _table_columns(cursor, 'user_prefs')
        for column in ('default_price_item_id', 'bot_hint_clicks'):
            if column not in pref_columns:
                pending.append('user_prefs.' + column)

    # v23 同批（另一条线）：站点取件信息两列。这两列是远端那版加的，
    # 和本地 v24 的 order_files 七列是两个方向的结构变更 —— 判据要一起收进来，
    # 否则「只缺这两列」的老库会被判成「结构已最新」，于是不备份就直接 ALTER。
    if _table_exists(cursor, 'site_assets'):
        asset_columns = _table_columns(cursor, 'site_assets')
        for column in ('pickup_place', 'pickup_hours'):
            if column not in asset_columns:
                pending.append('site_assets.' + column)

    # v27：打印机实体两新表（缺了就是「老库没升到 27」，必须先备份再建）。
    if not _table_exists(cursor, 'printers'):
        pending.append('printers(新表)')
    if not _table_exists(cursor, 'print_jobs'):
        pending.append('print_jobs(新表)')

    # v28：抽奖两新表（同上：缺了就是「老库没升到 28」，先备份再建）。
    if not _table_exists(cursor, 'lotteries'):
        pending.append('lotteries(新表)')
    if not _table_exists(cursor, 'lottery_entries'):
        pending.append('lottery_entries(新表)')
    # v29：lotteries.audience（缺了就是老库还没升到 29）。
    if _table_exists(cursor, 'lotteries') and 'audience' not in _table_columns(cursor, 'lotteries'):
        pending.append('lotteries.audience')

    # v30：奖品拆表 + 中奖标记挪到「哪一档奖品」上。这两项都不是纯加列：
    #   ① lottery_prizes 是新表，老数据要**搬**进去（一期一个奖品行）；
    #   ② lottery_entries.win_prize_id 是新列，而 is_winner 从「这期中没中」
    #      变成「这期中没中（任一份奖品）」的派生位 —— 搬完之后老行要一并回填。
    # 判据看表/列在不在，与上面几条同一口径：版本号是记录，结构才是事实。
    if not _table_exists(cursor, 'lottery_prizes'):
        pending.append('lottery_prizes(新表)')
    if _table_exists(cursor, 'lottery_entries') and \
            'win_prize_id' not in _table_columns(cursor, 'lottery_entries'):
        pending.append('lottery_entries.win_prize_id')
    # v30 要拆掉 idx_lotteries_live（多期并存）—— 只在它还在的老库上算待办。
    if _table_exists(cursor, 'lotteries') and _index_exists(cursor, 'idx_lotteries_live'):
        pending.append('idx_lotteries_live(拆掉)')
    # 重建中断留下的孤儿表：只有「迁移跑到一半就被杀」时才会存在，
    # 而恢复那一步要 DROP 掉其中一张 —— **恢复之前必须先备份**，
    # 所以它也是「有活干」的判据（与 _migrate_price_table 的 price_rules_v19 同待遇）。
    if _table_exists(cursor, 'lotteries_v29'):
        pending.append('lotteries_v29(迁移残留)')
    if _table_exists(cursor, 'lottery_entries_v29'):
        pending.append('lottery_entries_v29(迁移残留)')

    # v24：一单多文件里的「每份文件自己的参数」。
    if _table_exists(cursor, 'order_files'):
        file_columns = _table_columns(cursor, 'order_files')
        for column in ('color_type', 'duplex', 'copies', 'price_item_id',
                       'price_item_name', 'paper_name', 'paper_remark'):
            if column not in file_columns:
                pending.append('order_files.' + column)
    # v24：密码找回表。缺了它「忘记密码」整条链会 500，属于必须备份后再建的结构。
    if not _table_exists(cursor, 'password_resets'):
        pending.append('password_resets(新表)')

    # 重建 / 数据搬迁类：判据是「老结构还在」而不是版本号，理由同各迁移函数自己
    # 那句注释 —— 版本号是记录，可能和实际结构对不上（上次建好新表、更新版本号前被杀）。
    if _table_exists(cursor, 'price_rules') and 'page_black_single' in _table_columns(cursor, 'price_rules'):
        pending.append('price_rules(重建为价目表)')
    if _table_exists(cursor, 'price_rules_v19'):
        pending.append('price_rules_v19(中断恢复)')
    # v4 的 users 重建迁移若死在「DROP users → RENAME」之间，库里会留下
    # users 不在、users_new 带着全部账号的现场 —— 迁移函数会先扶正它，
    # 这里把它列进 pending 才有备份兜着（与 price_rules_v19 同一待遇）。
    if not _table_exists(cursor, 'users') and _table_exists(cursor, 'users_new'):
        pending.append('users(中断恢复)')

    # 兜底：版本号落后就当成「可能还有数据迁移要跑」（v17 改状态文案、v19 清机器人备注、
    # v23 回填 order_files 都属于只改数据的那种，不会在上面几条结构判据里留痕）。
    if _migration_version(current_version) < _migration_version(SCHEMA_VERSION):
        #    例外：唯一索引没建成时，版本号是被**故意**按住的（init_database 里
        #    「迁移未完成」那条 error），结构其实已经全部就位，每轮重试只是把
        #    同一件事再做一遍。存量重复没清完之前，若还按「版本落后 = 有活干」
        #    触发整库备份，每重启一次就多一个 .bak —— P1-4 修的正是这个故障
        #    （data/ 堆 32 个 .bak 吃满盘，最先坏的是写库）。所以只有当
        #    「除了这条兜底没有别的待办、且 schema_meta 里有索引被按住的标记」时，
        #    才不把版本落后算作待办；真有结构要改时（列表非空）照旧备份。
        if not (not pending and _meta_value(cursor, 'unique_index_pending')):
            pending.append('版本 %s → %s' % (current_version or '（无记录）', SCHEMA_VERSION))

    return pending


def _meta_value(cursor, key):
    """读 schema_meta 里的一个标记值（没有该行返回 None）。key 全部来自本文件的字面量。"""
    row = cursor.execute('SELECT value FROM schema_meta WHERE key = ?', (key,)).fetchone()
    return row[0] if row else None



def _migration_version(text):
    """把 schema_meta 里存的版本号读成整数，读不出来就当 0（等同于很老的库）。"""
    try:
        return int(str(text).strip())
    except (TypeError, ValueError):
        return 0



def _table_exists(cursor, name):
    """这张表在不在。名字全部来自本文件的字面量，不接外部输入。"""
    row = cursor.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", (name,)
    ).fetchone()
    return row is not None



def _table_columns(cursor, name):
    """这张表此刻有哪几列；表不存在时返回空集合（PRAGMA 对不存在的表就是空结果）。

    存在性要另外判（_table_exists）：「表不存在」和「表在但没有某列」在
    迁移判据里是两件完全不同的事 —— 全新库是前者（无需迁移），
    老库是后者（要补列）。把两者混成一个空集合，就会在全新库上
    以为「该迁移」，或者在老库上以为「已经迁过了」。
    """
    return {row[1] for row in cursor.execute('PRAGMA table_info("%s")' % name).fetchall()}



def _index_exists(cursor, name):
    """这个索引在不在。名字全部来自本文件的字面量，不接外部输入。"""
    row = cursor.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = ?", (name,)
    ).fetchone()
    return row is not None



def _migrate_release_unique_names(cursor, current_version):
    """v3 -> v4：注销的账号要把昵称 / 姓名 / 学号还回去。

    为什么必须动表结构 ——
    这三个字段原来是列级 UNIQUE，它对表里所有行无条件生效。注销只是把 status
    改掉、行还留在表里，那它的昵称就永远占着位置，别人想用同一个昵称注册，
    数据库会直接拒掉。而 SQLite 不支持 ALTER TABLE ... DROP CONSTRAINT，
    唯一约束只能靠重建表拿掉。

    换成什么 ——
    部分唯一索引：CREATE UNIQUE INDEX ... WHERE status <> 'closed'。
    约束只对「还在用的账号」生效，注销的行不参与判重，名字就释放出来了。
    顺带比原来更结实一点：判重范围写死在索引定义里，不靠应用层每次都记得加条件，
    应用层哪次漏了 check，数据库这一层还兜着。

    重建表是 SQLite 里的标准三步：建新表 -> 拷数据 -> 删旧表 -> 改名。
    拷数据用的是显式列名而不是 SELECT *，这样两张表的列顺序不用迁就彼此。
    表名带 _new 后缀而不是「先删再建」，是为了让整个迁移只在最后一步失败时
    才会丢东西，其余任何一步炸了，老表都还原封不动躺在那儿。
    """
    row = cursor.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'"
    ).fetchone()
    #    「users 不在、users_new 在」的中断现场（死在 DROP 与 RENAME 之间）
    #    由 init_database 开头的恢复分支扶正 —— 恢复必须排在 CREATE TABLE
    #    IF NOT EXISTS users 之前，排在这里就晚了（空表已经造出来了）。
    #    所以本函数看到的 users 要么正常、要么是恢复完的，不需要再兜。
    # 结构检查优先于版本号：版本号只是记录，可能和实际结构不一致
    # （上次迁移建好新表后、更新版本号前被杀）。
    # 结构不合时要无条件重建，不管版本号是多少。
    if row is None or 'UNIQUE' not in (row[0] or '').upper():
        # 结构已经符合要求（列级 UNIQUE 不在了），什么都不用做。
        # 这条路上版本号不参与判断 —— 结构才是唯一判据；current_version 留在
        # 签名里，只是为了和另一个迁移函数保持同一种调用形式。
        return None

    # 清理上次中断留下的半成品。DDL 不参与事务，Python sqlite3 会把建表
    # 即时提交，于是进程若在上一轮死于 CREATE TABLE 与 DROP TABLE 之间，
    # 重启后 users_new 仍存在 → 这句 CREATE TABLE 会报 "table already exists"，
    # 迁移永久失败、服务起不来。DROP IF EXISTS 把这个半成品清掉，再重建才安全。
    cursor.execute('DROP TABLE IF EXISTS users_new')

    # 复制文件前先把当前事务落盘。SQLite 的改动是先写日志再回放主文件的，
    # 事务还没提交时直接复制主文件，可能拷到一个「少了刚那几步 ALTER」的中间态。
    # 备份的意义就是拿它换回来，那就得保证它本身是一个完整的状态。
    cursor.connection.commit()

    backup = backup_database_file()
    logger.info('开始迁移 users 表（释放注销账号占用的昵称等），迁移前备份：%s', backup)

    cursor.execute('''
        CREATE TABLE users_new (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nickname TEXT NOT NULL COLLATE NOCASE,
            real_name TEXT NOT NULL,
            student_id TEXT NOT NULL,
            dorm TEXT NOT NULL,
            password_hash TEXT NOT NULL,
            password_enc TEXT,
            role TEXT NOT NULL DEFAULT 'user',
            status TEXT NOT NULL DEFAULT 'active',
            create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_login TIMESTAMP,
            contact_type TEXT,
            contact TEXT,
            pay_qr_file TEXT,
            session_epoch INTEGER NOT NULL DEFAULT 0,
            qq TEXT
        )
    ''')
    # id 也一起拷过去：orders.user_id / claimed_by、tickets.user_id 都是按 id 关联的，
    # 换了 id 就等于把历史订单和工单的归属全打乱。
    # 这里的列名必须和上面的 CREATE TABLE 一一对应，且要覆盖 init_database 里
    # 所有靠 ALTER TABLE 补出来的列 —— 重建换的是整张表，没列进来的列直接就没了。
    # 那些列在本函数执行前刚被补上（值都是空的），丢掉的当次启动就会让
    # 「no such column: pay_qr_file / session_epoch」冒出来，得等下次重启才补回来。
    cursor.execute('''
        INSERT INTO users_new
            (id, nickname, real_name, student_id, dorm, password_hash, password_enc,
             role, status, create_time, last_login, contact_type, contact,
             pay_qr_file, session_epoch, qq)
        SELECT id, nickname, real_name, student_id, dorm, password_hash, password_enc,
               role, status, create_time, last_login, contact_type, contact,
               pay_qr_file, session_epoch, qq
        FROM users
    ''')
    cursor.execute('DROP TABLE users')
    cursor.execute('ALTER TABLE users_new RENAME TO users')
    logger.info('users 表迁移完成')
    return backup



def _migrate_ready_status_wording(cursor, current_version):
    """v16 -> v17：「可取件」这个状态值改叫「可取件」。

    为什么要动**库里的数据**、而不是只改代码里的字面量：
    `待计费/待打印/打印中/可取件/已取件` 这几个字符串**同时是展示文案和前后端共用的标识**
    （config.ORDER_STATUSES 上面那段讲的就是这件事）。文案一改，库里的旧值就成了
    「代码不认识的状态」——界面拿不到状态色、筛选器漏掉这些单、`PUT /status` 也认不出来，
    而这几处**都不会报错**，只会静默不对。所以它是迁移，不是改几个字。

    要改三处，少一处就漏：
      · `orders.status` —— 状态值本身；
      · `order_logs.to_status` —— v16 起留痕里记的「改成了哪个状态」，历史记录页按它筛；
      · `order_logs.detail` —— 形如「「待打印」→「可取件」」的**机器生成**文本；
        历史记录页的老留痕兜底正是靠 LIKE 这段文字找的，不一起改就再也匹配不上了。
        （这是唯一一处改写留痕文本的地方，理由：它是状态标识的载体，不是自由文本。）

    三条都是幂等 UPDATE（改完再跑一次没有可改的行），且只在老库上执行。
    """
    if _migration_version(current_version) >= 17:
        return
    # ⚠️ 下面三句里的 WHERE / REPLACE / LIKE 用的是**旧值**「可取了」——
    # 它们正是要被改掉的东西；批量改字面量时很容易被一起替换掉，
    # 那样迁移就成了空动作（改完还是原样，而且不报错）。
    orders = cursor.execute("UPDATE orders SET status = ? WHERE status = '可取了'",
                            (ST_READY,)).rowcount
    logs = cursor.execute("UPDATE order_logs SET to_status = ? WHERE to_status = '可取了'",
                          (ST_READY,)).rowcount
    details = cursor.execute(
        "UPDATE order_logs SET detail = REPLACE(detail, '可取了', ?) WHERE detail LIKE '%可取了%'",
        (ST_READY,)).rowcount
    if orders or logs or details:
        logger.info('迁移：状态「可取了」改名为「可取件」（订单 %d 条 / 留痕 %d 条 / 详情 %d 条）',
                    orders, logs, details)



def _migrate_price_table(cursor, current_version):
    """v19 -> v20：把「四档单价」换成一张**价目表**（price_items）。

    两件事，都在老库上做一次：
      ① 旧 price_rules 里的四档单价（黑白/彩色 × 单面/双面）**换算成两条价目项**。
         这不是"编一个默认值"：那四个数当时就是真实生效的价目，只是被压成了
         「基价 + 两个维度」的形状；摊平成两行之后信息一个字没少，
         而且管理员一进价目表页就看到两条现成的、可以照着改成自己那张表的条目 ——
         比面对一张空表更容易看懂这个功能怎么用。
      ② 重建 price_rules：四档单价列**删掉**。留着它们最省事，但那是这个项目最忌讳的
         「不报错、只是行为不对」——下一个读代码的人会以为单价还从那儿来。
         重建前会备份整库（backup_database_file 在本函数之前已经跑过）。

    只在**老库**上做：全新库的 price_rules 建出来就没有那几列（见 PRAGMA 判断），
    而 price_items 保持空 —— 空表是有意义的状态（价目表页会给出引导），
    不该拿两条"示例数据"去冒充业主的价目。
    """
    # ⚠️ **中断恢复（P1-3）必须排在版本号判断之前，也排在下面「没有旧列就返回」之前。**
    # 本函数是 rename → create → insert → drop 四步，DDL 在 Python 的 sqlite3 里是即时
    # 提交的（不参与事务）。进程若死在 rename 与 create 之间，下次启动时
    # init_database 前面那句 `CREATE TABLE IF NOT EXISTS price_rules` 会先建出一张
    # **新结构的空表**，于是原来的判断（「结构里没有旧列 → 什么都不用做」）直接 return，
    # 真正的数据留在孤儿表 price_rules_v19 里 —— 四档单价静默归零、price_items
    # 一条都不生成，而日志上只有一句「迁移：计价规则换成价目表（换算成 0 条价目项）」。
    # 判据就是「旧表还在」：全仓只有本函数会写出 price_rules_v19 这个名字
    # （与 _migrate_release_unique_names 里 `DROP TABLE IF EXISTS users_new` 同一思路：
    # 先清掉上次留下的半成品，再走一遍完整流程）。
    recovered = False
    if _table_exists(cursor, 'price_rules_v19'):
        if 'page_black_single' not in _table_columns(cursor, 'price_rules_v19'):
            # 名字对、结构不对：可能是人手建的备份表。不删、不动，只留个记号让人看。
            logger.warning('计价表迁移：发现一张结构不像老版规则的 price_rules_v19，'
                           '已跳过恢复、原样保留，请人工确认它是什么')
        else:
            # 把半成品的新表丢掉、旧表改回原名，再照常走一遍完整迁移。
            # 丢掉的那张新表里最多只有一行 (enabled, base_fee, min_price)，
            # 而这三个数本来就是从这张旧表搬过去的 —— 重跑会再算一遍，不丢信息。
            # （此刻服务还没起来，中间不会有人改过它。）
            cursor.execute('DROP TABLE IF EXISTS price_rules')
            cursor.execute('ALTER TABLE price_rules_v19 RENAME TO price_rules')
            # 恢复完必须把迁移**做完**，哪怕版本号已经是 20 以上：此时的
            # price_rules 又变回了旧结构，只看版本号返回就会留下一张四档单价表，
            # 而代码只认新结构（读 base_fee/min_price 之外还会去读价目项）。
            recovered = True
            logger.warning('计价表迁移：上次迁移停在「改名」之后的某一步（进程被杀/断电），'
                           '已把旧表 price_rules_v19 改回 price_rules，本轮重新完成迁移')
    if not recovered and _migration_version(current_version) >= 20:
        return
    columns = _table_columns(cursor, 'price_rules')
    if 'page_black_single' not in columns:
        # 全新库 / 已经迁过的库：结构里没有旧列，什么都不用做
        return
    row = cursor.execute('SELECT * FROM price_rules WHERE id = 1').fetchone()
    enabled = int(row['enabled']) if row is not None else 1
    base_fee = float(row['base_fee'] or 0) if row is not None else 0.0
    min_price = float(row['min_price'] or 0) if row is not None else 0.0
    pairs = []
    if row is not None:
        for color, kind, single_key, double_key in (
                ('black', '黑白', 'page_black_single', 'page_black_double'),
                ('color', '彩色', 'page_color_single', 'page_color_double')):
            single = row[single_key]
            double = row[double_key]
            if single is None and double is None:
                continue
            pairs.append((color, kind, float(single or 0), float(double or 0)))

    # 先改名再建新表：中途出错时旧表还在（比 DROP 在前安全一步）
    cursor.execute('ALTER TABLE price_rules RENAME TO price_rules_v19')
    cursor.execute('''
        CREATE TABLE price_rules (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            enabled INTEGER NOT NULL DEFAULT 1,
            base_fee REAL NOT NULL DEFAULT 0,
            min_price REAL NOT NULL DEFAULT 0,
            notes TEXT,
            updated_by INTEGER,
            update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    cursor.execute(
        'INSERT INTO price_rules (id, enabled, base_fee, min_price) VALUES (1, ?, ?, ?)',
        (enabled, base_fee, min_price))
    if not cursor.execute('SELECT COUNT(*) AS c FROM price_items').fetchone()['c']:
        for index, (color, kind, single, double) in enumerate(pairs):
            cursor.execute('''
                INSERT INTO price_items (paper, kind, color, price_single, price_double,
                                         note, is_active, sort_order)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?)
            ''', ('通用纸张（未指定）', kind, color, single, double,
                  '由旧的四档单价换算而来 —— 请按实际价目表改成具体纸张', index))
    cursor.execute('DROP TABLE price_rules_v19')
    logger.info('迁移：计价规则换成价目表（四档单价换算成 %d 条价目项）', len(pairs))



# 机器人在备注里塞过的那句占位文案（v19 之前 order 建单时兜底写的）。
# 留着它是为了让下面这段迁移能**认出**要清理哪些行 —— 不是拿来继续用的，
# 新的建单代码里不该再出现这个字符串。
LEGACY_BOT_REMARK = '通过 QQ 机器人下单'


def _migrate_bot_remark_cleanup(cursor, current_version):
    """v18 -> v19：把机器人塞进备注里的那句占位话清掉，来源改记到 source 列。

    为什么值得动**库里的数据**（而不是只改代码、让老数据照旧）：
    那句「通过 QQ 机器人下单」不是学生写的，是我们替他写的。它在订单台上
    和真备注长得一模一样，于是两类东西被混成了一列 —— 学生自己写的备注
    再也挑不出来（用户实测报上来的就是这个）。留着它，等于留一条假记录。

    只认**完全相等**的行：学生真在备注里手打过这句话的概率极低，而即便真有，
    来源列同时也被标成 bot，信息并没有丢。反过来用 LIKE 去模糊匹配就危险了，
    那会误伤「备注：通过 QQ 机器人下单的两份」这种真备注。

    幂等：改完再跑一次没有可改的行（备注已经是空串、source 已经是 bot）。
    只在老库上执行一次（版本号判据）。
    """
    if _migration_version(current_version) >= 19:
        return
    fixed = cursor.execute(
        "UPDATE orders SET source = ?, remark = '' "
        "WHERE remark = ? AND (source IS NULL OR source <> ?)",
        (ORDER_SOURCE_BOT, LEGACY_BOT_REMARK, ORDER_SOURCE_BOT)).rowcount
    if fixed:
        logger.info('迁移：把 %s 条订单的备注占位文案「%s」清掉，来源改记为「%s」',
                    fixed, LEGACY_BOT_REMARK, ORDER_SOURCE_BOT)


def _migrate_order_files_backfill(cursor, current_version):
    """v22 -> v23：给老订单补上它们那一份 order_files 记录。

    为什么这不算「编数据」：老订单的文件本来就在盘上（orders.file_path），
    文件名、页数也都是当时真记下来的值 —— 这里只是把同一份事实搬到
    「一单多文件」的新表里。不搬的话，所有以 order_files 为准的地方
    （详情页的文件清单、逐份下载、撤回时删文件）会把**每一张老单**都显示成
    「没有文件」，而它们的文件还好端端躺在盘上。

    单文件老单的 est_pages 就是那份文件的页数，所以 pages 直接拿它填；
    size 一律留 NULL —— 库里的老记录没有这个数，为了填它去 stat 一遍全表的文件
    既慢又会在「文件被运维清理过」时留下失败记录，而读的时候本来就要 stat。

    幂等：`NOT EXISTS` 那一句保证重复执行只会补还没补过的单（新单在建单时
    就自己写了记录，不会被这里再插一条）。
    """
    if _migration_version(current_version) >= 23:
        return
    filled = cursor.execute("""
        INSERT INTO order_files (order_id, filename, file_path, size, pages, sort_order)
        SELECT o.id, o.filename, o.file_path, NULL, o.est_pages, 0
        FROM orders o
        WHERE o.file_path IS NOT NULL AND o.file_path <> ''
          AND NOT EXISTS (SELECT 1 FROM order_files f WHERE f.order_id = o.id)
    """).rowcount
    if filled:
        logger.info('迁移：把 %s 张老订单的文件补进 order_files（此后清单一律以它为准）', filled)


def _migrate_ready_at(cursor, current_version):
    """v24 -> v25：给「已经在可取件」的老单补上进入可取件的时刻（ready_at）。

    优先用 order_logs 里最近一次「→可取件」的留痕；没有留痕的（v16 之前的老库、
    或者被手工直接改过状态的单）退回 update_time，再退 create_time。
    留空的话归档扫描会跳过它们 —— 那些单会永远挂在「可取件」里，
    而「挂在可取件里没人取」正是这次要收拾的东西。

    幂等：只填 ready_at IS NULL 的行，重复执行不会再动。
    """
    if _migration_version(current_version) >= 25:
        return
    if _table_exists(cursor, 'order_logs'):
        filled = cursor.execute("""
            UPDATE orders SET ready_at = COALESCE(
                (SELECT MAX(l.create_time) FROM order_logs l
                  WHERE l.order_id = orders.id AND l.to_status = ?),
                update_time, create_time)
            WHERE status = ? AND ready_at IS NULL
        """, (ST_READY, ST_READY)).rowcount
    else:
        # 连留痕表都没有的库（v16 之前）：只能退回那两个时间戳。
        filled = cursor.execute(
            'UPDATE orders SET ready_at = COALESCE(update_time, create_time) '
            'WHERE status = ? AND ready_at IS NULL', (ST_READY,)).rowcount
    if filled:
        logger.info('迁移：给 %s 张「可取件」老单补上进件时刻（超期归档按它算天数）', filled)


def _migrate_lottery_audience(cursor, current_version):
    """v28 -> v29：lotteries 加 audience（参与资格口径：pickup / all）。

    为什么必须**单独一步、而且排在 v30 之前**：v30 会重建 lotteries，那句
    `SELECT id, audience, ... FROM lotteries_v29` 要求源表**已经有这一列**。
    schema 28 的老库没有 —— 2026-12-01 生产上就死在这里：
    `sqlite3.OperationalError: no such column: audience`，init_database 抛出去，
    网页服务直接起不来。而 `_schema_work_pending` 早就把「缺 audience」判成
    「有活干」并备份了整库 —— 也就是说**判据在、动作不在**，
    这种组合最难查：日志看起来一切正常，只差那一句 ALTER。

    判据用结构、不用版本号（与全文件同一口径）：`_schema_work_pending` 是拿
    「列在不在」判要不要备份的，这里必须与它**同一个判据**。两边不一致，
    就是上面那种「判了要备份、却没人真去加列」的形状。

    默认值 'pickup'：schema 28 的活动建的时候只有「近 30 天取件成功」这一种口径，
    迁移不许替业主把它们放宽成「登录即可参与」—— 那是业务决定，不是迁移该猜的。
    schema 29 及以后的库（含全新库）这一列本来就在，直接跳过。
    """
    if not _table_exists(cursor, 'lotteries'):
        return
    if 'audience' in _table_columns(cursor, 'lotteries'):
        return
    cursor.execute(
        "ALTER TABLE lotteries ADD COLUMN audience TEXT NOT NULL DEFAULT 'pickup'")
    logger.info('迁移：抽奖活动加参与资格口径列 audience（老活动一律 pickup）')


def _restore_interrupted_rebuild(cursor, table, orphan):
    """重建表中途被杀时，把孤儿表 `{table}_v29` 收拾回 `{table}`。返回是否恢复过。

    为什么需要它：**DDL 在 Python 的 sqlite3 里是即时提交的**
    （不参与事务，见 `_migrate_price_table` 那段同样的说明）。所以
    `RENAME → CREATE → INSERT → DROP` 这四步里进程一死，磁盘上留下的就是这个现场：
    `{table}` 是新建的空表（或半新表），数据全在 `{table}_v29` 里。紧接着下次启动，
    init_database 前面那句 `CREATE TABLE IF NOT EXISTS {table}` 是空操作，
    于是迁移函数里「结构对不对」的判断会认为**没什么可做**，孤儿表就那么躺着 ——
    表现是抽奖数据还在盘上、界面上一条都没有，而日志一句错都没有。

    做法与 `_migrate_price_table` 对 `price_rules_v19` 完全一致：
    **孤儿表在 = 上次没走到 DROP = 这一轮从头重来**。丢掉半成品的新表、旧表改回原名，
    然后调用方照常把迁移跑完（哪怕版本号已经是 30 —— 此时 {table} 又变回旧结构了）。

    为什么连「新表已经有数据」也丢：新表的数据本来就是从旧表 INSERT 过去的**子集**，
    而旧表还多带着 prize_name 那四列 —— **奖品的源头在旧表里，新表根本没有**。
    这一步实测过：只清孤儿、留新表的话，2 期活动的奖品行一个都搬不出来、
    4 条中奖记录全部落空，而日志只会说「搬了 0 期」。
    唯一的例外是真的有人在迁移完成之后往新表写过东西（行数比旧表还多）——
    那种情况下不能丢，只清孤儿表并让人看见一句警告。
    迁移没跑完时服务本来就起不来（init_database 抛异常），所以正常情况下不会有人写过。
    """
    if not _table_exists(cursor, orphan):
        return False
    if not _table_exists(cursor, table):
        cursor.execute('ALTER TABLE %s RENAME TO %s' % (orphan, table))
        logger.warning('抽奖迁移：上次停在建表之前（进程被杀/断电），'
                       '已把孤儿表 %s 改回 %s，本轮重新完成迁移', orphan, table)
        return True
    old_rows = cursor.execute('SELECT COUNT(*) FROM %s' % orphan).fetchone()[0]
    fresh_rows = cursor.execute('SELECT COUNT(*) FROM %s' % table).fetchone()[0]
    if fresh_rows > old_rows:
        cursor.execute('DROP TABLE %s' % orphan)
        logger.warning('抽奖迁移：%s 比旧表 %s 还多行（%s > %s），'
                       '看起来迁移完成之后有人写过新表 —— 已保留新表、只清掉孤儿表，'
                       '请人工确认这两份数据', table, orphan, fresh_rows, old_rows)
        return False
    cursor.execute('DROP TABLE %s' % table)
    cursor.execute('ALTER TABLE %s RENAME TO %s' % (orphan, table))
    logger.warning('抽奖迁移：上次停在搬迁之后、删旧表之前（进程被杀/断电），'
                   '已丢掉半成品的新表、把旧表 %s 改回 %s 并本轮重新完成迁移'
                   '（旧表里才有 prize_name，奖品的源头在那儿）', orphan, table)
    return True


def _migrate_lottery_prizes(cursor, current_version):
    """v29 -> v30：奖品从活动上拆出来（一期可以多档），中奖标记改指向具体那一档。

    三件事，顺序都不能换：

      ① **先把老数据搬进 lottery_prizes**，再拆 lotteries 上的那四列。
         反过来的话，搬的源头已经没了 —— 是一次不可逆的数据丢失。
      ② 老库的 lottery_entries 只有 is_winner（0/1），搬完要回填 win_prize_id：
         期里只有一个奖品行，所以「中了的那些行」全部指向它。不回填的后果不是
         报错，而是历史中奖名单在管理端显示成「没人中」—— 而那期的份数照旧
         算着结余（_compute_carry_in 用中奖人数减）。
      ③ 最后才 DROP idx_lotteries_live。多期并存从这一版起合法，索引还在
         就会把「再建一期」直接拒掉（IntegrityError → 接口 500）。

    只在**老库**上做：全新库的 lotteries 建出来就没有那四列，lottery_prizes 直接
    建好是空的（判据与 _migrate_price_table 同一口径 —— 空表是有意义的状态）。
    老库重建 lotteries 而不是留着那四列：留着就是第二份会漂移的真相，
    下一个读代码的人会以为奖品还从那儿来。
    """
    # ① **中断恢复排在最前面**：上次若死在 RENAME 与 DROP 之间，先把孤儿表收拾回来。
    #    不先恢复的话，下面「lotteries 还有 prize_name 吗」这一判会认为无事可做 ——
    #    数据留在 lotteries_v29 里、界面上一条没有，而日志一句错都不报。
    #    （DDL 即时提交，事务回滚救不了这一步，理由见 _restore_interrupted_rebuild。）
    _restore_interrupted_rebuild(cursor, 'lotteries', 'lotteries_v29')
    _restore_interrupted_rebuild(cursor, 'lottery_entries', 'lottery_entries_v29')

    # ② 两列都先补上（重建 lotteries 只读它、entries 那张表不动结构）。
    #    audience 正常已由 v29 那一步补过，这里再判一次是**兜底**：
    #    万一将来有人调换迁移顺序、或者某个库的 v29 被跳过，下面那句
    #    `SELECT audience ... FROM lotteries_v29` 就会当场 `no such column`
    #    把整个启动打掉 —— 2026-12-01 生产上正是这个形状。判一次的代价只是两条 PRAGMA。
    if _table_exists(cursor, 'lotteries') and \
            'audience' not in _table_columns(cursor, 'lotteries'):
        cursor.execute(
            "ALTER TABLE lotteries ADD COLUMN audience TEXT NOT NULL DEFAULT 'pickup'")
        logger.info('迁移：抽奖活动补 audience 列（v30 重建前兜底，老活动一律 pickup）')
    if _table_exists(cursor, 'lottery_entries') and \
            'win_prize_id' not in _table_columns(cursor, 'lottery_entries'):
        cursor.execute('ALTER TABLE lottery_entries ADD COLUMN win_prize_id INTEGER')

    if _table_exists(cursor, 'lotteries') and 'prize_name' in _table_columns(cursor, 'lotteries'):
        #    ① 一期一个奖品行。份数/结余/配图原样搬，sort_order 全 0（那会儿只有一档）。
        #    INSERT 的条件是「这期还没有奖品行」—— 迁移中途被杀再跑一遍时不会翻倍。
        moved = cursor.execute('''
            INSERT INTO lottery_prizes
                (lottery_id, prize_name, prize_quantity, carry_in, prize_image_file, sort_order)
            SELECT l.id, l.prize_name, l.prize_quantity, l.carry_in, l.prize_image_file, 0
            FROM lotteries l
            WHERE NOT EXISTS (
                SELECT 1 FROM lottery_prizes p WHERE p.lottery_id = l.id
            )
        ''').rowcount
        #    ② 回填中奖指向：老库里每期至多一档，中了的行都归它。
        #    只补 win_prize_id 为空的行（幂等），且只在 is_winner 列还在时。
        if 'is_winner' in _table_columns(cursor, 'lottery_entries'):
            backfilled = cursor.execute('''
                UPDATE lottery_entries SET win_prize_id = (
                    SELECT p.id FROM lottery_prizes p
                    WHERE p.lottery_id = lottery_entries.lottery_id
                    ORDER BY p.sort_order ASC, p.id ASC LIMIT 1
                )
                WHERE is_winner = 1 AND win_prize_id IS NULL
            ''').rowcount
        else:
            backfilled = 0
        #    重建 lotteries：去掉 prize_name / prize_image_file / prize_quantity /
        #    carry_in 与 is_winner 之外的旧结构差异。改名 → 建新 → 拷 → 删旧，
        #    与 _migrate_price_table 同一手法（中途被杀时旧表还在，能重来）。
        cursor.execute('ALTER TABLE lotteries RENAME TO lotteries_v29')
        cursor.execute('''
            CREATE TABLE lotteries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                audience TEXT NOT NULL DEFAULT 'pickup',
                draw_at TIMESTAMP NOT NULL,
                archive_at TIMESTAMP,
                status TEXT NOT NULL DEFAULT 'open',
                drawn_at TIMESTAMP,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute('''
            INSERT INTO lotteries
                (id, audience, draw_at, archive_at, status, drawn_at, created_by, create_time)
            SELECT id, audience, draw_at, archive_at, status, drawn_at, created_by, create_time
            FROM lotteries_v29
        ''')
        cursor.execute('DROP TABLE lotteries_v29')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_lotteries_status ON lotteries(status, id)')
        logger.info('迁移：抽奖奖品拆表（搬了 %s 期，回填 %s 条中奖记录）', moved, backfilled)

    #    老库的 entries 还有 is_winner 列，留着会让「中没中」有第二份真相：
    #    重建一次把它去掉（口径永远是 win_prize_id IS NOT NULL）。
    if _table_exists(cursor, 'lottery_entries') and \
            'is_winner' in _table_columns(cursor, 'lottery_entries'):
        cursor.execute('ALTER TABLE lottery_entries RENAME TO lottery_entries_v29')
        cursor.execute('''
            CREATE TABLE lottery_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lottery_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                win_prize_id INTEGER,
                notify_time TIMESTAMP,
                notify_error TEXT
            )
        ''')
        cursor.execute('''
            INSERT INTO lottery_entries
                (id, lottery_id, user_id, create_time, win_prize_id, notify_time, notify_error)
            SELECT id, lottery_id, user_id, create_time, win_prize_id, notify_time, notify_error
            FROM lottery_entries_v29
        ''')
        cursor.execute('DROP TABLE lottery_entries_v29')
        cursor.execute(
            'CREATE UNIQUE INDEX IF NOT EXISTS idx_lottery_entries_user '
            'ON lottery_entries(lottery_id, user_id)')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_lottery_entries_lottery '
            'ON lottery_entries(lottery_id, win_prize_id)')
        logger.info('迁移：抽奖参与记录去掉 is_winner（中没中改看 win_prize_id）')

    #    ③ 多期并存从这一版起合法。
    if _index_exists(cursor, 'idx_lotteries_live'):
        cursor.execute('DROP INDEX idx_lotteries_live')
        logger.info('迁移：拆掉抽奖「同一时间只有一期在架」的唯一索引（现在允许多期并存）')


def _migrate_relax_real_name_unique(cursor, current_version):
    """v4 -> v5：姓名不再要求唯一，只留普通索引加速查询。

    为什么放开 ——
    原设计假设的是「一栋宿舍楼几十个人，重名不现实」，所以姓名和昵称、学号一样
    被部分唯一索引卡着。接入全校名单后这个假设不成立了：四万多人里同名同姓
    （学号不同）是常态，唯一索引会把第二个「张伟」直接挡在注册之外 ——
    而他们确实是两个不同的人。身份的唯一标识交给学号，姓名只是称呼。

    为什么必须显式 DROP ——
    索引名没变，而下面的 CREATE INDEX IF NOT EXISTS 碰到同名索引会直接跳过，
    于是老库会一直留着原来那把 UNIQUE 的锁：代码改了、行为却一模一样，
    这种「改了没生效」最耗时。所以这里主动把旧索引拆掉。
    拆索引不动表数据，不需要像重建表那样先备份整库。
    """
    if _migration_version(current_version) >= 5:
        return
    row = cursor.execute(
        "SELECT sql FROM sqlite_master WHERE type = 'index' AND name = 'idx_users_real_name_live'"
    ).fetchone()
    # 只有旧索引确实带 UNIQUE 才拆。这一句同时保证幂等：
    # 拆完重建的是非唯一索引，下次再进来会直接从这里返回。
    if row is None or 'UNIQUE' not in (row[0] or '').upper():
        return
    cursor.execute('DROP INDEX idx_users_real_name_live')
    logger.info('迁移：姓名索引去掉唯一约束，重名不再被拒绝注册')



def init_database():
    """建立 / 升级数据表。

    这次账号体系改造按用户要求：旧订单不迁移。
    判断看 schema_meta 里的 schema_version：
      全新库（schema_meta 刚建出来，orders 表还不存在）才执行那句 DROP，实际是空动作；
      已有标记就只做 CREATE IF NOT EXISTS，不再清空数据。
    """
    with db_conn() as conn:
        cursor = conn.cursor()
        cursor.execute('CREATE TABLE IF NOT EXISTS schema_meta (key TEXT PRIMARY KEY, value TEXT)')
        row = cursor.execute("SELECT value FROM schema_meta WHERE key = 'schema_version'").fetchone()
        current_version = row['value'] if row is not None else None
        # 单独存一份「这个库本来就没有版本记录」：本函数后面用了好几个同名的 row
        # （PRAGMA 结果的推导式、迁移函数的返回值），留一个不会被覆盖的标记更稳。
        fresh_database = row is None
        if row is None:
            # 真正要防的是这一种：表里躺着订单，版本记录却没了（schema_meta 被误删、
            # 库文件被换过、DATABASE_PATH 指到了别的库）。这种时候再无条件 DROP，
            # 就是一声不吭地把所有订单清空。宁可服务起不来，把决定权交回人手。
            exists = cursor.execute(
                "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'orders'"
            ).fetchone()
            if exists is not None and cursor.execute('SELECT COUNT(*) FROM orders').fetchone()[0]:
                logger.error('数据库里已有订单，却没有版本记录（schema_meta 里没有 schema_version）。')
                logger.error('  为避免误删数据，服务已停止启动。数据库文件：%s', DATABASE_PATH)
                logger.error('  这个库还要用，就自己确认一下它的结构并补上版本记录；')
                logger.error('  确实要丢弃里面的旧数据，把文件备份后删掉再启动即可。')
                sys.exit(1)
            cursor.execute('DROP TABLE IF EXISTS orders')  # 老库没有版本记录，一次性清掉旧结构

        # ⚠️ 备份判据**必须在这里**求值：这一段之前只有 sqlite_master / PRAGMA 的
        # 只读查询，之后整个 init_database 就开始真的动结构了（先 RENAME 中断恢复、
        # 再一堆 ALTER、再建新表）。原先这一句被排在 order_files 补列（约在下面
        # 一百多行之后）之后，于是"缺了 order_files.color_type 吗"这类判据在问的
        # 时候已经被自己补好了 —— **恒假**；配上「唯一索引没建成时豁免版本落后」
        # 那条，一个真的要加 7 列的库会被判成"没活干"，**零备份**直接 ALTER。
        # 偷走的不是启动能力，是退路：那一步做坏了没有备份可换回来。
        # 判据全部只读（_schema_work_pending 的 docstring 有清单），挪到这里安全。
        pending_changes = [] if fresh_database else _schema_work_pending(cursor, current_version)
        if pending_changes:
            # cursor.connection.commit()：改动是先写日志再回放主文件的，事务没提交时
            # 直接复制主文件可能拷到一个中间态，而备份的意义正是「能拿它换回来」。
            cursor.connection.commit()
            backup = backup_database_file()
            logger.info('本轮启动要改数据库结构（%s），已先备份整库：%s',
                        '、'.join(pending_changes[:6]) + ('…' if len(pending_changes) > 6 else ''),
                        backup or '（库文件还不存在，无需备份）')

        #    users 表重建迁移（v3→v4）的中断恢复，**必须排在下面那句
        #    CREATE TABLE IF NOT EXISTS users 之前**：上次迁移若死在
        #    「DROP TABLE users」与「RENAME users_new → users」之间，库里
        #    users 不在、users_new 带着全部账号躺在那儿。不在这里先扶正的话，
        #    CREATE IF NOT EXISTS 会先造出一张**空表**，随后
        #    _migrate_release_unique_names 的结构检查看到「users 无 UNIQUE」
        #    直接放行 —— 全部账号留在孤儿表里，而索引、迁移、版本号全在
        #    空表上正常推进，日志一片正常。恢复本身只是把名字改回去（DDL，
        #    无数据改动）；_schema_work_pending 里那条「users(中断恢复)」
        #    保证这一步之前先有整库备份。
        if (not _table_exists(cursor, 'users')
                and _table_exists(cursor, 'users_new')):
            logger.warning('检测到上次 users 表迁移中断（users 不在、users_new 在），先恢复再走正常流程')
            cursor.execute('ALTER TABLE users_new RENAME TO users')

        # users 表的 DDL 里刻意不写 UNIQUE：唯一性靠下面那三个部分唯一索引来保证，
        # 只有「还没注销」的账号参与判重。别处看到这张表没约束，不是漏写了。
        # nickname 保留 COLLATE NOCASE，让「Tom」和「tom」在判重和登录查询里算同一个名字。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                nickname TEXT NOT NULL COLLATE NOCASE,
                real_name TEXT NOT NULL,
                student_id TEXT NOT NULL,
                dorm TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                password_enc TEXT,
                role TEXT NOT NULL DEFAULT 'user',
                status TEXT NOT NULL DEFAULT 'active',
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                last_login TIMESTAMP,
                session_epoch INTEGER NOT NULL DEFAULT 0,
                qq TEXT
            )
        ''')
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER,
                filename TEXT NOT NULL,
                file_path TEXT NOT NULL,
                color_type TEXT,
                duplex TEXT,
                remark TEXT,
                status TEXT DEFAULT '待打印',
                pickup_code TEXT,
                claimed_by INTEGER,
                claim_time TIMESTAMP,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                update_time TIMESTAMP,
                price REAL,
                priced_by INTEGER,
                price_time TIMESTAMP,
                preset_id INTEGER,
                preset_content TEXT,
                preset_group_id INTEGER,
                copies INTEGER,
                paper_type_id INTEGER,
                paper_name TEXT,
                paper_remark TEXT,
                claim_alert_time TIMESTAMP,
                ready_notify_time TIMESTAMP,
                source TEXT NOT NULL DEFAULT 'web',
                est_price REAL,
                est_pages INTEGER,
                -- v25：进入「可取件」的时刻。超期归档（archiver.py）按它算天数；
                -- 不能拿 update_time 代替 —— 那列会被任何一次改状态/改金额刷掉。
                ready_at TIMESTAMP,
                -- v26：打印机下发凭证（printer_worker.py 写，语义见下面补列那段的注释）。
                print_job_id TEXT,
                print_sent_time TIMESTAMP,
                print_error TEXT
            )
        ''')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_orders_claimed ON orders(claimed_by)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status)')
        # idx_orders_preset_group 刻意不写在这一段里 —— 这一段整体跑在下面「补列」之前，
        # 老库的 orders 表那时还没有 preset_group_id，建索引会当场报
        # no such column: preset_group_id，启动直接挂；而全新库因为上面那句
        # CREATE TABLE 就带上了这一列，在这儿建是成功的。
        # 于是「全新库一切正常、老库一升级就起不来」—— 测试脚本每次都重建临时库，
        # 恰好永远走全新库那条路，最需要测的升级路径反而一次都没跑到。
        # 所以它在下面补完 preset_group_id 那一列之后才建。
        # 「还没计费的单」是每次开台都要查一遍的队列，单独建个索引。
        # 写成部分索引：只盖住待计费的那些行，表里堆到几万条订单以后它依然很小。
        # 值取自 ST_UNPRICED 而不是手打的字符串，改常量时这里跟着一起变。
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_orders_unpriced ON orders(status) '
            "WHERE status = '%s'" % ST_UNPRICED
        )
        # 单号得唯一：两个人拿到同一个码，打印员就会把件取错。
        # 只对「还没取件」的单子判重，历史单子不参与 —— 老数据里万一已经存在重复值，
        # 也不该因为建不上索引就让整个服务起不来，所以这里建失败只记一条 error。
        #
        # 「已取件」在这里只能拼成字面量，不能用 ? 占位：
        # 部分索引的 WHERE 里不允许带参数，写 ? 会直接抛
        # parameters prohibited in partial index WHERE clauses，启动就挂。
        # 值还是取自 ST_DONE，不是手打的字符串，改常量时这里跟着一起变。
        live_index_sql = (
            'CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_pickup_live '
            "ON orders(pickup_code) WHERE status <> '%s' AND pickup_code IS NOT NULL" % ST_DONE
        )
        _pickup_index_ok = True
        try:
            cursor.execute(live_index_sql)
        except sqlite3.IntegrityError:
            _pickup_index_ok = False
            #    把「索引被按住」记进 schema_meta：版本号因此不推进时，
            #    _schema_work_pending 靠这个标记把「版本落后」从备份判据里豁免，
            #    不然存量重复清完之前每重启一次就多一份整库备份。
            cursor.execute("INSERT OR REPLACE INTO schema_meta (key, value) "
                           "VALUES ('unique_index_pending', '1')")
            logger.error('单号唯一索引没建成：还没取件的订单里存在重复的单号，'
                         '请先处理这些重复数据；本次仍会继续启动，但单号暂时不能保证唯一')
            logger.error('!!! 迁移未完成：单号唯一索引未建成，版本号不会推进，下次启动仍会重试 !!!')

        # v23：一单多文件。清单以这张表为准，orders.filename / file_path
        # 退化成「第一份文件」的冗余快照（见版本注释）。
        #
        # 不建外键：全仓的 orders 关联（order_logs / tickets…）都没有 FK，
        # 而撤回订单是「先删库、再删文件」，顺序一乱外键就会把删除挡回来 ——
        # 那时候报的是 IntegrityError，看着像数据损坏，其实是约束在替我们挡路。
        # 也不给 order_id 建唯一索引：一单本来就要有多行。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS order_files (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                filename TEXT NOT NULL,
                file_path TEXT NOT NULL,
                size INTEGER,
                pages INTEGER,
                sort_order INTEGER NOT NULL DEFAULT 0,
                color_type TEXT,
                duplex TEXT,
                copies INTEGER,
                price_item_id INTEGER,
                price_item_name TEXT,
                paper_name TEXT,
                paper_remark TEXT
            )
        ''')
        # v24：**每份文件自己的打印参数**。以前「一单多文件」是「参数相同的几份合到
        # 一单」，参数不同就自动拆成几张单、给几个单号；学生一次交 5 份作业，
        # 里面有两份要彩色，就得拿两个单号去柜台报两次。
        #
        # 现在一份文件可以带自己的档位 / 单双面 / 份数，这些列就是那几项的快照。
        # 三条纪律，改读法的人必须知道：
        #   ① **NULL 是有意义的**，表示「这一份沿用订单级的值」。v24 之前的老单、
        #      以及「整单一套参数」的新单，这些列都会是 NULL —— 读的时候先看本行，
        #      为空再回落到 orders 上对应的列，**不要当成「没选」**。
        #   ② 单价/纸张名同样抄快照（price_item_name / paper_name / paper_remark），
        #      理由与 orders 上那几列一样：三个月后管理员改了价目表，这一单当时
        #      用什么纸、按什么名目算的钱，不能跟着变。
        #   ③ 订单级的 orders.copies 现在写「总份数」（Σ 每份份数），
        #      orders.duplex 在混合时写 config.DUPLEX_MIXED（'mixed'）——
        #      老单与单一参数的单不受影响，展示层按这两个提示走。
        order_file_columns = {row[1] for row in
                              cursor.execute('PRAGMA table_info(order_files)').fetchall()}
        for column, ddl in (
                ('color_type', 'TEXT'),
                ('duplex', 'TEXT'),
                ('copies', 'INTEGER'),
                ('price_item_id', 'INTEGER'),
                ('price_item_name', 'TEXT'),
                ('paper_name', 'TEXT'),
                ('paper_remark', 'TEXT')):
            if column not in order_file_columns:
                cursor.execute('ALTER TABLE order_files ADD COLUMN %s %s' % (column, ddl))
        # 取「某一单有哪些文件」是详情 / 下载 / 撤回 / 配额四条路上的必查，
        # 而这张表会随文件数线性增长（订单数 × 平均 1~3 行），索引不能省。
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_order_files_order ON order_files(order_id)'
        )

        # 备份已在上面（DROP 之后、任何 ALTER 之前）做过 —— 判据必须在那时候求值，
        # 见那段注释。这里只留一句提醒：别再把它挪回来。

        # 这轮新增联系方式，给已有的 users 表补两列。
        # CREATE TABLE IF NOT EXISTS 对已存在的表没有任何改动，老库只能靠 ALTER TABLE；
        # 先用 PRAGMA 查一下现有的列，保证重复执行也安全（幂等）。
        user_columns = {row[1] for row in cursor.execute('PRAGMA table_info(users)').fetchall()}
        if 'contact_type' not in user_columns:
            cursor.execute('ALTER TABLE users ADD COLUMN contact_type TEXT')
        if 'contact' not in user_columns:
            cursor.execute('ALTER TABLE users ADD COLUMN contact TEXT')

        # 收款码文件名。空值 = 这个人还没传过，别处一律当成「没有」处理，
        # 不要回落到某个共用的默认文件名 —— 那会让「他没传」和
        # 「他传了一张我们找不到的图」变成同一件事。
        if 'pay_qr_file' not in user_columns:
            cursor.execute('ALTER TABLE users ADD COLUMN pay_qr_file TEXT')

        # 会话吊销用：会话里存一份登录时的 epoch，改密码/登出时 +1，
        # 对不上就让旧 Cookie 失效。幂等补列，跟 contact_type 同一套路。
        if 'session_epoch' not in user_columns:
            cursor.execute('ALTER TABLE users ADD COLUMN session_epoch INTEGER NOT NULL DEFAULT 0')

        # QQ 号（必填，取件邮件提醒的收件来源）。语义见文件顶部 v13 -> v14 那段。
        # 这里**不能**写 NOT NULL：SQLite 的 ADD COLUMN 加一个 NOT NULL 列时，
        # 必须同时给出非空 DEFAULT，否则当场报 "Cannot add a NOT NULL column with
        # default value NULL"，老库直接起不来。就算给个 DEFAULT '' 也是错的 ——
        # 那等于宣称全站老用户都填过 QQ（值是空串），补填提示就再也不会弹，
        # 而取件邮件会一封都发不出去。"必填"这条约束由接口和前端负责，
        # 库里只管「有没有值」，空串/空值一律当「还没填」。
        qq_column_added = False
        if 'qq' not in user_columns:
            cursor.execute('ALTER TABLE users ADD COLUMN qq TEXT')
            qq_column_added = True

        # 只在新加这一列的那次启动里搬一次：老库里的 QQ 号原本躺在
        # (contact_type='qq', contact) 里，不搬过去就等于把老用户的提醒悄悄关掉了。
        # 限定 contact_type='qq'，所以这条搬的是**已有的 QQ 号**，不是我们编的 ——
        # 填微信/邮箱的行照旧留空，让前端弹补填提示，别拿微信号去拼一个假邮箱。
        # 再带一条 TRIM(contact) <> '' 把当年存进去的空串挡掉（空串搬过来
        # 看着像「填了」，会把必填校验和补填提示一起骗过去）。
        if qq_column_added:
            moved = cursor.execute(
                "UPDATE users SET qq = contact "
                "WHERE contact_type = 'qq' AND contact IS NOT NULL AND TRIM(contact) <> ''"
            ).rowcount
            if moved:
                logger.info('迁移：把 %s 个老账号的 QQ 号从「联系方式」搬到新的 QQ 号字段', moved)

        # 计费三列，同一个套路：全新库靠上面的 CREATE TABLE 就带上了，
        # 老库这里补。price 存的是「元」，最多两位小数，可空 ——
        # 可空是有意义的：历史订单（这列还不存在的时候下的单）永远补不出一个合理金额，
        # 与其编一个 0，不如让「没计过费」这件事在数据里能看出来。
        order_columns = {row[1] for row in cursor.execute('PRAGMA table_info(orders)').fetchall()}
        if 'price' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN price REAL')
        if 'priced_by' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN priced_by INTEGER')
        if 'price_time' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN price_time TIMESTAMP')

        # 预设打印服务与打印选项这六列，还是同一个套路。
        #
        # preset_content / paper_name / paper_remark 存的是**下单当时的文本快照**。
        # 订单里明明已经有 preset_id 和 paper_type_id 了，为什么还要再抄一份字？
        # 因为预设和纸张都是管理员随时能改名、改内容、停用的，
        # 只存 id 的话，三个月前那一单的「打印要求」会跟着今天的管理操作一起变 ——
        # 打印员照着被改过的要求去核对一份早就打完的活，谁也说不清当时要的是什么。
        # 同理，纸张被删掉之后，老订单里那句「是什么纸」还得读得出来。
        #
        # copies 可空是有意的，不给老订单补默认值 1：
        # 那些单子下的时候还没「份数」这个东西，库里没有这个事实。
        # 补一个 1 出来，界面就会显示「1 份」，而我们分不清这是学生真的选了一份、
        # 还是我们替他猜的。空着，读的地方一律把 NULL 说成「未指定」。
        if 'preset_id' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN preset_id INTEGER')
        if 'preset_content' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN preset_content TEXT')
        if 'copies' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN copies INTEGER')
        if 'paper_type_id' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN paper_type_id INTEGER')
        if 'paper_name' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN paper_name TEXT')
        if 'paper_remark' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN paper_remark TEXT')

        # 未接单提醒的发信凭证。只有一个状态位的作用：
        # NULL = 还没提醒过，非 NULL = 已经在那个时刻提醒过了（谁先改成功谁负责发）。
        # 它不参与任何业务判断，纯粹是给 notifier 用的「抢占锁」——
        # 之所以放进数据库而不是记在内存里，是因为这台机器上同时跑着两个实例
        # 是这个项目的历史常态，而内存里的标记第二个进程根本看不见，
        # 结果就是同一笔单被提醒两遍。详见 notifier.py 的模块注释。
        if 'claim_alert_time' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN claim_alert_time TIMESTAMP')

        # 可取件提醒的发信凭证，用法和上一列一模一样（NULL = 还没提醒过，
        # 谁先把 NULL 改成时间戳谁负责发信）。
        # 和 claim_alert_time 分成两列而不是共用一列：两封信的收件人、
        # 触发条件、失败退避策略都不一样，挤在一列里的话，
        # 「未接单提醒发过了」会连带把「可取件提醒」判成已发送 ——
        # 学生永远收不到单号，而日志上看不出任何异常。
        if 'ready_notify_time' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN ready_notify_time TIMESTAMP')

        # 管理员归类的目标预设。语义见文件顶部 v11 -> v12 那段：
        # 它和 preset_id 是两件事，读的时候用 COALESCE 合起来当分组键。
        if 'preset_group_id' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN preset_group_id INTEGER')

        # 这一单从哪条路下的（web / bot）。默认值给 'web' 而不是留空：
        # 这个功能上线之前的订单全是网页端和机器人在用，而留空意味着
        # 「不知道」，读的地方就得多一个「空串算哪一边」的分支 ——
        # 而那个分支没有正确答案，只能猜。历史里的机器人单由下面
        # _migrate_bot_remark_cleanup 按那句占位备注认出来（能认多少认多少）。
        if 'source' not in order_columns:
            cursor.execute(
                "ALTER TABLE orders ADD COLUMN source TEXT NOT NULL DEFAULT 'web'")

        # 下单时算出来的预估价与它依据的页数。**可空**，含义是「没估过」：
        # 预设单没有文件、页数读不出来的格式、或者那时候还没这个功能 ——
        # 这三种都补不出一个合理数字，编一个 0 出来只会让界面显示「预估 ¥0.00」，
        # 而学生看到 0 元比看不到价格更糟。
        if 'est_price' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN est_price REAL')
        if 'est_pages' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN est_pages INTEGER')

        # v20：这一单选的是价目表上的哪一行（+ 那一刻的文本快照）。
        # 快照抄的是「纸张 · 类型」整句，与 preset_content / paper_name 同一个道理：
        # 管理员随时能改价目表、停用、删除，只存 id 的话，三个月前那一单
        # 「当时按什么价打的」就跟着今天的改动一起变了。
        if 'price_item_id' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN price_item_id INTEGER')
        if 'price_item_name' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN price_item_name TEXT')
        order_columns.update(('source', 'est_price', 'est_pages',
                              'price_item_id', 'price_item_name'))

        # v25：这一单**什么时候变成「可取件」**的。取件超期归档（archiver.py）
        # 拿它算天数 —— 不能拿 update_time：那列被任何一次改状态、改金额刷过，
        # 而「摆了几天没人取」只该从那一次进入可取件算起。
        if 'ready_at' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN ready_at TIMESTAMP')
        order_columns.add('ready_at')

        # v26：打印机下发的三列凭证（printer_worker.py 写）。
        #   print_sent_time —— 这张单**被送进过打印机**的时刻，同时是防重复下发的判据：
        #   它非空且没有 print_error 时，再下发就要操作人明确确认「重打」。
        #   print_error    —— 上一次下发的失败原因；非空 = 人工该来看看。
        #   两者**必须分列**而不是共用一列：「成功过之后又失败了」是常态
        #   （重打时打印机没纸），只用一列的话，失败会把「成功过」的事实抹掉，
        #   防重复的判据就永远分不出「从没送出去过」和「送出去过但这次没成」。
        #   print_job_id   —— 打印机返回的任务号（raw9100 拿不到，留空）：
        #   卡纸/缺纸时对照打印机面板上的作业号，这是唯一的钥匙。
        if 'print_job_id' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN print_job_id TEXT')
        if 'print_sent_time' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN print_sent_time TIMESTAMP')
        if 'print_error' not in order_columns:
            cursor.execute('ALTER TABLE orders ADD COLUMN print_error TEXT')
        order_columns.update(('print_job_id', 'print_sent_time', 'print_error'))

        # ⚠️ paper_types 的补列**不能写在这儿**：这张表是下面一百多行才
        # CREATE TABLE IF NOT EXISTS 的，排在这一段就是「对着还不存在的表 ALTER」——
        # 全新库当场报 no such table: paper_types、init_database 直接挂，
        # 而老库反而没事（表早就在了）。这与 v12「索引建在补列之前」、
        # v16「ALTER 在建表之前」是同一类坑，只是方向反过来。
        # 它的补列见下面 paper_types 建表之后那段。

        # 按服务分组筛选走的是 COALESCE(preset_group_id, preset_id)，
        # 索引只能挂在其中一个列上，所以建在 preset_group_id 上 ——
        # 它是分类时可写、也是绝大多数单子为空的那一列。
        # 必须排在上面那句 ALTER 之后，原因见前面 idx_orders_status 那段的注释：
        # 老库的这一列是到这儿才出现的，建索引放早了就是「老库一升级就起不来」。
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_orders_preset_group ON orders(preset_group_id)'
        )

        # 补列必须在重建表之前：重建时要连这两列一起拷过去，
        # 老库里要是还没这两列，拷贝那一步会直接报「no such column」。
        _migrate_release_unique_names(cursor, current_version)

        # 姓名索引的去唯一化必须排在下面建索引之前。
        # 反过来的话会先建出（或跳过）索引、再把它 DROP 掉，
        # 结果是这一次启动没索引，下次重启才补回来。
        _migrate_relax_real_name_unique(cursor, current_version)

        # 判重只对「还没注销」的账号生效，注销的把那几个名字让出来。
        # 条件写成 status <> 'closed' 而不是 status = 'active'：
        # 被临时禁用的账号名字当然也算数（人还在，只是暂时进不来）。
        #
        # 顺带一个值得记下来的副作用：昵称和学号这两个索引把「注销之后不能恢复」
        # 在数据库这一层也守住了。因为名字已经让给别人用了，谁要是绕过接口
        # 直接 UPDATE 把某个注销账号改回 active，就会撞上唯一索引而失败。
        # 代码里的判断是给人看的，索引是给「代码忘了判断」兜底的。
        cursor.execute('''
            CREATE UNIQUE INDEX IF NOT EXISTS idx_users_nickname_live
                ON users(nickname) WHERE status <> 'closed'
        ''')
        # 姓名刻意不建唯一索引。接入全校名单后，「同名的两个人」是常态而不是异常，
        # 唯一索引会把第二个同名的人直接挡在注册之外。
        # 仍然建普通部分索引：判重和查列表都会按姓名过一遍，走索引比全表扫描便宜。
        cursor.execute('''
            CREATE INDEX IF NOT EXISTS idx_users_real_name_live
                ON users(real_name) WHERE status <> 'closed'
        ''')
        cursor.execute('''
            CREATE UNIQUE INDEX IF NOT EXISTS idx_users_student_id_live
                ON users(student_id) WHERE status <> 'closed'
        ''')
        # QQ 号是机器人的身份凭证（bot 按发送者的 QQ 号找账号），一个 QQ
        # 至多对应一个还在用的账号 —— 同上，约束落在数据库这一层。
        # 部分索引的两层条件各有含义：
        #   qq <> '' —— v13 之前的存量账号这列是空串，「都是空」不算冲突；
        #   status <> 'closed' —— 注销的账号让出 QQ 号，主人换个账号还能绑回来。
        # 建失败（存量里已有重复）只记 error 不崩，与单号索引同一待遇：
        # 接口层的判重（注册 / 改资料）照常挡住新的重复，存量重复由运维清完
        # 之后下次启动自动补上；bot 侧按 QQ 找账号时遇到多行也会明确拒绝。
        _qq_index_ok = True
        try:
            cursor.execute('''
                CREATE UNIQUE INDEX IF NOT EXISTS idx_users_qq_live
                    ON users(qq) WHERE qq <> '' AND status <> 'closed'
            ''')
        except sqlite3.IntegrityError:
            _qq_index_ok = False
            #    与单号索引同一个标记（见那边）：版本号被按住时豁免「版本落后」
            #    触发的整库备份，别让每次重启都白多一个 .bak。
            cursor.execute("INSERT OR REPLACE INTO schema_meta (key, value) "
                           "VALUES ('unique_index_pending', '1')")
            logger.error('QQ 号唯一索引没建成：还有用中的账号共用同一个 QQ 号，'
                         '请先在账号管理里核对并改掉；本次仍会继续启动，'
                         '但「按 QQ 找账号」暂时不能保证唯一')
            logger.error('!!! 迁移未完成：QQ 号唯一索引未建成，版本号不会推进，下次启动仍会重试 !!!')

        # 工单（站内信）：tickets 是会话，ticket_messages 是会话里的消息。
        # user_read_time / admin_read_time 分别记录双方最后一次已读的时刻，
        # 未读数就是对方发的、且比我上次已读更晚的消息条数，天然支持多个管理员一起处理。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS tickets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                subject TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                last_reply_by INTEGER,
                user_read_time TIMESTAMP,
                admin_read_time TIMESTAMP,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS ticket_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                ticket_id INTEGER NOT NULL,
                sender_id INTEGER NOT NULL,
                sender_role TEXT NOT NULL,
                body TEXT NOT NULL,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_tickets_user ON tickets(user_id)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_ticket_msgs ON ticket_messages(ticket_id)')

        # 身份审核申请：学号不在名单上时的人工通道。
        #
        # 为什么不复用 tickets —— 工单是「已经登录进来的人和管理员对话」，
        # 而申请恰恰是**还没有账号的人**提的，user_id 这一列根本填不出来。
        # 硬塞进 tickets 就得把 NOT NULL 去掉，之后每个查工单的地方
        # 都要多问一句「这条有没有主人」，把两个不相干的场景缠在一起。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS audit_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                student_id TEXT NOT NULL,
                real_name TEXT NOT NULL,
                contact_type TEXT NOT NULL,
                contact TEXT NOT NULL,
                note TEXT,
                status TEXT NOT NULL DEFAULT 'pending',
                review_note TEXT,
                reviewed_by INTEGER,
                review_time TIMESTAMP,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        # 一个学号只留一条申请。约束写在数据库这一层而不是只靠接口里查一遍：
        # 「同一个学号反复提交」在索引这一层就不可能发生，接口哪次忘了判断也捅不穿。
        # 副作用是驳回后不能重申 —— 这是有意的，想让同一个人再申请，
        # 管理员直接把那条改成「已通过」即可，不需要真的重新走一遍流程。
        cursor.execute('''
            CREATE UNIQUE INDEX IF NOT EXISTS idx_audit_student_id
                ON audit_requests(student_id)
        ''')
        cursor.execute('''
            CREATE INDEX IF NOT EXISTS idx_audit_status ON audit_requests(status)
        ''')

        # 公告：同一时间只有一条 is_active=1，历史公告留着方便编辑或回滚。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS announcements (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL,
                font_family TEXT NOT NULL DEFAULT 'system',
                font_size INTEGER NOT NULL DEFAULT 15,
                font_color TEXT NOT NULL DEFAULT '#1f2328',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # 订单操作留痕：一条订单发生过什么、谁做的、从什么变成什么。
        #
        # 为什么不塞进 tickets —— 工单是**双向对话**（学生和管理员一来一回），
        # 而留痕是单向的流水，没有「谁在跟谁说话」这回事，也没人会去回它。
        # 混在一张表里，查工单的地方都要多问一句「这条是不是自动记的」。
        #
        # 为什么不复用 security 的日志文件 —— 那是文本日志，按天滚动、
        # 会被清理，而且靠正则去解析它才能拼出一单的历史，改一行日志格式就全断了。
        # 订单详情页要的是「稳定可查」，所以它得进库。
        #
        # actor_role 存的是动作发生当时的角色，不是外键 —— 见 log_order_event 的说明。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS order_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                actor_id INTEGER,
                actor_role TEXT,
                action TEXT NOT NULL,
                detail TEXT,
                to_status TEXT,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        # v15 -> v16 补列：老库的 order_logs 没有 to_status（全新库上面建表就带着它了）。
        # ⚠️ 位置必须在**建表语句之后**：这段代码比补齐表跑得早，ALTER 时会报
        # ambiguous「no such table: order_logs」—— 和 v12 那次「索引建在补列之前」同源，
        # 都是「先用了后出现的结构」。测试（test_history.py 全新库路径）当场抓到过一次。
        log_columns = {row[1] for row in cursor.execute('PRAGMA table_info(order_logs)').fetchall()}
        if 'to_status' not in log_columns:
            cursor.execute('ALTER TABLE order_logs ADD COLUMN to_status TEXT')
        # 详情页永远是「按订单号取这几条」，所以索引直接建在 order_id 上。
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_order_logs_order ON order_logs(order_id)')
        # 历史记录页按时间倒序翻页（并可限定时间范围），给它一条时间索引。
        # create_time 是这张表**本来就有**的列，所以这里建索引不存在
        # 「索引建在补列之前」那个坑（见 idx_orders_preset_group 的注释）。
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_order_logs_time ON order_logs(create_time)')

        # 预设打印服务：管理员维护的「一条服务」，学生下单时可以挑一条套用。
        #
        # v22 起它不再只是「一段描述」，而是**一份服务**：正文之外还可以带
        #   ① doc_file / doc_name —— 一份标准文档，学生能在线看（只看、不给下载）；
        #   ② price_item_id —— 绑一条价目项（这条服务用什么纸、什么工艺）；
        #   ③ preset_price —— 这条服务的定价（元/份），填了就不再按页数公式估。
        # 加这三样是因为「预设」原先只能描述要求，价格和纸还得学生自己再选一遍 ——
        # 而一条服务本来就说清了「这份东西怎么打、多少钱」，再让学生选一次
        # 只会出现「选的服务是胶装、纸却选了相纸」这种自相矛盾的组合。
        #
        # 要停用一种预设就 is_active = 0，不删 —— 老订单里存的虽然是文本快照，
        # 列表页还按 preset_id 反查它是不是还在，删掉只会让那一列永远显示「预设已删除」，
        # 而停用还能说清「这条停用了」。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS print_presets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                content TEXT NOT NULL,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                doc_file TEXT,
                doc_name TEXT,
                price_item_id INTEGER,
                preset_price REAL
            )
        ''')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_print_presets_active ON print_presets(is_active)'
        )
        # v22 的四列（老库补列）。
        # ⚠️ **必须排在上面那句 CREATE TABLE 之后** —— 全新库的建表语句里已经带着
        # 这四列，老库才需要 ALTER。挪到文件前面那段通用补列区里，全新库会对着
        # 还不存在的表 ALTER，init_database 当场挂 ——
        # 这是 v19（paper_types）、v20（user_prefs）、v21 各踩过一次的那个坑，
        # 而所有回归脚本跑的都是全新库，发现不了。判据：跑 check_old_db_upgrade.py。
        preset_columns = {row[1] for row in
                          cursor.execute('PRAGMA table_info(print_presets)').fetchall()}
        if 'doc_file' not in preset_columns:
            cursor.execute('ALTER TABLE print_presets ADD COLUMN doc_file TEXT')
        if 'doc_name' not in preset_columns:
            cursor.execute('ALTER TABLE print_presets ADD COLUMN doc_name TEXT')
        if 'price_item_id' not in preset_columns:
            cursor.execute('ALTER TABLE print_presets ADD COLUMN price_item_id INTEGER')
        if 'preset_price' not in preset_columns:
            cursor.execute('ALTER TABLE print_presets ADD COLUMN preset_price REAL')

        # 纸张类型：管理员自己加（A4 / A3 / 16K / 相纸……），不写死在代码里。
        #
        # name 带 COLLATE NOCASE：'A4' 和 'a4' 是同一张纸，让它们同时存在的话，
        # 打印员点开列表会看到两个看起来一模一样的选项，只能靠猜哪个是哪个。
        # 重复判在**应用层**（新建/改名时查一遍，包括已停用的），不建唯一索引 ——
        # 唯一索引会连已停用的记录一起挡住，于是「删了再建」和「停用了再建同名」
        # 都会失败，报出来的还是数据库层的 IntegrityError，用户完全看不懂。
        # 顺带一提，这里也不能用部分唯一索引：WHERE 里要写 is_active = 1，
        # 那表达出来的意思是「停用的可以叫同一个名字」，
        # 而我们要的恰恰是「名字整表唯一，跟启停无关」。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS paper_types (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL COLLATE NOCASE,
                remark TEXT,
                is_active INTEGER NOT NULL DEFAULT 1,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                price_delta REAL NOT NULL DEFAULT 0
            )
        ''')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_paper_types_active ON paper_types(is_active)')

        # v19：纸张类型的每页加价（A3 比 A4 贵就靠它）。
        # **必须排在上面那句 CREATE TABLE 之后** —— 放在文件前面的补列区里，
        # 全新库会对着还不存在的表 ALTER，init_database 当场挂掉（本轮真踩了一次）。
        # 默认 0 = 不加价，所以老库补完这一列之后，价格与升级前完全一致。
        paper_columns = {row[1] for row in
                         cursor.execute('PRAGMA table_info(paper_types)').fetchall()}
        if 'price_delta' not in paper_columns:
            cursor.execute(
                'ALTER TABLE paper_types ADD COLUMN price_delta REAL NOT NULL DEFAULT 0')

        # ---- v18：用户偏好（一对一挂在 users 上）----
        # 为什么单独一张表而不是往 users 上加列：偏好会长（通知开关、免打扰、默认参数、
        # 显示偏好…），塞进 users 会让「账号」这张核心表越来越像杂物间；
        # 而偏好天然可缺省 —— 没有行就是全默认，读取侧不必区分「没设过」和「设成默认」。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS user_prefs (
                user_id INTEGER PRIMARY KEY,
                notify_qq INTEGER NOT NULL DEFAULT 1,
                notify_mail INTEGER NOT NULL DEFAULT 1,
                quiet_from TEXT,
                quiet_to TEXT,
                default_color TEXT,
                default_duplex TEXT,
                default_copies INTEGER,
                default_paper_type_id INTEGER,
                default_price_item_id INTEGER,
                bot_hint_clicks INTEGER NOT NULL DEFAULT 0,
                hide_done_orders INTEGER NOT NULL DEFAULT 0,
                card_replies INTEGER NOT NULL DEFAULT 1,
                orders_page_size INTEGER,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # ---- v19：自动计价规则（全站一份，只有 id = 1 这一行）----
        # 为什么是表而不是 .env 里的常量：这套系数是**业务参数**，业主要能自己改，
        # 而且改完要立刻生效 —— 改 .env 意味着「上服务器改文件 + 重启」，
        # 那不是「管理员可以调整」，那是一次部署。
        # 只有一行（id 固定为 1，用 UPSERT 写）：这份规则是全局的，
        # 没有「每个管理员一份」的语义，允许插第二行只会多出一个说不清的状态 ——
        # 到底哪一行算数？所以主键写死 1，读的时候也只读 1。
        #
        # 存 REAL 而不是「分」的整数：和 orders.price 同一套口径（元、两位小数），
        # 中间多一次换算就多一处可能对不上的地方。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS price_rules (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                enabled INTEGER NOT NULL DEFAULT 1,
                base_fee REAL NOT NULL DEFAULT 0,
                min_price REAL NOT NULL DEFAULT 0,
                notes TEXT,
                updated_by INTEGER,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # ---- v20：价目表（一条 = 价目表上的一行）----
        # 「纸张 + 类型 + 单面价 + 双面价 + 备注」捆成**一条**，学生下单时直接选它。
        # 为什么不像 v19 那样分开成「纸张表 + 四档单价 + 纸张加价」：
        # 那是"先选纸、再选颜色单双面"的算法，而真实价目表根本不是那样算的 ——
        # A4 70g 的黑白 0.09、6寸相纸的彩色 1.0，**同一种纸配不同工艺是各自定价的**，
        # 用「基价 + 加价」去逼近只会得到一个谁也说不清的近似值
        # （业主给的那张价目表里，双面价甚至不是单面价的固定比例，还有整档「不支持双面」）。
        #
        # color 单独留一列（black / color）而不是从 kind 文本里猜：orders.color_type
        # 是既有列，订单台、邮件、数据卡、看板都在用它；让价目项直接给出这个枚举，
        # 那些展示链路就一行都不用改。
        # price_double 可空 = **不支持双面**（相纸那一档就是这样）——下单时双面选项
        # 会消失，而不是"选了才发现不行"。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS price_items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                paper TEXT NOT NULL,
                kind TEXT NOT NULL,
                color TEXT NOT NULL DEFAULT 'black',
                price_single REAL NOT NULL,
                price_double REAL,
                note TEXT,
                is_active INTEGER NOT NULL DEFAULT 1,
                sort_order INTEGER NOT NULL DEFAULT 0,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_price_items_active ON price_items(is_active)')

        # v20：用户偏好里的「默认纸张」换成「默认价目项」（纸张并进了价目表）。
        # 老列 default_paper_type_id **保留不动**：它存的是纸张 id，而价目项是另一张表，
        # 拿旧值去当价目项 id 会指到一条完全不相干的条目上（比清空更糟）。
        # 读的地方一律只读新列，老列就此退役。
        # ⚠️ 这一段**必须排在上面那句 CREATE TABLE user_prefs 之后** ——
        # 放在前面的通用补列区里，全新库会对着还不存在的表 ALTER，
        # init_database 当场挂（本轮又踩了一次：paper_types 那次是同一个坑）。
        pref_columns = {row[1] for row in
                        cursor.execute('PRAGMA table_info(user_prefs)').fetchall()}
        if 'default_price_item_id' not in pref_columns:
            cursor.execute('ALTER TABLE user_prefs ADD COLUMN default_price_item_id INTEGER')
        # v21：QQ 机器人引导被点掉几次（点满就永久收起）。
        # ⚠️ 同样必须排在**建表之后**（这一轮 user_prefs 与 paper_types 各栽过一次）。
        if 'bot_hint_clicks' not in pref_columns:
            cursor.execute(
                'ALTER TABLE user_prefs ADD COLUMN bot_hint_clicks INTEGER NOT NULL DEFAULT 0')

        # ---- v21：全站资产（QQ 机器人二维码 + v23 起的取件地点/时间）----
        # 单行表（主键写死 1）：这张表表达的是「这个站点的一件事是什么」，
        # 没有「多条」的语义。允许插第二行只会多出一个说不清的状态 —— 到底哪一行算数？
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS site_assets (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                bot_qr_file TEXT,
                pickup_place TEXT,
                pickup_hours TEXT,
                updated_by INTEGER,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # v23 补列。**必须排在上面那句 CREATE 之后**（v19/v20/v21 各踩过一次的那个坑：
        # 对全新库的表 ALTER 一个建表语句里已经带着的列，init_database 当场挂，
        # 而所有回归脚本跑的都是全新库，发现不了）。判据：check_old_db_upgrade.py。
        asset_columns = {row[1] for row in
                         cursor.execute('PRAGMA table_info(site_assets)').fetchall()}
        if 'pickup_place' not in asset_columns:
            cursor.execute('ALTER TABLE site_assets ADD COLUMN pickup_place TEXT')
        if 'pickup_hours' not in asset_columns:
            cursor.execute('ALTER TABLE site_assets ADD COLUMN pickup_hours TEXT')

        # ---- v24：密码找回（QQ 邮箱验证码）----
        # 为什么要单独一张表、而不是往 users 上加两列：
        #   ① 一次找回是**一条有生命周期的事件**（发了什么码、试了几次、用掉没有、
        #      什么时候过期），而 users 那一行只该放「当前状态」；
        #   ② 失败/过期/被换新的那些记录要留着给安全审计看，放 users 上会被覆盖掉；
        #   ③ 一个账号可以有多次找回（上次没收到、重新发一次），一对多只能在独立表里。
        # 只存**哈希**：验证码只有 6 位，明文落库等于「拿到库就能重置任何人的密码」。
        # attempts 计错误次数（到上限这条记录作废，必须重新申请）—— 它挡的是
        # 「6 位数一共 100 万种，慢慢试」这件事，而不是挡人正常输错一次。
        # used 是一次性标记：重置成功后立刻置 1，同一个码不能再用第二次。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS password_resets (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                code_hash TEXT NOT NULL,
                expire_time TIMESTAMP NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                used INTEGER NOT NULL DEFAULT 0,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                request_ip TEXT
            )
        ''')
        # 按账号找「最近一条还有效的」是每次提交验证码都要跑的查询；
        # 按时间清理过期行（惰性）也要扫这一列。
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_password_resets_user '
            'ON password_resets(user_id, create_time)'
        )

        # ---- v27：打印机实体与逐台下发明细 ----
        # 打印机从 .env 升级为数据库实体（管理员在「打印选项」页增删改启停，
        # 有两台、每单手选）。host/mode/port/ipp_path 是**运行时可改**的配置，
        # 下发时以库里最新值为准 —— 网页上改完地址，下一次下发就生效，不用重启。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS printers (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL COLLATE NOCASE,
                host TEXT NOT NULL,
                mode TEXT NOT NULL DEFAULT 'ipp',
                port INTEGER NOT NULL DEFAULT 0,
                ipp_path TEXT NOT NULL DEFAULT '/ipp/print',
                is_active INTEGER NOT NULL DEFAULT 1,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                update_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_printers_active ON printers(is_active)')

        # 逐台逐次下发明细。两台并行后，orders 那三列凭证只装得下「最近一次」，
        # 「这单在黑白机上发过、在彩机上没发过」这类问题只有这张表答得出。
        # printer_name 存**快照**（照 preset_content 的哲学）：打印机被删除后，
        # 历史行里的名字仍读得出来，不跟着 printers 表一起消失。
        # 参数四列是**下发当时的参数快照** —— 订单参数事后能被改，这张表要能
        # 回答「那一次是按什么参数送出去的」。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS print_jobs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_id INTEGER NOT NULL,
                printer_id INTEGER,
                printer_name TEXT,
                job_id TEXT,
                sent_time TIMESTAMP,
                error TEXT,
                color_type TEXT,
                duplex TEXT,
                copies INTEGER,
                paper_name TEXT,
                actor_id INTEGER,
                actor_role TEXT,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_print_jobs_order ON print_jobs(order_id, create_time)'
        )

        # ---- v28：抽奖 ----
        # 一期活动一张 lotteries 行。**v30 起一期可以放多个奖品**，奖品各自的
        # 名称/份数/结余/配图搬到 lottery_prizes（见下面那段建表）；
        # 活动本身只剩「什么时候开、什么条件可参与」。老库上那四列 prize_* 由
        # _migrate_lottery_prizes 搬走并从表里拆掉 —— 留着就是第二份会漂移的真相。
        # draw_at/archive_at 与全库一致存 UTC 字符串；「可见与否」的比较都用它，
        # 不在库里存本地时间（展示层统一 datetime(col,'localtime') 转换）。
        # status 三态：open（可参与）→ drawn（已开奖）→ archived（归档隐藏）。
        # **v30 起 open/drawn 可以同时有多个**：学生端列出全部在架的活动，
        # 进哪一期由他自己点。原先那条 idx_lotteries_live 唯一索引就是为
        # 「只能有一期」建的，v30 把它拆掉（迁移里 DROP）。
        # audience 是参与资格口径：pickup=近 30 天取件成功（默认），all=登录即可。
        # 口径的判据在 routes/lottery.py，库里只存这个名字，不存「谁有资格」的
        # 结果 —— 资格在加入时快照进 lottery_entries，事后改口径不追溯。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS lotteries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                audience TEXT NOT NULL DEFAULT 'pickup',
                draw_at TIMESTAMP NOT NULL,
                archive_at TIMESTAMP,
                status TEXT NOT NULL DEFAULT 'open',
                drawn_at TIMESTAMP,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_lotteries_status ON lotteries(status, id)'
        )

        # 奖品：一期 N 行，sort_order 决定开奖与展示顺序（一等奖在前）。
        # 份数是**这一档自己的总份数（含 carry_in）**：管理员在表单里改的就是
        # 这个数，结余只是它的一部分，拆开存反而对不上账。
        # carry_in 在建这一期的那一刻定格存档 —— 之后改奖品名也不重算，
        # 「这档奖品是从多少结余起跑的」要能对账（口径见 routes/lottery.py）。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS lottery_prizes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lottery_id INTEGER NOT NULL,
                prize_name TEXT NOT NULL,
                prize_quantity INTEGER NOT NULL,
                carry_in INTEGER NOT NULL DEFAULT 0,
                prize_image_file TEXT,
                sort_order INTEGER NOT NULL DEFAULT 0,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        cursor.execute(
            'CREATE INDEX IF NOT EXISTS idx_lottery_prizes_lottery '
            'ON lottery_prizes(lottery_id, sort_order, id)'
        )

        # 参与记录。(lottery_id, user_id) 唯一索引就是「一人一期一票」本身：
        # 并发下两个 POST 同时过校验，也只插得进一行（另一个 IntegrityError）。
        # win_prize_id 指向中到的那一档奖品，NULL = 没中。**一人一期至多中一个奖**
        # 由开奖算法保证（见 lottery_worker._draw_one：抽走的人从池子里移除），
        # 落库形态就是这一列单值 —— 用一张「中奖记录表」反而允许写出
        # 「同一个人在同一期里中两档」这种算法不允许出现的状态。
        # notify_time/notify_error 是中奖邮件的凭证列 —— 与 claim_alert_time /
        # ready_notify_time 同一哲学：状态在库里，不在内存，重启不重发。
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS lottery_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lottery_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                win_prize_id INTEGER,
                notify_time TIMESTAMP,
                notify_error TEXT
            )
        ''')
        cursor.execute(
            'CREATE UNIQUE INDEX IF NOT EXISTS idx_lottery_entries_user '
            'ON lottery_entries(lottery_id, user_id)'
        )
        #    ⚠️ 这条索引指向 win_prize_id，而**老库的 entries 此刻还没有那一列**
        #    （补列在下面 _migrate_lottery_prizes 里做 —— 它必须在建表之后）。
        #    不判列就建索引，老库一升级当场 `no such column: win_prize_id`，
        #    整个 init_database 挂掉（这正是本文件反复记着的「索引建在补列之前」）。
        #    老库跳过即可：迁移末尾会用新结构重建这张表并建同一条索引。
        if 'win_prize_id' in _table_columns(cursor, 'lottery_entries'):
            cursor.execute(
                'CREATE INDEX IF NOT EXISTS idx_lottery_entries_lottery '
                'ON lottery_entries(lottery_id, win_prize_id)'
            )

        # ⚠️ 数据迁移必须排在**所有建表与补列之后**：v17 要把 order_logs.to_status 里的
        # 旧状态值改掉，而老库的这列是上面那段 v16 ALTER 才补上的 —— 挪到前面去，
        # 老库当场 `no such column: to_status`，**整个 init_database 挂掉**，
        # 于是补列、建索引、写版本号一个都执行不到（老库升级脚本一次报出十几条 FAIL）。
        # 这与 v12「索引建在补列之前」、v16「ALTER 在建表之前」是同一类坑的第三种：
        # **用结构的语句，必须排在产生该结构的语句之后**。
        _migrate_ready_status_wording(cursor, current_version)

        # v20 的价目表迁移。**必须排在 price_items / price_rules 建表之后**，
        # 而且它会重建 price_rules（理由见函数自己的注释）。
        _migrate_price_table(cursor, current_version)

        # 同一条纪律：它读写的是上面那段 v19 才补出来的 orders.source，
        # 排在补列之前就是老库升级当场挂（见上面那段注释）。
        _migrate_bot_remark_cleanup(cursor, current_version)

        # v23 的 order_files 已在上面建好；这里只负责把老单搬进去。
        # 位置无所谓（只读 orders、写自己的新表），跟着其它迁移排在最后，
        # 免得又出现「用结构的语句排在产生结构的语句之前」那一类坑。
        _migrate_order_files_backfill(cursor, current_version)
        _migrate_ready_at(cursor, current_version)

        # v29：先补 audience 列，再让 v30 重建 lotteries 时能 SELECT 它。
        #      **顺序反了就是 2026-12-01 那次事故**：v30 里那句
        #      `SELECT id, audience, ... FROM lotteries_v29` 在 schema 28 的老库上
        #      当场 `no such column: audience`，init_database 抛出去、网页服务起不来 ——
        #      而备份早就做好了，日志看起来一切正常，只差这一句 ALTER。
        _migrate_lottery_audience(cursor, current_version)

        # v30：奖品拆表。必须排在 lottery_prizes / lottery_entries 建成之后
        # （它在两张表之间搬数据、还要给 entries 补 win_prize_id），理由同上那段。
        _migrate_lottery_prizes(cursor, current_version)

        if _pickup_index_ok and _qq_index_ok:
            cursor.execute(
                "INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('schema_version', ?)",
                (SCHEMA_VERSION,),
            )
            #    两个索引都建成了，把「被按住」的标记清掉 —— 不清的话，
            #    _schema_work_pending 会一直把「版本落后」从备份判据里豁免掉，
            #    以后真有结构要改时那次备份反而被它吃掉。
            cursor.execute("DELETE FROM schema_meta WHERE key = 'unique_index_pending'")
        else:
            logger.error('存在未建成的唯一索引，本次不推进版本号（迁移未完成）')
        conn.commit()



def _backfill_admin_student_id(conn, row, configured_student_id):
    """给老部署的内置管理账号补上学号 —— 登录方式改了，老账号得跟着走。

    为什么要在启动时自动补：升级前内置账号的学号允许留空，而空学号的账号
    在新的登录方式（学号 + 密码）下永远登不进去。管理账号又恰恰是唯一
    能把人救出来的那个入口，不能让它停在「代码升级完了、人却进不去」的状态里。

    配置里有就补上；没有就只记一条 error，不抛异常 —— 抛了会让生产环境起不来，
    而这里只是「有个字段没填」，为它停掉整个服务不划算。
    """
    if (row['student_id'] or '').strip():
        return  # 已经有学号，不用管
    if not configured_student_id:
        logger.error('内置管理账号 #%s 没有学号，而登录方式是「学号 + 密码」，它会登不进去。'
                     '请在 .env 里补上 SUPER_ADMIN_STUDENT_ID', row['id'])
        return
    try:
        conn.execute('UPDATE users SET student_id = ? WHERE id = ?',
                     (configured_student_id, row['id']))
        conn.commit()
    except sqlite3.IntegrityError:
        # 这个学号已经被某个真人注册占掉了。该给谁用是人的决定，不能让程序猜。
        logger.error('内置管理账号 #%s 补学号失败：学号「%s」已被别的账号占用，'
                     '请换一个 SUPER_ADMIN_STUDENT_ID', row['id'], configured_student_id)
        return
    logger.info('内置管理账号 #%s 已补齐学号 %s（登录改用学号后必须得有）',
                row['id'], configured_student_id)



def seed_super_admin():
    """按配置创建内置管理账号，同昵称已存在就跳过，可以放心重复执行。

    判断的是昵称有没有被占用，不是系统里有没有这个角色的账号。
    这个区别很关键：后者会让新配的昵称被已有账号挡住、永远建不出来，
    想换账号只能手工改数据库。改成按昵称判断之后，新增配置就自动补建，
    重复启动也不会重复创建（幂等）。
    """
    # 昵称是登录名，必须非空；姓名/学号/宿舍可以留空（数据库里存空字符串）。
    # student_id 上有部分唯一索引，空字符串也算一个值，
    # 所以多个内置账号不能同时留空学号，第二个会撞唯一约束，日志里会提示。
    # 姓名已经放开唯一（重名太常见），留空不会互相冲突。
    nickname = os.getenv('SUPER_ADMIN_NICKNAME', 'superadmin').strip() or 'superadmin'
    real_name = os.getenv('SUPER_ADMIN_REALNAME', '').strip()
    student_id = os.getenv('SUPER_ADMIN_STUDENT_ID', '').strip()
    dorm = os.getenv('SUPER_ADMIN_DORM', '').strip()
    password = os.getenv('SUPER_ADMIN_PASSWORD', '').strip()

    with db_conn() as conn:
        # 账号已经在了就直接返回。这一步必须排在检查密码之前：
        # 密码只在「第一次建这个账号」时用得上，老部署重启时不该因为
        # 后来把 SUPER_ADMIN_PASSWORD 删了、或者改短了而起不来。
        existing = conn.execute(
            'SELECT id, student_id FROM users WHERE nickname = ? COLLATE NOCASE',
            (nickname,)).fetchone()
        if existing is not None:
            _backfill_admin_student_id(conn, existing, student_id)
            return
        if not student_id:
            # 登录改成「学号 + 密码」之后，没有学号的账号等于进不去，
            # 而这是系统里唯一的初始管理入口 —— 登不进去就没人能再进来补救了。
            # 后果和「超管密码没配」一样是把自己锁在门外，所以同样在启动时中止。
            raise SystemExit(
                '\n[启动中止] 内置管理账号「%s」还不存在，而且没有配置 SUPER_ADMIN_STUDENT_ID。\n'
                '  登录方式是「学号 + 密码」，没有学号的账号无法登录，因此拒绝启动。\n'
                '  请在 .env 里补上：SUPER_ADMIN_STUDENT_ID=<这个账号的登录学号>\n'
                '  （任意 4-20 位数字即可，它只是这个管理账号的登录名。）\n' % nickname)
        if len(password) < 8:
            # 以前这里是配置缺失时随机生成一个，再把明文写进日志。
            # 那等于把一个能用的管理员口令存进了日志文件，而日志恰恰是
            # 最容易被整包拷走、发给别人排错的东西；看日志的人多半不知道
            # 自己手里拿的是一把钥匙，账号就这么失守了。
            #
            # 改成拒绝启动：出问题的是部署这一步，就让它在启动时显形，
            # 而不是把秘密留在没人会去看的地方，然后当作没事发生。
            raise SystemExit(
                '\n[启动中止] 内置管理账号「%s」还不存在，而且没有可用的 SUPER_ADMIN_PASSWORD。\n'
                '  首次启动必须显式设置初始密码（至少 8 位），否则拒绝启动 ——\n'
                '  这是为了避免把管理员密码写进日志文件。\n'
                '  请在 .env 里补上：SUPER_ADMIN_PASSWORD=<你的初始密码>\n' % nickname)
        password_hash, password_enc = make_password_records(password)
        try:
            cursor = conn.execute('''
                INSERT INTO users (nickname, real_name, student_id, dorm, password_hash, password_enc, role)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            ''', (nickname, real_name, student_id, dorm, password_hash, password_enc, ROLE_SUPER))
            conn.commit()
            # 账号创建必须留痕：这是系统自己建出来的第一个账号，
            # 谁、什么时候出现的，翻日志就能对上。
            logger.info('已创建内置管理账号 #%s：昵称=%s 姓名=%s 学号=%s',
                        cursor.lastrowid, nickname, real_name or '(空)', student_id or '(空)')
            audit_action('create_builtin_admin', '系统初始化时创建内置管理账号 #%s/%s' % (cursor.lastrowid, nickname))
        except sqlite3.IntegrityError:
            logger.error('内置管理账号创建失败：昵称「%s」/ 学号「%s」已被占用，'
                         '请修改 .env 中的 SUPER_ADMIN_* 配置（昵称和学号都是唯一字段，'
                         '多个账号不能同时留空学号）', nickname, student_id)
