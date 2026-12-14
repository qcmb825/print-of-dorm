"""config.py —— 环境变量加载、日志搭建与全部配置常量。最底层的叶子模块，不依赖任何本项目其它模块。"""

import os
import re
import sys
import errno
import logging
import secrets
from cryptography.fernet import Fernet
from logging.handlers import RotatingFileHandler
from pathlib import Path


# 环境变量：从 .env 读取，系统里已经存在的优先
def load_env_file(env_file='.env'):
    """把 .env 里的配置读进 os.environ，已经存在的系统环境变量不覆盖（方便在服务器上覆盖）。

    支持 # 注释、空行、export KEY=VALUE 和带引号的值。
    """
    path = Path(env_file)
    if not path.is_absolute():
        path = Path(__file__).resolve().parent / env_file
    if not path.is_file():
        return
    for raw_line in path.read_text(encoding='utf-8-sig').splitlines():
        line = raw_line.strip()
        if not line or line.startswith('#') or '=' not in line:
            continue
        if line.startswith('export '):
            line = line[len('export '):].strip()
        key, _, value = line.partition('=')
        key, value = key.strip(), value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in ('"', "'"):
            value = value[1:-1]
        if key:
            os.environ.setdefault(key, value)



load_env_file()


BOT_TOKEN = os.getenv('BOT_TOKEN', '').strip()



def env_bool(name, default=False):
    """true/1/yes/on 都当成 True。"""
    return os.getenv(name, str(default)).strip().lower() in ('1', 'true', 'yes', 'on')



# env_int 解析失败时攒下的告警，等日志通道建好之后再补进日志文件。
#
# 为什么不就地记日志：env_int 在本模块很靠前的位置就被调用（LOG_MAX_BYTES、
# LOG_BACKUP_COUNT 那两行），那时下面的 logger 还没建出来，直接引它是 NameError，
# 而这一崩是在模块加载阶段，整个服务都起不来 —— 一个「提醒你配置写错了」的功能
# 反倒成了最严重的那个故障。
_env_int_warnings = []


def _warn_env_int(name, raw, default, kind='整数'):
    """报告某个数值型环境变量没解析成功。

    这类问题（PORT=808O 把零敲成字母 O、LOGIN_MAX_FAILS= 留空、顺手写了 '5次'）
    以前是完全无声的：程序拿着默认值继续跑，看起来一切正常，只是行为和人想的不一样。
    等到有人来问「为什么改了 PORT 没生效」时，现场已经什么都不剩了，所以必须留一句话。

    默认值也一并报出来，是因为「回退到了什么」才是真正需要知道的那半个信息：
    只说「PORT 不合法」，看日志的人还是不知道服务实际听在哪个端口上。
    """
    message = ('环境变量 %s 的值 %r 解析不成%s，已回退到默认值 %s（请检查 .env：'
               '常见是把数字 0 写成了字母 O、带了单位，或者值整个留空了）'
               % (name, raw, kind, default))
    target = globals().get('logger')  # 见上面那段说明：这里可能还没有日志对象
    if target is not None:
        target.warning(message)
        return
    _env_int_warnings.append(message)
    # 这一句跑在下面那个「把 stdout/stderr 转成 UTF-8」的循环之前，极少数终端编码
    # 容不下中文，会直接抛 UnicodeEncodeError。这里是配置解析路径，警告打不出来没关系，
    # 但绝不能因为打不出来就把服务拦在启动阶段 —— 那就成了「提醒你配置错了」比配置错本身还严重。
    try:
        print(message, file=sys.stderr)
    except (UnicodeEncodeError, OSError, ValueError):
        pass


def env_int(name, default):
    """读整数型环境变量，值不合法就用默认值，并留一条 warning。"""
    try:
        return int(os.getenv(name, str(default)).strip())
    except (TypeError, ValueError):
        _warn_env_int(name, os.getenv(name), default)
        return default



def env_float(name, default):
    """读浮点型环境变量，值不合法就用默认值，并留一条 warning。

    单独开一个是因为**金额类配置真的会写小数**：`PRESET_PRICE_MAX=99.5`
    走 env_int 时 `int('99.5')` 直接抛 ValueError，整条配置被回退成默认的 999 ——
    「我把上限调小了，线上却还是 999」，而计费类配置对不上账是很难反过来查的。
    与 env_int 一样，未设置时按默认值解析（不报警），设置成空串才报警。
    """
    try:
        return float(os.getenv(name, str(default)).strip())
    except (TypeError, ValueError):
        _warn_env_int(name, os.getenv(name), default, kind='数字')
        # 回退值也转成 float：否则「默认值走到这里」会得到 int，
        # 同一个常量时而 int 时而 float，调用方一写 isinstance 就会踩到。
        return float(default)



# 项目根目录：所有相对路径配置都以它为基准。
# 这里刻意用 __file__ 而不是 os.getcwd()。本项目要求从项目根启动，但「要求」不是「保证」——
# 计划任务、IDE 调试配置、被别的进程 import 时，CWD 可能是任何地方，
# 而同一个 './print_files' 在不同 CWD 下会指向不同目录，症状是「订单记录在，文件却找不到」。
BASE_DIR = os.path.dirname(os.path.abspath(__file__))



def resolve_path(value, base=BASE_DIR):
    """把配置里的路径统一成绝对路径：相对路径按 base（默认项目根）解析。

    调用方负责保证 value 非空（空值会解析成 base 本身）。
    """
    value = (value or '').strip()
    if not os.path.isabs(value):
        value = os.path.join(base, value)
    return os.path.normpath(value)



# 日志
# 控制台给人看，文件留给事后排查，按大小轮转，不会撑爆磁盘。
# 业务 / 访问 / 安全各写一个文件，出事时直接看对应的那个；
# 全混在一起的话，海量请求日志会把关键的安全告警淹掉。
# 控制台强制走 UTF-8，Windows 默认 GBK，中文日志会乱码。
# 访问日志分级：5xx=ERROR、4xx=WARNING、写操作=INFO、只读成功=DEBUG。
# 页面每 10 秒自动刷一次订单，全都按 INFO 记会把日志刷爆。
LOG_LEVEL_NAME = os.getenv('LOG_LEVEL', 'INFO').strip().upper()

LOG_LEVEL = getattr(logging, LOG_LEVEL_NAME, logging.INFO)

# 拼错（LOG_LEVEL=INF0、顺手写成 INFOO）时上面那行会**静默**回退 INFO ——
# 这是最难自查的一类配置问题：排查时以为 DEBUG 一直开着，实际只收到 INFO，
# 关键的那几行根本没被写下来。这里先只做判定，真正的 warning 要等下面
# logger 建出来才发得出（本模块前段引 logger 是 NameError，见 _warn_env_int 的说明）。
# 判据用白名单而不是 hasattr(logging, ...)：logging 里还有 getLogger、Formatter 这些
# 同名可读写属性，用 getattr 的返回值去猜「拼对了没有」是猜不准的。
_LOG_LEVEL_NAMES = ('CRITICAL', 'FATAL', 'ERROR', 'WARNING', 'WARN', 'INFO', 'DEBUG', 'NOTSET')

# ---- 运行期数据的**唯一根目录** --------------------------------------------
# 这里定的是一条部署纪律：**所有会变的东西都住在这一个目录下** ——
# 主库、学生名单库、上传的打印件、收款码、机器人二维码、日志、迁移前的 .bak 备份。
# 于是「换服务器」就是把这个目录整个拷过去，而不是去五六个地方各找一遍。
#
# 这条纪律不是凭空写的：曾经上传件被指到 D:/print/print_files/、日志留在项目根 logs/，
# 结果拷了 data/ 过去，订单记录都在、**文件全找不到** —— 而 orders.file_path 存的是
# 绝对路径，换台机器就是另一套前缀，这种错要等学生点下载才暴露出来。
#
# 想放到数据盘（推荐）就在 .env 里只改这一处：DATA_DIR=D:/print-service-data
# 下面每一项都从它派生。单独覆盖某一项仍然有效 —— 迁移期间新旧目录并存时会用到。
DATA_DIR = resolve_path(os.getenv('DATA_DIR', '').strip() or 'data')

os.makedirs(DATA_DIR, exist_ok=True)


# 日志也住进 DATA_DIR。它同样是「运行期长出来的东西」，而且是排查线上问题时要一起带走的那份：
# 客户让你「把数据发过来看看」时，日志和数据分在两个地方，总有人漏掉一个。
# 注意这一段必须排在 DATA_DIR 之后 —— 反过来写就是 NameError，起不来。
LOG_DIR = resolve_path(
    os.getenv('LOG_DIR', '').strip() or os.path.join(DATA_DIR, 'logs')
)

