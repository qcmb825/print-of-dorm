import unittest

from printbot.status_text import order_status_text


class StudentStatusWordingTests(unittest.TestCase):
    def test_unpriced_unclaimed_order_is_explicitly_not_printed(self):
        self.assertEqual(order_status_text('待计费', None), '待接单 · 尚未打印')

    def test_unpriced_claimed_order_does_not_look_unclaimed(self):
        self.assertEqual(order_status_text('待计费', 7), '已接单 · 尚未打印')

    def test_other_statuses_keep_their_protocol_value(self):
        for status in ('待打印', '打印中', '可取件', '未取件', '已取件'):
            with self.subTest(status=status):
                self.assertEqual(order_status_text(status, 7), status)


if __name__ == '__main__':
    unittest.main()
