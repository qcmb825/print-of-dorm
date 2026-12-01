from tests import _support  # noqa: F401 - must configure isolation before project imports

import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from routes import bot_hint, lottery, pay_qr


class AssetPathTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory(dir=_support.TEST_ROOT)
        self.addCleanup(self.tempdir.cleanup)
        self.root = Path(self.tempdir.name)
        (self.root / 'inside.png').write_bytes(b'image')
        (self.root.parent / 'outside.png').write_bytes(b'outside')

    def _assert_contained(self, resolve):
        self.assertEqual(resolve('inside.png'), (self.root / 'inside.png').resolve())
        self.assertIsNone(resolve('missing.png'))
        self.assertIsNone(resolve('../outside.png'))
        self.assertIsNone(resolve(''))

    def test_pay_qr_uses_common_containment_rule(self):
        with patch.object(pay_qr, 'PAY_QR_FOLDER', str(self.root)):
            self._assert_contained(pay_qr._resolve_qr_path)

    def test_bot_qr_uses_common_containment_rule(self):
        with patch.object(bot_hint, 'ASSET_FOLDER', str(self.root)):
            self._assert_contained(bot_hint._resolve_qr_path)

    def test_lottery_image_uses_common_containment_rule(self):
        with patch.object(lottery, 'LOTTERY_IMAGE_FOLDER', str(self.root)):
            self._assert_contained(lottery._resolve_image_path)


if __name__ == '__main__':
    unittest.main()