LOG_FILE = os.getenv('LOG_FILE', 'app.log').strip() or 'app.log'

LOG_MAX_BYTES = max(64 * 1024, env_int('LOG_MAX_BYTES', 5 * 1024 * 1024))

LOG_BACKUP_COUNT = max(0, env_int('LOG_BACKUP_COUNT', 10))

LOG_TO_CONSOLE = env_bool('LOG_CONSOLE', True)

LOG_ACCESS = env_bool('LOG_ACCESS', True)


LOG_FORMAT = '%(asctime)s.%(msecs)03d [%(levelname)s] %(name)s %(message)s'

LOG_DATEFMT = '%Y-%m-%d %H:%M:%S'


os.makedirs(LOG_DIR, exist_ok=True)


# 控制台转成 UTF-8，不然 Windows 下中文日志是乱码
for _stream in (sys.stdout, sys.stderr):
    try:
        _stream.reconfigure(encoding='utf-8', errors='replace')
    except (AttributeError, ValueError, OSError):
        pass



def _log_formatter():
    return logging.Formatter(LOG_FORMAT, LOG_DATEFMT)



def _console_handler():
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(_log_formatter())
    return handler



def _file_handler(filename, level=logging.NOTSET):
    """按大小轮转：写满 LOG_MAX_BYTES 就换下一个，最多留 LOG_BACKUP_COUNT 个备份。"""
    handler = RotatingFileHandler(
        os.path.join(LOG_DIR, filename),
        maxBytes=LOG_MAX_BYTES,
        backupCount=LOG_BACKUP_COUNT,
        encoding='utf-8',
    )
    handler.setFormatter(_log_formatter())
    if level:
        handler.setLevel(level)
    return handler



def _setup_logger(name, filename, level=None):
    """建一条独立的日志通道：写自己的文件（可选带上控制台），不向 root 传播，避免重复输出。"""
    target = logging.getLogger(name)
    target.setLevel(level or LOG_LEVEL)
    target.propagate = False
    target.handlers.clear()
    target.addHandler(_file_handler(filename))
    if LOG_TO_CONSOLE:
        target.addHandler(_console_handler())
    return target



# 业务日志：注册、登录、下单、接单、改状态、后台管理
logger = _setup_logger('print_service', LOG_FILE)

# 到这里才报 LOG_LEVEL 拼错（原因见上面 _LOG_LEVEL_NAMES 那段）。
# 用 warning 而不是 error：服务照常能跑，只是收的日志比预想的少。
if LOG_LEVEL_NAME not in _LOG_LEVEL_NAMES:
    logger.warning('LOG_LEVEL=%s 不是有效值，只认 %s，已按 INFO 处理',
                   LOG_LEVEL_NAME, ' / '.join(_LOG_LEVEL_NAMES))

# 访问日志：每个请求一行，含方法、路径、状态、耗时、来源 IP、账号
access_logger = _setup_logger('print_service.access', 'access.log')

# 安全日志：登录爆破、CSRF 拦截、越权、路径穿越、明文密码被查看
security_logger = _setup_logger('print_service.security', 'security.log')


# root 兜底，别把框架和第三方库的日志（waitress 警告、werkzeug 启动横幅）丢了
_root_logger = logging.getLogger()

_root_logger.setLevel(LOG_LEVEL)

_root_logger.handlers.clear()

_root_logger.addHandler(_file_handler('other.log', level=logging.WARNING))

if LOG_TO_CONSOLE:
    _root_logger.addHandler(_console_handler())


# 把 logger 建好之前攒下的那批告警补进日志文件（控制台当时已经打过一句了）。
# 只写在控制台是不行的：.env 写错这件事最常见的暴露方式是「事后翻日志对不上」，
# 而控制台那段滚屏早就没了。
for _message in _env_int_warnings:
    logger.warning('%s', _message)

_env_int_warnings.clear()



class _DropWerkzeugRequestLines(logging.Filter):
    """过滤掉 werkzeug 自带的一请求一行日志。

    它们一定以双引号开头（比如 "GET /hello HTTP/1.1" 200 -），启动横幅（* Running on ...）不受影响。
    字段更全的访问日志我们已经记了，留着它只是重复刷屏。
    """

    def filter(self, record):
        return not record.getMessage().lstrip().startswith('"')



logging.getLogger('werkzeug').addFilter(_DropWerkzeugRequestLines())


# 主数据库路径。默认落在 DATA_DIR 下，也可以用环境变量另行指路（迁移时用得上）。
# 它是「一个目录装全部」这套里的核心一份：账号、订单、留痕、工单全在这个库里。
DATABASE_PATH = resolve_path(
    os.getenv('DATABASE_PATH', '').strip() or os.path.join(DATA_DIR, 'print_service.db')
)


# 学生身份名单库（学号 -> 姓名），注册时按学号查它校验身份。
# 为什么不并进主库：主库是本站自己的业务数据，名单是从校外系统整份导入的**别人的数据**，
# 两者生命周期完全不同 —— 换届时名单要整份换掉，主库一条都不能动。
# 代价是没法 JOIN，但校验只需要「按学号查一行」，用不上跨库查询。
ROSTER_DB_PATH = resolve_path(
    os.getenv('ROSTER_DB_PATH', '').strip() or os.path.join(DATA_DIR, 'roster.db')
)


# 上传文件保存路径，目录不存在会自动创建。
# 默认落在 data/uploads 下，但建议在 .env 里指到数据盘：
# 学生上传的是待打印文件，和数据库一样属于运行期数据，混在源码目录里不合适。
# 相对路径按项目根解析（和 DATABASE_PATH 一套规则），不受启动目录影响。
UPLOAD_FOLDER = resolve_path(
    os.getenv('UPLOAD_FOLDER', '').strip() or os.path.join(DATA_DIR, 'uploads')
)

os.makedirs(UPLOAD_FOLDER, exist_ok=True)


# ---- 收款码（每个管理员一份）----
# 取件通知邮件里要带上收款码，让学生当场扫码付款。而**收款的人不一样**：
# 谁接的单谁收钱，所以每个人的码必须分开存，不能全站共用一张 ——
# 共用一张的话，A 接单、钱进 B 的账户，对账时谁也说不清这笔是谁的。
#
# 为什么单独开一个子目录而不是塞进 UPLOAD_FOLDER：
# 那个目录装的是订单附件，生命周期跟着订单走（撤回订单会删文件、清理备份会整目录处理）。
# 收款码是长期资产，混进去早晚被顺手清掉，而且是**静默**清掉 ——
# 邮件里那张图会变成一块空白，没人会注意到。
PAY_QR_FOLDER = resolve_path(
    os.getenv('PAY_QR_FOLDER', '').strip() or os.path.join(DATA_DIR, 'pay_qr')
)

os.makedirs(PAY_QR_FOLDER, exist_ok=True)


# 只收这几种图片。收款码是给人扫的，转成 webp 或者收 PDF 都会让部分手机扫不出来，
# 所以不做格式转换、也不放宽白名单。
# 这一份是**唯一的一份**：机器人二维码（BOT_QR_EXTENSIONS）直接引用它。
# 两处各写一遍同样的三元组时，改一处忘了另一处不会报错，只会出现
# 「收款码能传 webp、机器人码不能」这种没人说得清为什么的差别。
PAY_QR_EXTENSIONS = ('png', 'jpg', 'jpeg')

# 单张收款码大小上限。它是一张手机截图，正常几百 KB；给到 2MB 已经绰绰有余，
# 而这个上限直接决定邮件附件大小 —— 邮件里还有正文，别把学生的收件箱顶爆。
PAY_QR_MAX_BYTES = max(64 * 1024, env_int('PAY_QR_MAX_BYTES', 2 * 1024 * 1024))


# ---- QQ 机器人引导（悬浮窗 + 二维码）--------------------------------------
# 引导挂在两端外壳上（登录页也有一份），点「关闭」累计到 BOT_HINT_MAX_CLICKS 次
# 就永久不再出现，并提示用户「已收进设置页」—— 那里能重新打开。
# 下限 1：填 0 或负数的话「关闭」一次就永久收起，等于把引导彻底关掉，
# 而这件事没有任何日志会提示 —— 与别的数值常量一样在这里夹住。
BOT_HINT_MAX_CLICKS = max(1, env_int('BOT_HINT_MAX_CLICKS', 3))

# QQ 机器人二维码（**全站一张**，由超管上传；不是每人一张，所以没走 users 表）。
# 与收款码同一个套路：库里存**文件名**，目录由这里决定 —— 换盘或改目录名只要改配置，
# 存绝对路径的话改配置那一刻全站的二维码会静默失联。
ASSET_FOLDER = resolve_path(
    os.getenv('ASSET_FOLDER', '').strip() or os.path.join(DATA_DIR, 'assets')
)

