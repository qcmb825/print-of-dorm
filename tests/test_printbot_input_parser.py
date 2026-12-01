from tests import _support  # noqa: F401 - must configure isolation before project imports

import unittest

from printbot import bot


class MessageExtractionTests(unittest.TestCase):
    def test_extracts_text_from_string_and_segments(self):
        self.assertEqual(bot.extract_text('订单'), '订单')
        message = [
            {'type': 'text', 'data': {'text': '黑白 '}},
            {'type': 'image', 'data': {'file': 'a.jpg'}},
            {'type': 'text', 'data': {'text': '2份'}},
        ]
        self.assertEqual(bot.extract_text(message), '黑白 2份')
        self.assertEqual(bot.extract_text({'type': 'text'}), '')

    def test_extracts_all_attachments_and_reply(self):
        message = [
            {'type': 'reply', 'data': {'message_id': '42'}},
            {'type': 'file', 'data': {'file': 'a.pdf'}},
            {'type': 'image', 'data': {'file': 'b.jpg'}},
            {'type': 'text', 'data': {'text': '两份'}},
        ]
        self.assertEqual(
            bot.extract_attachments(message),
            [('file', {'file': 'a.pdf'}), ('image', {'file': 'b.jpg'})],
        )
        self.assertEqual(bot.extract_reply(message), '42')
        self.assertIsNone(bot.extract_reply('not-segments'))


class CommandParsingTests(unittest.TestCase):
    def test_command_spellings_remain_compatible(self):
        cases = [
            ('订单', ('orders', '')),
            ('/orders 2', ('orders', '2')),
            ('／单号 8', ('code', '8')),
            ('单号1234', ('code', '1234')),
            ('撤回13', ('withdraw', '13')),
            ('反馈：黑边', ('feedback', '黑边')),
            ('通知 关', ('pref_notify', '关')),
        ]
        for text, expected in cases:
            with self.subTest(text=text):
                self.assertEqual(bot.parse_command(text), expected)

    def test_chat_is_not_mistaken_for_a_command(self):
        for text in ('', '订单还没好吗', '撤回消息怎么弄', '/unknown 1', 'orders 2'):
            with self.subTest(text=text):
                self.assertEqual(bot.parse_command(text), (None, ''))

    def test_digit_arguments_are_ascii_and_bounded(self):
        self.assertEqual(bot._digit_arg(' 123 '), 123)
        self.assertEqual(bot._digit_arg_text('00123'), '123')
        for value in ('１２３', '12a', '-1', '1' * 13, ''):
            with self.subTest(value=value):
                self.assertIsNone(bot._digit_arg(value))
                self.assertIsNone(bot._digit_arg_text(value))

    def test_offline_help_is_derived_from_known_commands(self):
        lines = bot._local_help_lines()
        self.assertTrue(any('「订单」' in line for line in lines))
        self.assertTrue(any('一次最多 10 份' in line for line in lines))


if __name__ == '__main__':
    unittest.main()
