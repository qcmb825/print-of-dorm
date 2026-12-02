"""数据库初始化与升级的表征测试；所有用例只走公共 init_database 入口。"""

import sqlite3
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from tests import _support  # noqa: F401  必须先隔离 DATA_DIR / DATABASE_PATH
import db


class DatabaseMigrationTests(unittest.TestCase):
    def setUp(self):
        self.tempdir = tempfile.TemporaryDirectory(prefix='print-of-dorm-db-')
        self.addCleanup(self.tempdir.cleanup)
        self.database_path = Path(self.tempdir.name) / 'migration.db'
        self.original_path = db.DATABASE_PATH
        db.DATABASE_PATH = str(self.database_path)
        self.addCleanup(self._restore_path)

    def _restore_path(self):
        db.DATABASE_PATH = self.original_path

    def connect(self):
        conn = sqlite3.connect(self.database_path)
        conn.row_factory = sqlite3.Row
        self.addCleanup(conn.close)
        return conn

    def schema_snapshot(self, conn):
        return conn.execute("""
            SELECT type, name, tbl_name, sql FROM sqlite_master
            WHERE name NOT LIKE 'sqlite_%'
            ORDER BY type, name
        """).fetchall()

    def make_v28_lottery_schema(self):
        conn = self.connect()
        conn.execute('CREATE TABLE schema_meta (key TEXT PRIMARY KEY, value TEXT)')
        conn.execute("INSERT INTO schema_meta VALUES ('schema_version', '28')")
        conn.execute("""
            CREATE TABLE lotteries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                prize_name TEXT NOT NULL,
                prize_quantity INTEGER NOT NULL,
                carry_in INTEGER NOT NULL DEFAULT 0,
                prize_image_file TEXT,
                draw_at TIMESTAMP NOT NULL,
                archive_at TIMESTAMP,
                status TEXT NOT NULL DEFAULT 'open',
                drawn_at TIMESTAMP,
                created_by INTEGER,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)
        conn.execute("""
            CREATE TABLE lottery_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lottery_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                is_winner INTEGER NOT NULL DEFAULT 0,
                notify_time TIMESTAMP,
                notify_error TEXT
            )
        """)
        conn.execute("""
            CREATE UNIQUE INDEX idx_lotteries_live ON lotteries(status) WHERE status = 'open'
        """)
        conn.executemany("""
            INSERT INTO lotteries
                (id, prize_name, prize_quantity, carry_in, prize_image_file,
                 draw_at, archive_at, status, drawn_at, created_by, create_time)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, [
            (1, '书签', 3, 1, 'bookmark.png', '2026-11-01 10:00:00', None,
             'drawn', '2026-11-01 10:00:00', 9, '2026-10-01 08:00:00'),
            (2, '贴纸', 2, 0, None, '2026-12-01 10:00:00', None,
             'open', None, 9, '2026-11-01 08:00:00'),
        ])
        conn.executemany("""
            INSERT INTO lottery_entries
                (id, lottery_id, user_id, create_time, is_winner, notify_time, notify_error)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, [
            (11, 1, 101, '2026-10-02 08:00:00', 1, '2026-11-01 10:01:00', None),
            (12, 1, 102, '2026-10-02 08:01:00', 0, None, None),
            (13, 2, 103, '2026-11-02 08:00:00', 0, None, None),
        ])
        conn.commit()
        conn.close()

    def assert_lottery_upgrade_converged(self):
        conn = self.connect()
        self.assertEqual(conn.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
        lottery_columns = {row[1] for row in conn.execute('PRAGMA table_info(lotteries)')}
        entry_columns = {row[1] for row in conn.execute('PRAGMA table_info(lottery_entries)')}
        self.assertNotIn('prize_name', lottery_columns)
        self.assertNotIn('is_winner', entry_columns)
        self.assertEqual(
            [tuple(row) for row in conn.execute(
                'SELECT id, audience FROM lotteries ORDER BY id').fetchall()],
            [(1, 'pickup'), (2, 'pickup')],
        )
        prizes = conn.execute("""
            SELECT lottery_id, prize_name, prize_quantity, carry_in, prize_image_file
            FROM lottery_prizes ORDER BY lottery_id
        """).fetchall()
        self.assertEqual([tuple(row) for row in prizes], [
            (1, '书签', 3, 1, 'bookmark.png'),
            (2, '贴纸', 2, 0, None),
        ])
        winner = conn.execute("""
            SELECT e.win_prize_id, p.prize_name, e.notify_time
            FROM lottery_entries e JOIN lottery_prizes p ON p.id = e.win_prize_id
            WHERE e.id = 11
        """).fetchone()
        self.assertEqual(winner['prize_name'], '书签')
        self.assertEqual(winner['notify_time'], '2026-11-01 10:01:00')
        self.assertIsNone(conn.execute(
            'SELECT win_prize_id FROM lottery_entries WHERE id = 12').fetchone()[0])
        self.assertFalse(db._index_exists(conn.cursor(), 'idx_lotteries_live'))
        self.assertTrue(db._index_exists(conn.cursor(), 'idx_lottery_entries_lottery'))
        self.assertFalse(db._table_exists(conn.cursor(), 'lotteries_v29'))
        self.assertFalse(db._table_exists(conn.cursor(), 'lottery_entries_v29'))
        return conn

    def test_fresh_and_repeated_initialization_are_stable_without_backups(self):
        with patch.object(db, 'backup_database_file', wraps=db.backup_database_file) as backup:
            db.init_database()
            conn = self.connect()
            first_schema = self.schema_snapshot(conn)
            first_meta = conn.execute('SELECT key, value FROM schema_meta ORDER BY key').fetchall()
            db.init_database()
            self.assertEqual(self.schema_snapshot(conn), first_schema)
            self.assertEqual(
                conn.execute('SELECT key, value FROM schema_meta ORDER BY key').fetchall(),
                first_meta,
            )
            self.assertEqual(conn.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
            self.assertEqual(db._meta_value(conn.cursor(), 'schema_version'), db.SCHEMA_VERSION)
            self.assertIsNone(db._meta_value(conn.cursor(), 'unique_index_pending'))
            self.assertEqual(backup.call_count, 0)

    def test_v28_lottery_schema_upgrades_directly_and_does_not_duplicate_on_retry(self):
        self.make_v28_lottery_schema()
        db.init_database()
        conn = self.assert_lottery_upgrade_converged()
        self.assertEqual(db._meta_value(conn.cursor(), 'schema_version'), '30')
        first_prizes = conn.execute(
            'SELECT id, lottery_id, prize_name FROM lottery_prizes ORDER BY id').fetchall()
        first_entries = conn.execute("""
            SELECT id, win_prize_id, notify_time, notify_error
            FROM lottery_entries ORDER BY id
        """).fetchall()
        db.init_database()
        self.assertEqual(conn.execute(
            'SELECT id, lottery_id, prize_name FROM lottery_prizes ORDER BY id').fetchall(),
            first_prizes,
        )
        self.assertEqual(conn.execute("""
            SELECT id, win_prize_id, notify_time, notify_error
            FROM lottery_entries ORDER BY id
        """).fetchall(), first_entries)

    def test_missing_version_with_orders_refuses_startup_without_losing_rows(self):
        conn = self.connect()
        conn.execute('CREATE TABLE schema_meta (key TEXT PRIMARY KEY, value TEXT)')
        conn.execute('CREATE TABLE orders (id INTEGER PRIMARY KEY, filename TEXT)')
        conn.execute("INSERT INTO orders VALUES (1, '保留.pdf')")
        conn.commit()
        with self.assertRaises(SystemExit) as caught:
            db.init_database()
        self.assertEqual(caught.exception.code, 1)
        self.assertEqual(
            [tuple(row) for row in conn.execute('SELECT id, filename FROM orders').fetchall()],
            [(1, '保留.pdf')],
        )

    def test_missing_version_with_empty_orders_recreates_latest_schema(self):
        conn = self.connect()
        conn.execute('CREATE TABLE schema_meta (key TEXT PRIMARY KEY, value TEXT)')
        conn.execute('CREATE TABLE orders (id INTEGER PRIMARY KEY)')
        conn.commit()
        db.init_database()
        self.assertEqual(db._meta_value(conn.cursor(), 'schema_version'), db.SCHEMA_VERSION)
        self.assertIn('user_id', db._table_columns(conn.cursor(), 'orders'))

    def test_duplicate_live_unique_values_hold_version_until_data_is_fixed(self):
        for kind in ('pickup', 'qq'):
            with self.subTest(kind=kind):
                with tempfile.TemporaryDirectory(prefix=f'print-of-dorm-{kind}-') as root:
                    db.DATABASE_PATH = str(Path(root) / 'duplicate.db')
                    db.init_database()
                    conn = sqlite3.connect(db.DATABASE_PATH)
                    conn.row_factory = sqlite3.Row
                    conn.execute("UPDATE schema_meta SET value = '29' WHERE key = 'schema_version'")
                    if kind == 'pickup':
                        conn.execute('DROP INDEX idx_orders_pickup_live')
                        conn.executemany("""
                            INSERT INTO orders (filename, file_path, status, pickup_code)
                            VALUES (?, ?, '待打印', '23456')
                        """, [('一.pdf', 'one.pdf'), ('二.pdf', 'two.pdf')])
                    else:
                        conn.execute('DROP INDEX idx_users_qq_live')
                        conn.executemany("""
                            INSERT INTO users
                                (nickname, real_name, student_id, dorm, password_hash, qq)
                            VALUES (?, ?, ?, '', 'hash', '123456')
                        """, [('甲', '甲', '10001'), ('乙', '乙', '10002')])
                    conn.commit()
                    with patch.object(db, 'backup_database_file', wraps=db.backup_database_file) as backup:
                        db.init_database()
                        self.assertEqual(backup.call_count, 1)
                        self.assertEqual(db._meta_value(conn.cursor(), 'schema_version'), '29')
                        self.assertEqual(db._meta_value(conn.cursor(), 'unique_index_pending'), '1')
                        db.init_database()
                        self.assertEqual(backup.call_count, 1)
                    if kind == 'pickup':
                        conn.execute("UPDATE orders SET pickup_code = '34567' WHERE filename = '二.pdf'")
                    else:
                        conn.execute("UPDATE users SET qq = '234567' WHERE nickname = '乙'")
                    conn.commit()
                    db.init_database()
                    self.assertEqual(db._meta_value(conn.cursor(), 'schema_version'), '30')
                    self.assertIsNone(db._meta_value(conn.cursor(), 'unique_index_pending'))
                    index_name = 'idx_orders_pickup_live' if kind == 'pickup' else 'idx_users_qq_live'
                    self.assertTrue(db._index_exists(conn.cursor(), index_name))
                    conn.close()

    def test_users_new_interruption_is_restored_before_empty_users_can_be_created(self):
        conn = self.connect()
        conn.execute('CREATE TABLE schema_meta (key TEXT PRIMARY KEY, value TEXT)')
        conn.execute("INSERT INTO schema_meta VALUES ('schema_version', '3')")
        conn.execute("""
            CREATE TABLE users_new (
                id INTEGER PRIMARY KEY,
                nickname TEXT NOT NULL,
                real_name TEXT NOT NULL,
                student_id TEXT NOT NULL,
                dorm TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                status TEXT NOT NULL DEFAULT 'active'
            )
        """)
        conn.execute("""
            INSERT INTO users_new
                (id, nickname, real_name, student_id, dorm, password_hash)
            VALUES (42, '保留账号', '姓名', '10042', '3-502', 'hash')
        """)
        conn.commit()
        db.init_database()
        restored = conn.execute('SELECT id, nickname, session_epoch FROM users').fetchone()
        self.assertEqual(tuple(restored), (42, '保留账号', 0))
        self.assertFalse(db._table_exists(conn.cursor(), 'users_new'))

    def test_lottery_orphan_tables_are_recovered_from_disk_before_retry(self):
        self.make_v28_lottery_schema()
        conn = self.connect()
        conn.execute('ALTER TABLE lotteries RENAME TO lotteries_v29')
        conn.execute('ALTER TABLE lottery_entries RENAME TO lottery_entries_v29')
        conn.execute("""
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
        """)
        conn.execute("""
            CREATE TABLE lottery_entries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                lottery_id INTEGER NOT NULL,
                user_id INTEGER NOT NULL,
                create_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                win_prize_id INTEGER,
                notify_time TIMESTAMP,
                notify_error TEXT
            )
        """)
        conn.commit()
        db.init_database()
        self.assert_lottery_upgrade_converged()

    def test_migration_exception_propagates_and_clean_retry_converges(self):
        self.make_v28_lottery_schema()
        with patch.object(db, '_migrate_lottery_prizes',
                          side_effect=sqlite3.OperationalError('injected migration stop')):
            with self.assertRaisesRegex(sqlite3.OperationalError, 'injected migration stop'):
                db.init_database()
        conn = self.connect()
        self.assertNotEqual(db._meta_value(conn.cursor(), 'schema_version'), '30')
        db.init_database()
        self.assert_lottery_upgrade_converged()
        self.assertEqual(db._meta_value(conn.cursor(), 'schema_version'), '30')


if __name__ == '__main__':
    unittest.main()