os.makedirs(ASSET_FOLDER, exist_ok=True)

# 只收这几种图片：二维码是给人扫的，转成 webp 或收 PDF 都会让部分手机扫不出来。
# 直接引用收款码那一份（同一个判据、同一组类型）。两个名字都留着，
# 是为了不动调用方 —— 但**取值只有一个出处**，免得哪天放宽白名单只改了一处。
BOT_QR_EXTENSIONS = PAY_QR_EXTENSIONS

# 二维码上限（比收款码宽一点：有些截图工具直接出 2-4MB 的 PNG）
BOT_QR_MAX_BYTES = max(64 * 1024, env_int('BOT_QR_MAX_BYTES', 4 * 1024 * 1024))


# ---- 预设打印服务的附带文档（2026-09-24 加）--------------------------------
# 一条打印服务可以带一份「标准文档」：学生下单时能**在线看**它长什么样
# （比如「这份表就是照着打的」），而不是靠正文里那句描述去猜。
#
# 与二维码同一个套路：库里存**文件名**，目录由这里决定 —— 换盘或改目录名只改配置。
# 为什么单开一个目录、不塞进 UPLOAD_FOLDER：那个目录装的是订单附件，生命周期跟着
# 订单走（撤回订单会删文件、运维清理整目录扫的就是它）。预设文档是长期资产，
# 混进去早晚被顺手清掉，而且是**静默**清掉 —— 学生打开预览只会看到一块空白。
PRESET_DOC_FOLDER = resolve_path(
    os.getenv('PRESET_DOC_FOLDER', '').strip() or os.path.join(DATA_DIR, 'preset_docs')
)

os.makedirs(PRESET_DOC_FOLDER, exist_ok=True)

# 只收这三种，判据是**浏览器能不能原样渲染出来**。
# docx / doc 明确不收：网页里没有版式引擎，把它转成文本再预览，学生看到的
# 排版和真正打出来的不是一回事 —— 而这一屏的用途恰恰是「看一眼长什么样」，
# 给一份会骗人的预览比不给更糟。管理员要提供 Word 模板，先导出成 PDF。
PRESET_DOC_EXTENSIONS = ('pdf', 'jpg', 'jpeg', 'png')

# 单份预设文档的上限。它是**模板**（一页表格、一份样张），不是学生作业，
# 20MB 已经远超正常用量；上限直接决定学生点「预览」时要等多久。
PRESET_DOC_MAX_BYTES = max(1024 * 1024, env_int('PRESET_DOC_MAX_BYTES', 20 * 1024 * 1024))

# 预设服务的定价（preset_price）上限，与价目表里的单价同一套口径。
# 它在界面上的名字是「本服务定价（元/份）」——**每份**，总价由它乘份数得来。
# 按 **float** 读、不是 env_int：这一项的价格是「元/份」，写 99.5 完全合理，
# 而 env_int 会把 int('99.5') 的 ValueError 当成写错，整条静默回退成 999 ——
# 「我把上限调小了，怎么还能填 999」这种对账问题很难反过来查。
PRESET_PRICE_MAX = env_float('PRESET_PRICE_MAX', 999)


# ---- 抽奖（v28，2026-11 加）------------------------------------------------
# 奖品配图：库里存**文件名**，目录由这里决定 —— 与二维码/预设文档同一套路，
# 换盘或改目录名只改配置；存绝对路径的话，改配置那一刻历史活动的配图会静默失联。
# 单开一个目录、不塞进 UPLOAD_FOLDER：那是订单附件的家（撤单删文件、运维清理
# 扫的是整目录），奖品图是活动资产，混进去早晚被顺手清掉，而且是静默清掉。
LOTTERY_IMAGE_FOLDER = resolve_path(
    os.getenv('LOTTERY_IMAGE_FOLDER', '').strip() or os.path.join(DATA_DIR, 'lottery_prizes')
)

os.makedirs(LOTTERY_IMAGE_FOLDER, exist_ok=True)

# 只收浏览器能原样渲染的三种（同预设文档的判据：学生与管理员都要直接看图）。
LOTTERY_IMAGE_EXTENSIONS = ('jpg', 'jpeg', 'png')

# 奖品图上限与机器人二维码同一档：手机拍的实物照片 PNG 很容易 2-4MB。
LOTTERY_IMAGE_MAX_BYTES = max(64 * 1024, env_int('LOTTERY_IMAGE_MAX_BYTES', 4 * 1024 * 1024))

# 参与人名单一次最多返回多少条：够一个楼栋级抽奖用，也防着有人把「参与人列表」
# 当成接口放大器 —— 一次响应拖死移动端。总数另给一行，名单装不下就看总数。
LOTTERY_PARTICIPANT_LIMIT = max(10, env_int('LOTTERY_PARTICIPANT_LIMIT', 500))

# 抽奖后台线程的轮询间隔。开奖/归档/中奖邮件靠它兜底（读接口里另有惰性触发，
# 线程没起来也不会永远不开奖）。30 秒对「定时开奖」的准时性够用，不值得为它
# 常驻一个更密的循环 —— 全站常驻件的预算很紧（见 DESIGN_RULES §7 的同一逻辑）。
LOTTERY_WORKER_INTERVAL = max(5, env_int('LOTTERY_WORKER_INTERVAL', 30))


# 兜底收款码：接单人没传自己的码、内置管理员也没传时，用这一张。
# 留住它是为了让「还没人上传过」这件事不表现为邮件缺图 ——
# 部署时把默认管理员那张码丢成 data/pay_qr/default.png 就能立刻跑起来。
PAY_QR_FALLBACK_IMAGE = resolve_path(
    os.getenv('PAY_QR_FALLBACK_IMAGE', '').strip()
    or os.path.join(PAY_QR_FOLDER, 'default.png')
)


# 单文件大小上限。Flask 的 MAX_CONTENT_LENGTH 和分片上传那一侧的服务端校验
# 都从这里取值 —— 同一个数只写一遍，才不会出现「框架按 50MB 拦，
# 业务代码按 100MB 放行」这种口径打架的情况。
MAX_UPLOAD_MB = max(1, env_int('MAX_UPLOAD_MB', 50))

MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024


# 允许上传的扩展名白名单，不在名单里的一律拒绝
ALLOWED_EXTENSIONS = {
    ext.strip().lower().lstrip('.')
    for ext in os.getenv('ALLOWED_EXTENSIONS', 'pdf,jpg,jpeg,png,doc,docx').split(',')
    if ext.strip()
}


# ---- 预上传（下单页的实时预估要用）----------------------------------------
# 学生选完文件就先把文件传上来（但**先不下单**），服务端据此数出页数、
# 算出一个可以随配置实时重算的预估价 —— 见 routes/estimate.py 开头那段。
#
# TTL 给 6 小时：比一次下单会话长得多（选完文件去改个论文、吃个饭再回来是常事），
# 又远比「永远」短。清理是惰性的（下次有人预上传时顺带扫一遍）。
PENDING_UPLOAD_TTL_HOURS = max(1, env_int('PENDING_UPLOAD_TTL_HOURS', 6))

# 每个账号最多留几份「传了但还没下单」的文件。与分片会话那个上限同一套思路：
# 拦的不是正常用户（他一次也就准备一份），而是拿这个接口当网盘刷的人。
#
# 默认从 5 提到 15（2026-09-28，批量打印）：现在一次批量就是好几份文件
# （网页端一次选 5 份、QQ 端一次发 10 份），上限还停在 5 的话，
# 一张 6 份文件的批量单会卡在「还有 5 份没下单」上 —— 而拦住它的正是
# 它自己刚传上去的那几份。留 15 = 单批上限（10）再加一份旧遗留的余量。
PENDING_UPLOAD_MAX_FILES = max(1, env_int('PENDING_UPLOAD_MAX_FILES', 15))

# 一次批量下单最多几份文件（**也是最多拆成几张订单**）。
#
# 它是**服务端**的硬边界，网页端与机器人共用：两边各写一个数的话，
# 界面上允许选 10 份、服务端只收 5 份，用户看到的是「前三份传上去了、
# 后两份 400」，而报错还发生在下单那一刻（文件已经传完）。
# 取 10 的理由：一次要打的材料（讲义、作业、表格）到这个量级已经很多了，
# 而再多就该分两批 —— 打印员一次也抱不动更多。
BATCH_ORDER_MAX_FILES = max(1, env_int('BATCH_ORDER_MAX_FILES', 10))

