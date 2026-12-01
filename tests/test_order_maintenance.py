from tests import _support  # noqa: F401 - must configure isolation before project imports

import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from flask import Flask, g

import db
import order_creation
from routes import orders


ORDER_FILE_COLUMNS = {
    'id', 'order_id', 'filename', 'file_path', 'size', 'pages', 'sort_order',
    'color_type', 'duplex', 'copies', 'price_item_id', 'price_item_name',
    'paper_name', 'paper_remark',
}


class OrderFileQueryTests(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(':memory:')
        self.conn.row_factory = sqlite3.Row
        self.conn.execute('''
            CREATE TABLE order_files (
                id INTEGER PRIMARY KEY,
                order_id INTEGER,
                filename TEXT,
                file_path TEXT,
                size INTEGER,
                pages INTEGER,
                sort_order INTEGER,
                color_type TEXT,
                duplex TEXT,
                copies INTEGER,
                price_item_id INTEGER,
                price_item_name TEXT,
                paper_name TEXT,
                paper_remark TEXT
            )
        ''')
        self.addCleanup(self.conn.close)

    def test_batching_and_full_option_snapshot(self):
        self.conn.executemany('''
            INSERT INTO order_files (
                order_id, filename, file_path, size, pages, sort_order,
                color_type, duplex, copies, price_item_id, price_item_name,
                paper_name, paper_remark
            ) VALUES (?, ?, ?, 10, 2, 0, 'black', 'double', 1, 3, 'A4 黑白', 'A4', NULL)
        ''', [(order_id, f'{order_id}.pdf', f'/tmp/{order_id}.pdf')
              for order_id in range(1, 402)])

        grouped = orders.files_with_options(self.conn, range(1, 402))

        self.assertEqual(len(grouped), 401)
        self.assertEqual(set(grouped[1][0].keys()), ORDER_FILE_COLUMNS)
        self.assertEqual(grouped[401][0]['filename'], '401.pdf')
        self.assertEqual(grouped[1][0]['price_item_name'], 'A4 黑白')

    def test_common_repository_keeps_grouping_and_order(self):
        for order_id, sort_order in ((1, 1), (1, 0), (2, 0)):
            self.conn.execute('''
                INSERT INTO order_files (order_id, filename, file_path, sort_order)
                VALUES (?, ?, ?, ?)
            ''', (order_id, f'{sort_order}.pdf', '/tmp/a.pdf', sort_order))

        grouped = db.files_for_orders(self.conn, [1, 2])

        self.assertEqual([row['sort_order'] for row in grouped[1]], [0, 1])
        self.assertEqual(len(grouped[2]), 1)
        self.assertEqual(db.files_for_orders(self.conn, []), {})


class OrderCreationTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory(dir=_support.TEST_ROOT)
        self.addCleanup(self.tempdir.cleanup)
        self.root = Path(self.tempdir.name)
        self.old_database_path = db.DATABASE_PATH
        db.DATABASE_PATH = str(self.root / 'orders.db')
        self.addCleanup(self._restore_database_path)
        self.app = Flask(__name__)
        self._create_schema()

    def _restore_database_path(self):
        db.DATABASE_PATH = self.old_database_path

    def _create_schema(self):
        conn = db.get_db()
        try:
            conn.executescript('''
                CREATE TABLE orders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER,
                    filename TEXT,
                    file_path TEXT,
                    color_type TEXT,
                    duplex TEXT,
                    remark TEXT,
                    status TEXT,
                    preset_id INTEGER,
                    preset_content TEXT,
                    copies INTEGER,
                    paper_type_id INTEGER,
                    paper_name TEXT,
                    paper_remark TEXT,
                    source TEXT,
                    est_price REAL,
                    est_pages INTEGER,
                    price_item_id INTEGER,
                    price_item_name TEXT,
                    pickup_code TEXT,
                    create_time TEXT DEFAULT CURRENT_TIMESTAMP
                );
                CREATE TABLE order_files (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER,
                    filename TEXT,
                    file_path TEXT,
                    size INTEGER,
                    pages INTEGER,
                    sort_order INTEGER,
                    color_type TEXT,
                    duplex TEXT,
                    copies INTEGER,
                    price_item_id INTEGER,
                    price_item_name TEXT,
                    paper_name TEXT,
                    paper_remark TEXT
                );
                CREATE TABLE order_logs (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    order_id INTEGER,
                    actor_id INTEGER,
                    actor_role TEXT,
                    action TEXT,
                    detail TEXT,
                    to_status TEXT
                );
            ''')
            conn.commit()
        finally:
            conn.close()

    def _file(self, name, content=b'pdf'):
        path = self.root / name
        path.write_bytes(content)
        return path

    def _create_multiple(self):
        first = self._file('a.pdf', b'1234')
        second = self._file('b.pdf', b'123456')
        with self.app.test_request_context():
            g.user = {'id': 7, 'role': 'user', 'nickname': '测试账号'}
            with patch('routes.orders.pricing.count_pages', side_effect=[(2, ''), (3, '')]), \
                    patch('routes.orders.pricing.estimate_for_files', return_value=(4.25, [], 'ok')):
                return orders.create_order_from_saved_files([
                    {'name': 'a.pdf', 'path': str(first), 'copies': 2, 'duplex': 'single'},
                    {'name': 'b.pdf', 'path': str(second), 'copies': 3, 'duplex': 'double'},
                ], 'black', 'single', '备注', 1)

    def test_multi_file_creation_preserves_aggregate_and_per_file_values(self):
        order_id, pickup_code, estimate = self._create_multiple()

        self.assertGreater(order_id, 0)
        self.assertTrue(pickup_code)
        self.assertEqual(estimate, 4.25)
        conn = db.get_db()
        try:
            order = conn.execute('SELECT * FROM orders WHERE id = ?', (order_id,)).fetchone()
            files = conn.execute(
                'SELECT * FROM order_files WHERE order_id = ? ORDER BY sort_order', (order_id,)
            ).fetchall()
            log = conn.execute('SELECT * FROM order_logs WHERE order_id = ?', (order_id,)).fetchone()
        finally:
            conn.close()
        self.assertEqual(order['filename'], 'a.pdf 等 2 份文件')
        self.assertEqual(order['copies'], 5)
        self.assertEqual(order['duplex'], 'mixed')
        self.assertEqual(order['est_pages'], 5)
        self.assertEqual([row['pages'] for row in files], [2, 3])
        self.assertEqual([row['copies'] for row in files], [2, 3])
        self.assertEqual([row['size'] for row in files], [4, 6])
        self.assertEqual(log['actor_id'], 7)
        self.assertEqual(log['action'], 'create')

    def test_single_file_wrapper_keeps_explicit_size(self):
        path = self._file('single.pdf', b'12345678')
        with self.app.test_request_context():
            g.user = {'id': 8, 'role': 'user', 'nickname': '测试账号'}
            with patch('routes.orders.pricing.count_pages', return_value=(4, '')), \
                    patch('routes.orders.pricing.estimate_for_files', return_value=(2.0, [], 'ok')):
                order_id, _code, _estimate = orders.create_order_from_saved_file(
                    'single.pdf', str(path), 'black', 'single', '', 2, size=99,
                )

        conn = db.get_db()
        try:
            row = conn.execute('SELECT size, pages, copies FROM order_files WHERE order_id = ?',
                               (order_id,)).fetchone()
        finally:
            conn.close()
        self.assertEqual(dict(row), {'size': 99, 'pages': 4, 'copies': 2})

    def test_domain_service_accepts_actor_without_request_context(self):
        path = self._file('service.pdf')
        with patch('order_creation.pricing.count_pages', return_value=(1, '')), \
                patch('order_creation.pricing.estimate_for_files', return_value=(1.0, [], 'ok')):
            order_id, _code, _estimate = order_creation.create_order_from_saved_files(
                [{'name': 'service.pdf', 'path': str(path)}],
                'black', 'single', '', 1, actor={'id': 23, 'role': 'user'},
            )

        conn = db.get_db()
        try:
            row = conn.execute('SELECT user_id FROM orders WHERE id = ?', (order_id,)).fetchone()
        finally:
            conn.close()
        self.assertEqual(row['user_id'], 23)

    def test_database_failure_rolls_back_and_removes_all_files(self):
        first = self._file('first.pdf')
        second = self._file('second.pdf')
        conn = db.get_db()
        try:
            conn.execute('DROP TABLE order_files')
            conn.commit()
        finally:
            conn.close()

        with self.app.test_request_context():
            g.user = {'id': 7, 'role': 'user', 'nickname': '测试账号'}
            with patch('routes.orders.pricing.count_pages', return_value=(1, '')), \
                    patch('routes.orders.pricing.estimate_for_files', return_value=(1.0, [], 'ok')):
                with self.assertRaises(sqlite3.OperationalError):
                    orders.create_order_from_saved_files([
                        {'name': 'first.pdf', 'path': str(first)},
                        {'name': 'second.pdf', 'path': str(second)},
                    ], 'black', 'single', '', 1)

        self.assertFalse(first.exists())
        self.assertFalse(second.exists())
        conn = db.get_db()
        try:
            count = conn.execute('SELECT COUNT(*) FROM orders').fetchone()[0]
        finally:
            conn.close()
        self.assertEqual(count, 0)


if __name__ == '__main__':
    unittest.main()
