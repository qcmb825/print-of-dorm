"""QQ 订单状态的展示文案；数据库状态值保持不变。"""


def order_status_text(status, claimed_by=None):
    """把内部「待计费」翻译成不会误导学生提前取件的说法。"""
    if status != '待计费':
        return status
    return '已接单 · 尚未打印' if claimed_by is not None else '待接单 · 尚未打印'