# 试算接口的频控。它被调得很勤是**正常的**——学生每改一次份数就重算一次，
# 所以额度给得很宽：一分钟 90 次，足够一次下单会话随便点，又拦得住脚本刷。
ESTIMATE_WINDOW_SECONDS = 60
ESTIMATE_MAX_IN_WINDOW = max(10, env_int('ESTIMATE_MAX_IN_WINDOW', 90))


# 订单状态机
#
# 「待计费」排在最前面，是这个流程里唯一没有替代方案的一环：
# 打印是按份数和纸张算钱的，只有管理员看过文件才知道该收多少，
# 下单人在提交时并不知道总价。所以订单不是直接进待打印池，
# 而是先停在待计费等管理员标价；标完价才回到「待打印」走原来的流程。
#
# 为什么单独给它一个状态，而不是用「price 为空」当标志：
# 打印员在待接单池里看到的就是「能不能接」。用空字段表达同一件事，
# 就得每个查询都记得多写一个条件，而漏写的那一处不会报错，
# 只会表现成「打印员把没标价的单接走了」。状态是显式的，漏不掉。
# ---- 单号（面向用户的唯一标识）-------------------------------------------
# 5 位数字、首位非 0。为什么不是 4 位：号码会回收复用，4 位撑不住「一年内不重用」
# （一年约 1.46 万单 > 1 万），会让老聊天记录里的单号指到新的一单。详见 utils.generate_pickup_code。
PICKUP_CODE_DIGITS = 5
# 冷却期：同一个号码在这个窗口内不再发给新单（软规则，见生成器的说明）。
PICKUP_CODE_COOLDOWN = '-365 days'

# ---- 用户偏好（prefs.py）--------------------------------------------------
# 机器人/网页一次列多少单：太少了翻页烦，太多了手机上一屏刷不完。
PREF_ORDERS_PAGE_DEFAULT = 5
PREF_ORDERS_PAGE_MIN = 3
PREF_ORDERS_PAGE_MAX = 20

ST_UNPRICED = '待计费'

ST_PENDING = '待打印'

ST_PRINTING = '打印中'

# 「可取件」——2026-09-20 由旧值「可取了」改名而来。
# ⚠️ 这几个状态字符串**同时是展示文案与前后端共用的标识**（见下面 ORDER_STATUSES
# 那段注释），所以改它等于一次**数据迁移**：库里的旧值必须一起改，
# 否则那些单会变成「代码不认识的状态」——界面拿不到颜色、筛选漏掉，两边都不报错。
# 迁移见 db.py 的 _migrate_ready_status_wording（v16 → v17）。
ST_READY = '可取件'

ST_DONE = '已取件'

# 「未取件」——2026-10-21 新增：可取件超过 ARCHIVE_AFTER_DAYS 天还没人来取，
# 由后台线程自动归档到这个状态。
#
# 为什么不直接复用「可取件」+ 一个时间筛选：
#   ① 「可取件」是**等人来**的活单，柜台上要一眼看见；超期单混在里面，
#      真正该催的那几单就被淹没了 —— 而这个状态的唯一用处就是「让它跳出来」；
#   ② 归档要留痕（谁在什么时候把它归掉的），一个独立的终态才好写时间线；
#   ③ 学生隔了半个月才来取是常事，所以它**不是**废弃：柜台仍然能凭单号取件、
#      管理员也能手动改回「可取件」重新计时。
ST_UNCLAIMED = '未取件'

# 顺序即界面顺序：未取件排在可取件之后、已取件之前 ——
# 它是「可取件」这条路的超期分支，不是另一条路。
ORDER_STATUSES = (ST_UNPRICED, ST_PENDING, ST_PRINTING, ST_READY, ST_UNCLAIMED, ST_DONE)

# 能靠「改状态」按钮手动切到的状态。待计费不在里面：
# 它只能由计费动作产生（计费成功时自动从它走到待打印）。
# 允许手动往回切就会造出「已经标了价、又退回待计费」的单子 ——
# 那单的钱已经在界面上了，再显示成待计费，用户看到的费用就和状态对不上。
#
# 「未取件」在里面：它虽然由后台自动产生，但人来了就得能手动放回流程
# （通常直接改「已取件」，也可能改回「可取件」重新计时）。
ORDER_STATUSES_MANUAL = (ST_PENDING, ST_PRINTING, ST_READY, ST_UNCLAIMED, ST_DONE)

# 「排队情况」画哪几档。比 ORDER_STATUSES 少一个已取件。
# 已取件是终态，单子已经走完流程、纸也被取走了，摆在「还在排队」里没有意义；
# 它同时是个累计数 —— 性质和总单数一样，属于站点规模，
# 不该由服务数据页替业主对外说。
# 「未取件」同理不进排队：它不在流程里，是搁在架子上的存货（超期那部分）。
# 注意它和 ORDER_STATUSES_MANUAL 长得像但**不能合并**：
# 排队里要显示待计费（它就是队列的一环：还没报价、还没开印），
# 而下拉框里不能有（手改回待计费会做出「已经收了钱又变回没报价」的单子）。
ORDER_STATUSES_QUEUE = (ST_UNPRICED, ST_PENDING, ST_PRINTING, ST_READY)

# ---- 取件超期归档（archiver.py）----
# 「可取件」摆满 ARCHIVE_AFTER_DAYS 天还没人来取，就自动转到「未取件」。
# 7 天是照学校作息定的：一个周末加几天缓冲，学生不至于刚回家就被归档。
# 走 env_bool 与其余开关同一套判据 —— 原先这里用黑名单（不在 0/false/no/off 里就算开），
# 拼错一个字母照样开；其他开关全是白名单、拼错即关。同一份配置文件里
# 两类布尔对「拼错」的应对方向相反，运维根本记不住哪个是哪个。
ARCHIVE_ENABLED = env_bool('ARCHIVE_ENABLED', True)

ARCHIVE_AFTER_DAYS = env_int('ARCHIVE_AFTER_DAYS', 7)

# 扫描间隔（秒）。归档不是秒级的事，半小时一轮足够；
# 每轮最多处理 ARCHIVE_BATCH 单，免得第一次上线时把几千张老单一次性刷成留痕。
ARCHIVE_INTERVAL = env_int('ARCHIVE_INTERVAL', 1800)

ARCHIVE_BATCH = env_int('ARCHIVE_BATCH', 200)

# ---- 订单操作留痕（order_logs）----
# 订单详情页要回答的是「这一单被谁动过、动了什么」。光看 orders 表那几个
# 时间戳列（claim_time / price_time / update_time）只能知道「发生过什么」，
# 答不出「谁改的、从什么改成什么」—— 状态被连改两次，中间那一步就永远查不到了。
# 所以每个会改变订单的动作都往 order_logs 里写一条。
#
# 动作名收在这里的理由和状态枚举一模一样：前端按 action 取图标和配色，
# 散着写成字面量的话，哪一处拼错了不会报错，只会让那条记录在时间线上
# 变成一行没有样式的东西 —— 又是那种只能靠肉眼发现的毛病。
ORDER_LOG_CREATE = 'create'      # 下单（上传成功、订单落库）
ORDER_LOG_CLAIM = 'claim'        # 接单
ORDER_LOG_RELEASE = 'release'    # 释放回待接单池
ORDER_LOG_PRICE = 'price'        # 首次计费
ORDER_LOG_REPRICE = 'reprice'    # 改价（计过一次之后再改）
ORDER_LOG_STATUS = 'status'      # 手动改状态
ORDER_LOG_WITHDRAW = 'withdraw'  # 下单人自己撤回
ORDER_LOG_DOWNLOAD = 'download'  # 下载了订单文件
ORDER_LOG_PICKUP = 'pickup'      # 凭单号确认取件（柜台核对那一步）
ORDER_LOG_GROUP = 'group'        # 管理员把订单归入某条打印服务分组（不是下单时选的预设）

# 管理员改打印参数（颜色 / 单双面 / 份数 / 档位）——2026-10-25 新增。
# 与「计费」分开记：改参数改的是**要打什么**，改金额改的是**收多少钱**，
# 学生事后问「为什么我的单变成双面了」，靠时间线上这一条才答得出来。
ORDER_LOG_EDIT = 'edit'

# 打印机下发 —— 与「下载文件」同族的「文件离开服务器」动作。
# 下发成败各写一条（成败由 detail 里的那句话说清），时间线上要能回答
# 「这一单是什么时候、被谁送进打印机的」—— 打印机卡纸扯皮时，这条就是凭据。
ORDER_LOG_PRINT = 'print'

