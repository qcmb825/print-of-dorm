"""路由包：按功能域拆分的 Blueprint，由 register_blueprints() 统一挂到应用上。

各路由模块只依赖 config / security / auth / utils / db，不反向依赖 app.py，
所以不会出现循环导入。
"""
from . import (account, admin, announcements, bot, bot_hint, history, order_options, orders,
               price_table, printers, tickets)
# preview 是文件预览（kkFileView 代理）：票据、内部源文件与代理层。
from . import preview
# password_reset 是「忘记密码」（学号 -> QQ 邮箱验证码 -> 换新密码）。
# 它和 account 是两条独立的链（这条路不需要登录），所以单独一个模块，
# 只在 BLUEPRINTS 里排在 account 之后，见 routes/password_reset.py 开头那段。
from . import password_reset
# estimate 依赖 orders（建单、落盘校验），order_options 依赖它读预设 —— 都写在上面那行之后。
# 它管的是「先上传、后下单」那条链：预上传 + 实时试算 + 用预上传的文件建单，
# 见 routes/estimate.py 开头那段。
from . import estimate
# upload_chunks 依赖 orders 里的建订单函数，还依赖 estimate 的预上传区
# （合并完先不下单那条路），所以写在上面两行之后。
from . import upload_chunks
# audit 这个名字容易和「审计日志」(audit_action) 混起来，这里指的是
# 「身份审核」—— 学号不在名单上时的人工通道，见 routes/audit.py 开头。
from . import audit
# pay_qr 是「管理员自己的收款二维码」：上传 / 删除 / 预览，见 routes/pay_qr.py 开头。
from . import pay_qr
# lottery 是抽奖（v28，2026-11 加）：学生参与 + 管理端管理，开奖/结余/资格口径
# 都写在 routes/lottery.py 模块头。它只动 lotteries / lottery_entries 两张
# 自己的新表，不碰订单与计费，所以排在最后即可。
from . import lottery
# doc_preview 是预设样张的临时链接（见 routes/doc_preview.py 开头那三条边界）。
from . import doc_preview

BLUEPRINTS = (
    account.bp,
    # password_reset 是「忘记密码」：发码 / 验码两条公开接口，路径 /api/password/*。
    password_reset.bp,
    bot.bp,
    orders.bp,
    estimate.bp,
    upload_chunks.bp,
    admin.bp,
    history.bp,
    announcements.bp,
    tickets.bp,
    audit.bp,
    order_options.bp,
    # printers 是打印机管理（数据库实体：增删改启停 + 设备状态 + 表单探测），
    # 下发入口在 orders 的 /api/order/<id>/print，见 routes/printers.py 开头那段。
    printers.bp,
    # price_table 是价目表（一条 = 纸张 + 类型 + 单面/双面单价），只影响预估价、
    # 不影响最终金额，见 routes/price_table.py 开头那段。
    price_table.bp,
    # bot_hint 是 QQ 机器人引导（悬浮提示的出现规则 + 全站那张二维码），
    # 见 routes/bot_hint.py 开头那段。
    bot_hint.bp,
    pay_qr.bp,
    lottery.bp,
    # doc_preview 是预设样张的**临时链接**（/d/<token>，十分钟、不需要登录、
    # 只发渲染好的图片）。它和 order_options 里的 /api/preset-doc 是两条链路：
    # 那条给登录用户的 pdf.js 用（必须返回原始 PDF），这条给 QQ 点进来的人看。
    # 排在最后：它不依赖任何别的路由。
    doc_preview.bp,
    # preview 同样不依赖别的路由，排最后即可。
    preview.bp,
)


def register_blueprints(app):
    """把所有蓝图注册到应用上。"""
    for bp in BLUEPRINTS:
        app.register_blueprint(bp)
