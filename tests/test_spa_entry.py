from tests import _support  # noqa: F401 - must configure isolation before app import

import unittest

from app import app


class SpaEntryTests(unittest.TestCase):
    def setUp(self):
        app.config.update(TESTING=True)
        self.client = app.test_client()

    def test_root_legacy_query_and_history_fallback_serve_the_same_spa(self):
        root = self.client.get('/')
        legacy_query = self.client.get('/?ui=classic')
        deep_link = self.client.get('/my-orders')
        self.addCleanup(root.close)
        self.addCleanup(legacy_query.close)
        self.addCleanup(deep_link.close)

        self.assertEqual(root.status_code, 200)
        self.assertEqual(legacy_query.status_code, 200)
        self.assertEqual(deep_link.status_code, 200)
        self.assertEqual(legacy_query.data, root.data)
        self.assertEqual(deep_link.data, root.data)
        self.assertIn('no-store', root.headers['Cache-Control'])
        self.assertNotIn('pod-ui', root.headers.get('Set-Cookie', ''))


if __name__ == '__main__':
    unittest.main()