ORDER_LOG_ACTIONS = (
    ORDER_LOG_CREATE, ORDER_LOG_CLAIM, ORDER_LOG_RELEASE,
    ORDER_LOG_PRICE, ORDER_LOG_REPRICE, ORDER_LOG_STATUS,
    ORDER_LOG_WITHDRAW, ORDER_LOG_DOWNLOAD, ORDER_LOG_PICKUP, ORDER_LOG_GROUP,
    ORDER_LOG_EDIT, ORDER_LOG_PRINT,
)

# 动作的中文名由**服务端**给（响应里带 action_label），前端只管拿来显示。
# 这和状态文案不放在前端翻译是同一个道理：两处各存一份映射，改文案时必漏一处，
# 而漏掉的那一处不会报错，只是界面上写着个没人认识的词。
ORDER_LOG_LABELS = {
    ORDER_LOG_CREATE: '提交订单',
    ORDER_LOG_CLAIM: '接单',
    ORDER_LOG_RELEASE: '释放订单',
    ORDER_LOG_PRICE: '计费',
    ORDER_LOG_REPRICE: '修改金额',
    ORDER_LOG_STATUS: '修改状态',
    ORDER_LOG_EDIT: '修改参数',
    ORDER_LOG_WITHDRAW: '撤回订单',
    ORDER_LOG_DOWNLOAD: '下载文件',
    # 取件和改状态分开说：柜台那位可能不是接单人，「这单是被人凭码取走的」
    # 和「有人在下拉框里把状态改成了已取件」是两件事，时间线上要分得清。
    ORDER_LOG_PICKUP: '取件',
    ORDER_LOG_GROUP: '归入服务',
    ORDER_LOG_PRINT: '下发打印',
}

# detail 是给人看的一句话，不是给程序解析的字段，所以卡个长度就够了。
ORDER_LOG_DETAIL_MAX = 200

# ---- 打印机下发（printer.py / printer_worker.py）----
# 打印机是**数据库实体**（printers 表，管理员在「打印选项」页增删改启停，有两台、
# 每单手选发往哪台）。联动开关 = 启用中的打印机数量 ≥ 1，不再吃环境变量。
# 这里只留**跨打印机通用**的三件事：超时/重试/纸型映射。
# 连接/发送超时（秒）。下发在后台线程里跑，慢一点不挡界面；
# 但不能太长 —— 对着一台关着的打印机，要等满超时才报得出失败。
PRINTER_TIMEOUT = env_float('PRINTER_TIMEOUT', 30.0)

# 连接类瞬时失败（超时/拒连）的自动重试次数。0 = 不重试，失败直接记 print_error 等人工重发。
PRINTER_RETRIES = env_int('PRINTER_RETRIES', 2)

# 纸型 → IPP media 关键字：订单上的 paper_name 是管理员自己起的文本（「A4」「B5 80g」），
# 打印机不认识它。逗号分隔的 `名字=关键字` 对；没配的纸型一律按 PRINTER_MEDIA_DEFAULT 发。
# 映射缺了的后果只是打印机挑它自己的默认纸 —— 可接受；为了「映射全」把下发卡住，不可接受。
PRINTER_MEDIA_DEFAULT = os.getenv('PRINTER_MEDIA_DEFAULT', 'A4').strip() or 'A4'
PRINTER_MEDIA_MAP = {}
for _media_item in os.getenv('PRINTER_MEDIA_MAP', '').split(','):
    if '=' in _media_item:
        _paper_name, _media_key = _media_item.split('=', 1)
        if _paper_name.strip() and _media_key.strip():
            PRINTER_MEDIA_MAP[_paper_name.strip()] = _media_key.strip()

# ---- 订单台检索 ----
# 搜索框的输入长度上限。这不是防注入（查询全部走参数绑定），
# 而是挡住「往输入框里贴一整段文本」这种手滑，同时让 LIKE 的扫描量可控。
# 单号 4 位、昵称/姓名/宿舍都很短，64 个字足够放下任何一个人的信息。
ORDER_SEARCH_MAX = 64

# 「按打印服务筛选」里代表「什么都没归」的取值。
# 用字符串而不是 0 或 -1：前端把它当**下拉框的选项值**用，
# 而这个值要能一眼看出是「一个特殊选项」而不是「某条 id 为 0 的预设」。
ORDER_PRESET_FILTER_NONE = 'none'

# ---- 订单来源（orders.source）----
# 这一单是从哪条路下的。它**必须**是订单自己的一个字段，不能像 2026-09-21 之前
# 那样往学生备注里塞一句「通过 QQ 机器人下单」—— 备注是学生自己的话，
# 系统往里面写字，订单台上就再也分不清哪句是人写的、哪句是机器写的
# （用户实测报上来的就是这个）。
#
# 取值是稳定标识，界面上的中文由前端自己翻 —— 沿状态那一套的惯例：
# 存进库里的东西不跟着展示文案走，改文案不用改数据。
ORDER_SOURCE_WEB = 'web'
ORDER_SOURCE_BOT = 'bot'

# ---- 自动估价（pricing.py）--------------------------------------------------
# 下单时按文件页数算一个**预估**价给学生看；最终价永远由管理员接单后自己确认。
# 这一段只管「形状」上的边界，具体系数住在 price_rules 表里（管理员可改）。
#
# 四项系数的上限：给得比现实高得多，只挡手滑多打几个零和恶意超长数字，
# 与 PRICE_MAX_YUAN 同一个口径。
PRICE_COEF_MAX = 999.99

# 页数上限：一个订单最多按多少页估。文件页数是从文件内容里数出来的，
# 而那个数**来自用户上传的文件**，不能不加约束地进公式（一个伪造的
# 几百兆 PDF 能把「99999 页」算进价格里）。超过就按这个上限截断，
# 并在结果里标出「已按上限估算」。
EST_PAGES_MAX = 2000

# 页数扫描的文件大小上限。页数解析要读一遍文件，而单文件上限是 50MB ——
# 每次上传都扫 50MB 会白白占着一个 waitress 线程。超过就不估了（预估留空），
# 管理员照常手动定价，功能不受影响。
EST_SCAN_MAX_BYTES = 20 * 1024 * 1024

# 计费金额
# 上限给得比现实高得多（够打印几千页），目的只是挡住手滑多打几个零和恶意超长数字。
PRICE_MAX_YUAN = 99999.99

# 金额一律以「元」为单位的十进制字符串处理，最多两位小数。
# 不用 float(x) 直接吃请求体：0.1 在二进制里存不下，
# 而 JSON 里的 0.1 传过来本来就已经带上浮点误差了，先转成字符串再按字符串解析，
# 精度才可控。真正落库时四舍五入到两位。
# 用 [0-9] 而不是 \d：Python 的 \d 匹配 **Unicode 十进制数字**，全角「１２」也照样过。
# 金额那边 float() 碰巧能把全角读成 12，所以症状不明显，但口径必须统一 ——
# 底下学号 / QQ 那两条正则是同一个教训（见 STUDENT_ID_RE 的说明）。
PRICE_RE = re.compile(r'^[0-9]{1,6}(\.[0-9]{1,2})?$')


# ---- 预设打印服务（print_presets）----
# 预设就是**一段文本**：管理员拿它描述一种固定的打印服务（「学位论文胶装：
# 黑白双面 + 封面覆膜」这类）。刻意不给它名称、价格、文件模板这些字段 ——
# 多一个短名，同一件东西就有两处描述，学生下单时看到的那句和管理员维护的那句
# 迟早会不一致，而界面上的不一致没人会当成 bug 报上来。
#
# 为什么订单要另外存一份快照（orders.preset_content）：
# 预设是可以被编辑、被停用、被删掉的。订单只存 preset_id、显示时去 JOIN 的话，
# 管理员随手改一个字，三个月前那一单的打印要求就跟着变了 ——
# 打印员拿着改过的要求去核对一份早就打完的活，谁也说不清当时到底要的是什么。
PRESET_CONTENT_MIN = 2

PRESET_CONTENT_MAX = 300

# ---- 纸张类型（paper_types）----
# 由管理员自己维护，不写死在代码里：楼里换一种纸就要改一次代码、重发一次版本，
# 那不是配置，那是把配置藏在了源码里。
# remark 是写给打印员看的备注（「较厚，别走自动双面送纸」这类），不是给学生看的说明。
PAPER_NAME_MAX = 20

PAPER_REMARK_MAX = 120

# ---- 打印选项 ----
# 份数是**算钱的一环**：三十份和一份是两笔完全不同的账，所以它必须跟着订单落库，
# 而不能只存在于学生的记忆里。
# 上限卡在 50 不是为了技术限制，是挡住「手滑多打两个零」——
# 一份文件打 500 份，打印员开工之前总得有人先问一句。
COPIES_MIN = 1

