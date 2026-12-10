"""OneBot message extraction and offline command parsing.

This module is deliberately independent from the bot runtime so parsing can be
tested without a WebSocket, attachment storage or mutable batch state.
"""

from . import config


# Chinese commands are primary; slash-prefixed English names remain aliases.
_ZH_EXACT = {
    '帮助': 'help', '说明': 'help', '菜单': 'help',
    '设置': 'settings', '偏好': 'settings',
    '订单': 'orders', '我的订单': 'orders', '查订单': 'orders',
    '价目表': 'price', '价目': 'price',
    '我的': 'me', '概况': 'me',
    '公告': 'announce',
    '工单': 'tickets',
    '取消': 'cancel',
}
_ZH_PREFIX = {
    '单号': 'code', '取件码': 'code', '取件号': 'code', '查件': 'code',
    '打印服务': 'preset', '服务': 'preset',
    '文档': 'preset_doc', '预览': 'preset_doc', '看文档': 'preset_doc',
    '撤回': 'withdraw', '确认撤回': 'withdraw_confirm',
    '回复工单': 'ticket_reply',
    '通知': 'pref_notify', '推送': 'pref_notify',
    '邮件': 'pref_mail',
    '免打扰': 'pref_quiet',
    '隐藏已取件': 'pref_hide', '隐藏完成': 'pref_hide',
    '卡片': 'pref_card',
    '每页': 'pref_size',
    '默认': 'pref_default',
    '快捷键': 'pref_help',
}
# Free text needs a separator so ordinary sentences are not consumed as tickets.
_ZH_FREETEXT = {
    '反馈': 'feedback',
}
_EN_ALIAS = {'help': 'help', 'orders': 'orders', 'code': 'code',
             'preset': 'preset', 'cancel': 'cancel', 'me': 'me',
             'announce': 'announce', 'announcement': 'announce',
             'withdraw': 'withdraw'}

_COMMAND_HINTS = (
    ('订单', '最近的订单和状态（含单号）'),
    ('单号', '查一张单，例「单号 25124」'),
    ('撤回', '撤回还没被接单的单（两道口令：「撤回 25124」→「确认撤回 25124」）'),
    ('打印服务', '看可选的打印服务；「打印服务 2」就是按第 2 条下单'),
    ('文档', '看某条服务的样张，例「文档 2」（带文档的服务在清单里标着）'),
    ('价目表', '当前价目与说明'),
    ('我的', '单数、累计花费、存储用量'),
    ('公告', '看当前公告'),
    ('工单', '看工单进展'),
    ('反馈', '发起工单，例「反馈 3 号机打出来有黑边」'),
    ('回复工单', '接着聊，例「回复工单 3 已经取到了」'),
    ('设置', '看偏好与改法'),
    ('通知', '「通知 开」/「通知 关」：QQ 取件推送'),
    ('邮件', '「邮件 开」/「邮件 关」：邮件提醒'),
    ('免打扰', '「免打扰 22:00-08:00」/「免打扰 关」'),
    ('每页', '「每页 8」：机器人订单列表一次给几条'),
    ('默认', '「默认 3 双面 2份」：记住常用的下单参数'),
    ('取消', '放弃这一批，什么都不下'),
    ('帮助', '这份说明'),
)


def _local_help_lines():
    """Only advertise commands recognized by the tables above."""
    known = set(_ZH_EXACT) | set(_ZH_PREFIX) | set(_ZH_FREETEXT)
    lines = ['　「%s」%s' % (word, desc)
             for word, desc in _COMMAND_HINTS if word in known]
    lines.append('　发文件：一次最多 %d 份，合成一张单、只给一个单号。'
                 % config.BATCH_MAX_FILES)
    return lines


def extract_text(message):
    """Extract text from either a plain string or OneBot message segments."""
    if isinstance(message, str):
        return message
    if isinstance(message, list):
        parts = []
        for seg in message:
            if isinstance(seg, dict) and seg.get('type') == 'text':
                text = (seg.get('data') or {}).get('text')
                if text:
                    parts.append(text)
        return ''.join(parts)
    return ''


def extract_attachments(message):
    """Return every file/image segment as ``(kind, data)`` in message order."""
    if not isinstance(message, list):
        return []
    found = []
    for seg in message:
        if isinstance(seg, dict) and seg.get('type') in ('file', 'image'):
            found.append((seg.get('type'), (seg.get('data') or {})))
    return found


def extract_reply(message):
    """Return the referenced message id, accepting both common OneBot keys."""
    if not isinstance(message, list):
        return None
    for seg in message:
        if isinstance(seg, dict) and seg.get('type') == 'reply':
            data = seg.get('data') or {}
            value = str(data.get('id') or data.get('message_id') or '').strip()
            return value or None
    return None


def parse_command(text):
    """Parse a command into ``(name, argument)``; non-commands return ``(None, '')``."""
    text = (text or '').strip()
    if not text:
        return None, ''
    prefixed = text[:1] in ('/', '／')
    if prefixed:
        text = text[1:].strip()
        if not text:
            return None, ''
    parts = text.split(None, 1)
    head = parts[0].lower() if prefixed else parts[0]
    rest = parts[1].strip() if len(parts) > 1 else ''

    if prefixed and head in _EN_ALIAS:
        return _EN_ALIAS[head], rest
    if head in _ZH_EXACT:
        return _ZH_EXACT[head], rest
    for word, command in _ZH_FREETEXT.items():
        if head == word:
            return command, rest
        for sep in ('：', ':'):
            if head.startswith(word + sep):
                tail = head[len(word) + len(sep):]
                return command, (tail + (' ' + rest if rest else '')).strip()
    if prefixed:
        if head in _ZH_PREFIX:
            return _ZH_PREFIX[head], rest
        return None, ''
    # Chinese arguments may touch the command, but only numeric tails are safe to
    # split this way; otherwise ordinary chat such as “撤回消息怎么弄” is captured.
    for word, command in _ZH_PREFIX.items():
        if head == word:
            return command, rest
        if head.startswith(word) and len(head) > len(word):
            tail = head[len(word):]
            if not tail[:1].isdigit():
                continue
            return command, (tail + (' ' + rest if rest else ''))
    return None, ''


_MAX_DIGITS_ARG = 12


def _digit_arg(argument):
    """Parse a bounded ASCII digit argument, returning None when invalid."""
    text = (argument or '').strip()
    if not (text.isascii() and text.isdigit()) or len(text) > _MAX_DIGITS_ARG:
        return None
    return int(text)


def _digit_arg_text(argument):
    value = _digit_arg(argument)
    return None if value is None else str(value)