COPIES_MAX = 50

COPIES_DEFAULT = 1


# 密码找回（QQ 邮箱验证码）。
#
# 为什么是「发到 <QQ号>@qq.com」而不是让用户填一个新邮箱：注册时 QQ 是**必填**项，
# 而它已经是取件提醒的收件来源（见 utils.validate_qq）。用一个已经在用的、
# 且必然掌握在本人手里的地址，比让用户当场填一个新地址更安全 ——
# 后者等于「谁先填谁就能接管账号」。
#
# 六个数字 + 10 分钟 + 5 次尝试：6 位数有 100 万种，5 次机会命中率是百万分之五，
# 而每次尝试都要过 IP 限流；再长会让「手机上看到码 → 切回网页输」变得烦人。
PASSWORD_RESET_CODE_DIGITS = 6
PASSWORD_RESET_TTL_MINUTES = max(1, env_int('PASSWORD_RESET_TTL_MINUTES', 10))
PASSWORD_RESET_MAX_ATTEMPTS = max(1, env_int('PASSWORD_RESET_MAX_ATTEMPTS', 5))
# 同一账号两次申请之间至少隔这么久：防「连点发送」把 SMTP 配额打满，
# 也防有人拿它当短信轰炸机用。
PASSWORD_RESET_RESEND_SECONDS = max(10, env_int('PASSWORD_RESET_RESEND_SECONDS', 60))
# 按 IP 与按学号的限流（公开接口，两种键都要有：
# 只按 IP 挡不住「换代理刷同一个学号」，只按学号挡不住「同一 IP 刷一堆学号」）。
PASSWORD_RESET_IP_MAX = max(1, env_int('PASSWORD_RESET_IP_MAX', 10))
PASSWORD_RESET_IP_WINDOW = max(60, env_int('PASSWORD_RESET_IP_WINDOW', 3600))
PASSWORD_RESET_SID_MAX = max(1, env_int('PASSWORD_RESET_SID_MAX', 5))
PASSWORD_RESET_SID_WINDOW = max(60, env_int('PASSWORD_RESET_SID_WINDOW', 3600))
# 提交验证码这一端的限流：比「发码」更宽松一点，但也要挡住穷举。
PASSWORD_RESET_VERIFY_MAX = max(1, env_int('PASSWORD_RESET_VERIFY_MAX', 20))
PASSWORD_RESET_VERIFY_WINDOW = max(60, env_int('PASSWORD_RESET_VERIFY_WINDOW', 3600))


# 账户角色
ROLE_USER = 'user'

ROLE_ADMIN = 'admin'

ROLE_SUPER = 'super'

# 中文名：只在写日志、做审计、排查故障时用，要求能精确到是哪一类账号。
ROLE_LABELS = {ROLE_USER: '普通用户', ROLE_ADMIN: '管理员', ROLE_SUPER: '管理端'}


# ---- 对外角色口径 ----
# 返回给浏览器的响应里，角色一律用下面这套收敛过的值：
#   role     — 只有 user / admin 两种，界面按它渲染；
#   advanced — 一个布尔值，表示这个账号的界面要不要多一个高级视图入口。
# 收敛的意义在于：界面按角色分支的地方越少，不同账号看到的界面差异就越小。
#
# 关键点：这里换的是「标签」，不是「闸门」——
# 鉴权读的始终是库里存着的真实角色（auth.roles_required 直接看 g.user['role']，
# 不经过这个函数），所以对外叫什么名字，跟谁能做什么事毫无关系。
PUBLIC_ROLE = {ROLE_SUPER: ROLE_ADMIN}

PUBLIC_ROLE_LABELS = {ROLE_USER: '普通用户', ROLE_ADMIN: '管理员'}


def public_role(role):
    """真实角色 -> 对外角色。没登记的映射原样返回。"""
    return PUBLIC_ROLE.get(role, role)


def public_role_label(role):
    """真实角色 -> 对外角色名。未知角色原样返回，方便排查脏数据。"""
    visible = public_role(role)
    return PUBLIC_ROLE_LABELS.get(visible, visible)



# ---- 账号状态 ----
# 和角色一样，取值只能有一个出处：散落在各文件里写 'closed' 这种字面量，
# 改的时候总会漏一处，而漏掉的那一处不会报错，只会在某天表现出
# 「状态明明是 closed，代码却不认识它」—— 这种毛病最难查。
STATUS_ACTIVE = 'active'      # 正常，能登录

STATUS_DISABLED = 'disabled'  # 管理员临时停用的，随时可以放回来

STATUS_CLOSED = 'closed'      # 已注销：不能登录，昵称/学号让给别人，恢复要显式走恢复接口


# 注册字段的格式约束。服务端必须校验，前端的只是体验，不能当安全边界
NICKNAME_RE = re.compile(r'^[0-9A-Za-z_\u4e00-\u9fa5]{2,20}$')

REALNAME_RE = re.compile(r'^[\u4e00-\u9fa5A-Za-z·]{2,20}$')

# 学号只认 **ASCII 数字**（[0-9]），不是 \d ——
# Python 的 \d 匹配 Unicode 里的「十进制数字」，于是全角串 '１２３４'
# 能过校验（实测过的真事）。后果不是一句「格式不严」：
#   · 全角串在名单库里永远查不到（lookup 比的是半角），走审核通道被管理员批准；
#   · 而它和半角串在唯一索引里是**两个不同的值**，同一个人因此能有两个账号。
# 与 prefs.py 里 `isascii() and isdigit()` 是同一个教训：形状校验先问编码，再问长相。
STUDENT_ID_RE = re.compile(r'^[0-9]{4,20}$')


# 联系方式：注册必填，微信 / QQ / 邮箱里选一种
CONTACT_TYPES = ('wechat', 'qq', 'email')

CONTACT_LABELS = {'wechat': '微信号', 'qq': 'QQ 号', 'email': '邮箱地址'}


# 「其他联系方式」：QQ 号单列一栏必填之后，这一栏只剩微信和邮箱，而且是**选填**。
#
# 为什么不干脆继续用 CONTACT_TYPES ——
# 那一份里带着 qq，把它当「其他联系方式」的候选，界面上就会出现两处填 QQ 的地方
# （一处必填、一处选填），而两处填的值一旦不一样，谁也说不清取件邮件该发给哪一个。
# 分成两份之后，「QQ 号」这件事全系统只有一处入口。
#
# 但 CONTACT_TYPES 本身不能删：身份审核申请（routes/audit.py）收的还是老形状
# （还没账号的人，学号姓名都不在名单上，让他填 QQ 是唯一能联系到他的办法），
# 而且历史数据的 contact_type 里确实存着 'qq'，CONTACT_LABELS 得认得它。
OTHER_CONTACT_TYPES = ('wechat', 'email')

OTHER_CONTACT_LABELS = {key: CONTACT_LABELS[key] for key in OTHER_CONTACT_TYPES}

WECHAT_RE = re.compile(r'^[A-Za-z][A-Za-z0-9_-]{4,19}$')  # 5-20 位，字母开头

# 同样是 [0-9] 而不是 \d（理由见上面 STUDENT_ID_RE）。这条更要紧：
# 全角 QQ 号能落库，mail/recipients.py 会拼出 '1２３４５@qq.com'，
# SMTP 那边直接退信 —— 学生永远收不到取件提醒，而界面上 QQ 填得好好的、
# 系统一个错都不报。这类「静默收不到」是最难被发现的一种失败。
QQ_RE = re.compile(r'^[1-9][0-9]{4,11}$')  # 5-12 位数字，不以 0 开头

EMAIL_RE = re.compile(r'^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')


# 订单规格的两个枚举。库里存的是英文（black / single），中文一律过这两张表。
# 以前只有前端有一份（frontend/src/utils/format.ts），因为后端从来不把它们
# 直接展示给人 —— 取件邮件是第一个例外，没有这两张表，一封中文邮件里就会
# 夹着「black · single」两个英文单词。加后端这份时记得两边取值保持一致。
COLOR_TYPE_LABELS = {'black': '黑白', 'color': '彩色'}

DUPLEX_LABELS = {'single': '单面', 'double': '双面', 'mixed': '混合'}

# v24：一张单里几份文件的单双面**不一样**时，orders.duplex 写这个值。
# 为什么不在订单级随便挑一份的：一张「2 份双面 + 3 份单面」的单，标成「双面」
# 会让打印员按双面去准备纸；标成「单面」又会让后两份被当成单面打。
# 混合是一个**如实的汇总**，具体到每一份去看 order_files.duplex。
# 受影响的只有展示层（订单台、卡片、我的订单）：见到它就把文案换成「混合」，
# 别再拿它去查 DUPLEX_LABELS['mixed'] 之外的东西。
DUPLEX_MIXED = 'mixed'


# 工单（站内信）状态和长度限制
TICKET_OPEN = 'open'

TICKET_CLOSED = 'closed'

TICKET_STATUSES = (TICKET_OPEN, TICKET_CLOSED)

TICKET_MAX_OPEN = 5  # 同一用户同时进行中的工单上限，防止刷屏占满队列

TICKET_SUBJECT_MAX = 60

TICKET_BODY_MAX = 1000


# ---- 身份审核（学号不在名单上时的人工核验通道）----
# 名单库是整份导入的外部数据，必然有遗漏：新生还没入库、转过专业换过学号、
# 名单本身录错了。这些人不是「不配注册」，只是机器认不出来，
# 所以留一条人工通道：本人提交申请 -> 管理员核对 -> 通过后才放行注册。
#
# 为什么不像工单那样允许多条：申请回答的是「我能不能注册」，
# 同一个人不存在第二种答案。多条申请只会让管理员对着同一个学号反复核对同一件事。
AUDIT_PENDING = 'pending'

AUDIT_APPROVED = 'approved'

AUDIT_REJECTED = 'rejected'

AUDIT_STATUSES = (AUDIT_PENDING, AUDIT_APPROVED, AUDIT_REJECTED)

# 状态文案收在这里，前端不自己翻译：两边各写一套，改的时候必漏一处，
# 而漏掉的那一处不会报错，只是界面上写着个没人认识的状态。
AUDIT_STATUS_LABELS = {AUDIT_PENDING: '待审核', AUDIT_APPROVED: '已通过', AUDIT_REJECTED: '已驳回'}

# 申请说明给个下限：一个字「无」等于没写，管理员没法据此判断该不该放行。
AUDIT_NOTE_MIN = 4

AUDIT_NOTE_MAX = 200

AUDIT_REVIEW_MAX = 200


# 公告：字体只能用白名单里的键，前端按同样的键映射成 CSS，两端保持一致
ANNOUNCE_FONTS = ('system', 'songti', 'heiti', 'kaiti', 'mono')

ANNOUNCE_COLOR_RE = re.compile(r'^#[0-9A-Fa-f]{6}$')

ANNOUNCE_CONTENT_MAX = 500


# ---- 未接单提醒（邮件）----
# 新单落库时是「待计费 + 没人接」，得有人在管理端把它接走才算开始。
# 半夜、上课时段没人看页面，单子就一直在池子里躺着，直到学生来问才被发现。
# 所以超过 CLAIM_ALERT_MINUTES 分钟还没人碰过的单，主动发一封邮件出去。
#
# 为什么不改成「下单就发」：刚下完单的几秒内没人接是完全正常的，
# 每次下单都发一封会把邮箱变成下单流水，收信人两天之内就会把这个规则屏蔽掉 ——
# 提醒一旦被当成噪音，真正该看的那封也就一起被忽略了。
#
# 为什么门槛不用「price 为空」之类的字段表达：那和状态枚举是同一个道理，
# 用字段拼语义时，每个查询都得记得多写一个条件，漏写的那一处不报错，
# 只会表现成「明明没提醒，日志里却写着提醒过了」。
CLAIM_ALERT_ENABLED = env_bool('CLAIM_ALERT_ENABLED', True)

CLAIM_ALERT_MINUTES = max(1, env_int('CLAIM_ALERT_MINUTES', 3))

# 扫描间隔。60 秒对「3 分钟」这个门槛来说是够细的粒度，
# 再密就只是拿数据库 I/O 换几秒的及时性，没什么意义。
CLAIM_ALERT_INTERVAL = max(10, env_int('CLAIM_ALERT_INTERVAL', 60))

# 只提醒「最近这段时间内」下的单。
# 这一条是给重启场景兜底的：服务停了三天再起来，库里的老单全都满足
# 「没人接 + 超过 3 分钟」，不加这道闸就会一口气炸出几十封早就没人关心的邮件。
# 超过这个岁数的单不再提醒 —— 它们该靠人去看订单台，不是靠邮件。
CLAIM_ALERT_MAX_AGE_HOURS = max(1, env_int('CLAIM_ALERT_MAX_AGE_HOURS', 24))

# 发信失败后的退避秒数。SMTP 挂掉时（密码错、网络不通、服务商封了海外 IP）
# 每 60 秒重试一次只会把日志刷满、顺便让对方把我们限流，
# 所以失败后歇一会儿再来。
CLAIM_ALERT_RETRY_BACKOFF = max(30, env_int('CLAIM_ALERT_RETRY_BACKOFF', 300))

# 邮件正文里最多列几单，多的折成一句「另有 N 单」。
# 不给上限的话，积压一天的队列会做出一封长得没法读的邮件，
# 而那样一封邮件的实际效果等于没发。
CLAIM_ALERT_MAX_ITEMS = max(1, env_int('CLAIM_ALERT_MAX_ITEMS', 20))


# ---- 可取件提醒（邮件）----
# 上面那封是催管理员的（没人接单），这一封是通知**学生**的：
# 单子打完、状态改成「可取件」时，给下单人发一封邮件，
# 标题里带上单号，正文里带收款码 —— 学生不用再回网页查，看到邮件就能来取。
#
# 为什么也做成「后台线程扫描」而不是在改状态那个请求里直接发：
# 改状态是管理员点一下按钮，而 SMTP 握手最慢能到 SMTP_TIMEOUT 秒。
# 同步发信等于让管理员每次点「改状态」都陪着等一次网络往返，
# 而且 waitress 只有 8 个线程 —— 几个管理员同时改状态就能把整个站点卡住。
# 落库和发信分开之后，改状态永远是毫秒级的，发不出去也不影响订单本身。
PICKUP_NOTIFY_ENABLED = env_bool('PICKUP_NOTIFY_ENABLED', True)

# 扫描间隔（秒）。默认 30，比未接单提醒（60 秒）密一倍：
# 那个是「催人干活」，晚一分钟无所谓；这个是学生已经付了钱、站在打印机旁边等，
# 通知慢一拍他就得多跑一趟。30 秒是「够快」和「别白烧数据库」之间的折中。
PICKUP_NOTIFY_INTERVAL = max(10, env_int('PICKUP_NOTIFY_INTERVAL', 30))

# 发信失败后的退避秒数，理由同 CLAIM_ALERT_RETRY_BACKOFF。
PICKUP_NOTIFY_RETRY_BACKOFF = max(30, env_int('PICKUP_NOTIFY_RETRY_BACKOFF', 300))

# 只处理「最近多少小时内变成可取件」的单，默认 24。
# 这道闸是**升级兜底**，不是业务规则：本次升级之前就停在「可取件」的历史订单
# 一律没有发信凭证（新列是 NULL），不加限制的话，服务一启动就会把积压的老单
# 全部翻出来补发一遍 —— 收件人早就把东西取走了，突然收到一封「您的订单可取件」，
# 那是纯粹的骚扰邮件。这边和 CLAIM_ALERT_MAX_AGE_HOURS 是同一个道理，
# 也同样是**不回填历史数据**：回填等于把「没提醒过」记成「提醒过了」，
# 以后从数据上再也看不出发生过什么。
PICKUP_NOTIFY_MAX_AGE_HOURS = max(1, env_int('PICKUP_NOTIFY_MAX_AGE_HOURS', 24))


# 取件地址。邮件里要写清去哪儿拿，而这个词只有在本地生活过的人才说得准，
# 不是能猜出来的配置，所以留一个环境变量，默认值按当前取件点填。
# 地址会变（换宿舍楼、换桌子），写死在代码里意味着每次搬家都得改代码重新部署。
PICKUP_ADDRESS = os.getenv('PICKUP_ADDRESS', '2号北201').strip()

# 站点对外地址。邮件里要告诉学生「去哪儿看订单、在哪儿提工单」——
# 这个地址只有部署的人知道，所以也是环境变量。
# （printbot 自己那份 .env 里也有一个 SITE_URL：那个包要整个拷到跑 QQ 的机器上，
#   不 import 项目模块，所以两边各写一份；正常部署两个值应当指向同一个站点。）
SITE_URL = os.getenv('SITE_URL', 'https://print.qcmb.cloud').strip().rstrip('/')


# ---- SMTP（发信）----
# 不配 SMTP_HOST 就不启用未接单提醒，启动时记一条 info —— 这个功能的开关
# 实际上就是「有没有配发信服务器」，再多一个开关只会多一种配错的方式。
#
# 密码只从环境变量读，不落任何文件、不进日志：QQ / 163 用的是「授权码」，
# 它等价于密码，写进日志的后果和把密码写进日志一样。
SMTP_HOST = os.getenv('SMTP_HOST', '').strip()

# QQ / 163 是 465，Gmail 是 587
SMTP_PORT = env_int('SMTP_PORT', 465)

SMTP_USER = os.getenv('SMTP_USER', '').strip()

SMTP_PASSWORD = os.getenv('SMTP_PASSWORD', '').strip()

# 加密方式：ssl（465，连上就是 TLS）/ starttls（587，先说hello再升级）/ none（只在本地调试用）。
# 拼错的值只静默按默认走很难发现，所以这里主动记一条 error。
SMTP_SECURITY = os.getenv('SMTP_SECURITY', 'ssl').strip().lower()

if SMTP_SECURITY not in ('ssl', 'starttls', 'none'):
    logger.error('SMTP_SECURITY=%s 不是有效值，只认 ssl / starttls / none，已按 ssl 处理', SMTP_SECURITY)
    SMTP_SECURITY = 'ssl'

# 发件人地址。留空就用 SMTP_USER —— 绝大多数服务商要求这两者一致，
# 但「转发到别的域名」这类配置确实存在，所以留一个能单独指定的口子。
MAIL_FROM = os.getenv('MAIL_FROM', '').strip() or SMTP_USER

# 收件人显示名，出现在对方邮箱的发件人那一栏
MAIL_FROM_NAME = os.getenv('MAIL_FROM_NAME', '小猫娘打印服务').strip() or '小猫娘打印服务'

# 额外收件人，逗号分隔。自动收集只能覆盖「联系方式填的是 QQ 或邮箱」的账号，
# 而内置管理账号压根没有联系方式 —— 它的收件地址只能从这里来。
ALERT_MAIL_TO = tuple(
    address.strip() for address in os.getenv('ALERT_MAIL_TO', '').split(',') if address.strip()
)

# QQ 号推邮箱：管理员注册时联系方式三选一，选 QQ 的话库里存的是号不是邮箱，
# 但 QQ 号本身就能拼出 QQ 邮箱，不必为此再加一列、再让每个人去补填一次。
QQ_MAIL_SUFFIX = '@qq.com'

# 发信超时（秒）。外网 SMTP 握手慢的时候不少，给短了会把能成功的信掐掉；
# 给长了又会把守护线程卡住 —— 卡住的是它自己，不影响请求处理，但仍然别太久。
SMTP_TIMEOUT = max(3, env_int('SMTP_TIMEOUT', 15))


# 密钥
# SECRET_KEY 用来给会话 Cookie 签名。泄露出去别人就能伪造登录态，务必自己配好、别外传
SECRET_KEY = os.getenv('SECRET_KEY', '').strip()

if not SECRET_KEY:
    SECRET_KEY = secrets.token_hex(32)
    logger.warning('未配置 SECRET_KEY，已临时生成；重启后所有登录态会失效，请在 .env 中固定配置')


# PASSWORD_ENC_KEY 用来可逆加密密码（凭据查看功能依赖它），必须是合法的 Fernet 密钥
_enc_key = os.getenv('PASSWORD_ENC_KEY', '').strip()

FERNET = None

if _enc_key:
    try:
        FERNET = Fernet(_enc_key.encode())
    except Exception:
        logger.error('PASSWORD_ENC_KEY 不是合法的 Fernet 密钥，明文密码将无法查看')
else:
    logger.error('未配置 PASSWORD_ENC_KEY，明文密码将无法查看')


# 登录失败限制。内存计数只在单进程有效，多进程部署得换成 Redis 之类的共享存储
LOGIN_MAX_FAILS = max(1, env_int('LOGIN_MAX_FAILS', 5))

LOGIN_LOCK_SECONDS = max(1, env_int('LOGIN_LOCK_SECONDS', 300))


# 调试开关。生产环境必须为 false，调试器会暴露源码，还留了任意代码执行的口子
DEBUG_MODE = env_bool('DEBUG', False)



# ==================== 文件预览（kkFileView） ====================
# 预览服务是仓库外的独立 Java 进程，只监听回环 127.0.0.1:660；
# 浏览器永远只经 Flask 的 /api/preview/kk/<ticket>/... 代理访问它。
# 这里只放「怎么连它」与服务开关，不放任何允许外部直连的地址。
PREVIEW_ENABLED = env_bool('PREVIEW_ENABLED', True)

KKFILEVIEW_BASE_URL = os.getenv('KKFILEVIEW_BASE_URL', 'http://127.0.0.1:660').strip().rstrip('/')

KKFILEVIEW_KEY = os.getenv('KKFILEVIEW_KEY', '').strip()

# kkFileView 拉取源文件时访问的 Flask 地址。默认与 KKFILEVIEW_BASE_URL 同机回环；
# 端口与 HOST/PORT 保持一致（用环境变量覆盖，改端口时记得一起改）。
PREVIEW_INTERNAL_BASE_URL = os.getenv(
    'PREVIEW_INTERNAL_BASE_URL',
    'http://127.0.0.1:%d' % env_int('PORT', 8080),
).strip().rstrip('/')

# 浏览器访问打印服务的外部基地址（例如 https://print.hfut.pro:600）。
# 预览 HTML 里的 baseUrl / 转换产物地址要由浏览器再请求，必须拼成用户真正能访问、
# 且与页面同源（同协议、同端口）的地址；只靠 request.host_url 时，反代若丢了端口
# 或协议（Host 没带 :600、X-Forwarded-Proto 未被信任），会生成错误的 http://域名/...，
# 结果 iframe 请求到错误端口或被混合内容拦截、预览空白。留空则退回 request.host_url。
PREVIEW_PUBLIC_BASE_URL = os.getenv('PREVIEW_PUBLIC_BASE_URL', '').strip().rstrip('/')

# 预览票据有效期（秒）与代理请求超时（秒）
PREVIEW_TICKET_TTL_SECONDS = max(60, env_int('PREVIEW_TICKET_TTL_SECONDS', 1800))
PREVIEW_PROXY_TIMEOUT = max(5, env_int('PREVIEW_PROXY_TIMEOUT', 120))

# DOCX 预览兼容性处理：WPS/Word 生成的文档常带 <w:docGrid w:type="lines">，
# LibreOffice 处理「文档网格 + 固定行距 + 表格行高」时可能比 Word 多撑出分页。
# 开启后只对**预览副本**做两项兼容性规范化（原文件不变）：
#   ① docGrid 的 type 从 lines 规范为 default；
#   ② Word 浮动表格按 tblpX 还原为内联缩进，对齐 Word 的页边距布局。
PREVIEW_DOCX_NORMALIZE_GRID = env_bool('PREVIEW_DOCX_NORMALIZE_GRID', True)


# 启动服务
#
# 这里为什么要单独做一段端口自检：
#   werkzeug 内部就把绑定端口的 OSError 吞掉了，只往 stderr 打一句系统原文
#   （Windows 上提示“以一种访问权限不允许的方式做了一个访问套接字的尝试”），
#   紧接着 sys.exit(1)。等错误传到 __main__，只剩一个空壳 SystemExit，错误码已经丢了，
#   用户看到的就只有一句没法下手的系统提示。
#   改成启动前先用普通 socket 自己绑一次端口，只有这一步由我们来做，
#   才拿得到确切的错误码，进而分辨原因、给中文建议、能恢复的就自动重试。
#
# 写这段之前在本机实测（Windows + Python 3.11）的两个结论：
#   端口被别的程序占用是 errno=10048 / winerror=10048，
#   端口被系统拒绝则是 errno=13 / winerror=10013，本次故障就是后一种；
#   自检时不能打开 SO_REUSEADDR：Windows 下开了它，端口即使正被别的进程监听也照样绑成功，
#   就测不出占用了；而被拒绝的情况开不开都一样失败，所以关掉它不影响我们要抓的错误。

# 同一类错误在不同平台编号不同，统一登记在这里方便跨平台判断
_BIND_PERMISSION_CODES = (10013, errno.EACCES, errno.EPERM)  # 端口不允许使用

_BIND_IN_USE_CODES = (10048, errno.EADDRINUSE)  # 端口已被占用

_BIND_NO_ADDRESS_CODES = (10049, errno.EADDRNOTAVAIL)  # 地址不是本机的


# 端口被拒绝多半是本机代理 / 加速器类软件临时占用，过几秒会自己恢复，
# 所以自动重试几次，让人感觉等一下就自己起来了，而不是被一句报错劝退。
START_MAX_ATTEMPTS = max(1, env_int('START_MAX_ATTEMPTS', 3))

START_RETRY_SECONDS = max(1, env_int('START_RETRY_SECONDS', 3))
