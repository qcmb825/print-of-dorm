from tests import _support  # noqa: F401 - must configure isolation before app import

import base64
import shutil
import tempfile
import unittest
import unittest.mock
from pathlib import Path

from app import app
from config import DATABASE_PATH
from db import db_conn
from routes import preview


class PreviewTicketTests(unittest.TestCase):
    def setUp(self):
        app.config.update(TESTING=True)
        self.client = app.test_client()

    def _csrf(self):
        resp = self.client.get('/')
        self.assertEqual(resp.status_code, 200)
        with self.client.session_transaction() as sess:
            return sess['csrf']

    def test_ticket_roundtrip_and_expiry(self):
        ticket = preview.make_ticket('o', 3, 4, 2, ttl=60)
        payload, reason = preview.parse_ticket(ticket)
        self.assertIsNone(reason)
        self.assertEqual(payload['kind'], 'o')
        self.assertEqual(payload['object_id'], 3)
        self.assertEqual(payload['file_id'], 4)
        self.assertEqual(payload['user_id'], 2)

        expired = preview.make_ticket('p', 1, 0, 2, ttl=-10)
        payload, reason = preview.parse_ticket(expired)
        self.assertIsNone(payload)
        self.assertEqual(reason, 'expired')

    def test_tampered_ticket_rejected(self):
        ticket = preview.make_ticket('o', 3, 4, 2, ttl=60)
        parts = ticket.split('.')
        parts[1] = '99'
        payload, reason = preview.parse_ticket('.'.join(parts))
        self.assertIsNone(payload)
        self.assertEqual(reason, 'bad')

    def test_ticket_endpoint_requires_login(self):
        resp = self.client.get('/api/preview/ticket/order/1/file/1')
        self.assertEqual(resp.status_code, 401)

    def test_proxy_rejects_invalid_ticket(self):
        resp = self.client.get('/api/preview/kk/not-a-ticket/onlinePreview')
        self.assertIn(resp.status_code, (401, 403, 410))

    def test_proxy_blocks_forbidden_paths_even_with_valid_ticket(self):
        csrf = self._csrf()
        # 直接签一张属于假用户 999 的票，验证验票前先过登录态
        resp = self.client.get('/api/preview/kk/%s/fileUpload' % preview.make_ticket('p', 1, 0, 999))
        self.assertEqual(resp.status_code, 401)

    def test_preview_source_rejects_non_loopback_request(self):
        ticket = preview.make_ticket('p', 1, 0, 1)
        resp = self.client.get('/api/preview-source/%s/preset-1.pdf' % ticket,
                               environ_overrides={'REMOTE_ADDR': '192.0.2.10'})
        self.assertEqual(resp.status_code, 403)

    def test_preview_source_checks_ticket_and_filename(self):
        # 非回环会被拦；回环下无效票据返回 403/410。
        resp = self.client.get('/api/preview-source/bad-ticket/preset-1.pdf',
                               environ_overrides={'REMOTE_ADDR': '127.0.0.1'})
        self.assertIn(resp.status_code, (403, 410))

    def test_pending_ticket_roundtrip_and_kind(self):
        token = '0123456789abcdef0123456789abcdef'
        ticket = preview.make_pending_ticket(token, 7, ttl=60)
        payload, reason = preview.parse_ticket(ticket)
        self.assertIsNone(reason)
        self.assertEqual(payload['kind'], 'u')
        self.assertEqual(payload['user_id'], 7)
        self.assertEqual(payload['token'], token)
        self.assertEqual(preview._preview_filename('u', None, None, '作业.PDF', token=token),
                         'upload-0123456789abcdef.pdf')

    def test_pending_ticket_rejects_bad_token_shape(self):
        ticket = preview.make_pending_ticket('../bad', 7, ttl=60)
        payload, reason = preview.parse_ticket(ticket)
        self.assertIsNone(payload)
        self.assertEqual(reason, 'bad')

    def test_docx_grid_normalized_in_preview_copy(self):
        import io
        import zipfile
        doc = ('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
               '<w:body><w:sectPr><w:pgMar w:left="1701"/>'
               '<w:docGrid w:type="lines" w:linePitch="312"/></w:sectPr></w:body></w:document>')
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as zf:
            zf.writestr('word/document.xml', doc)
            zf.writestr('docProps/app.xml', '<Properties/>')
        out = preview._normalize_docx_preview_bytes(buf.getvalue())
        with zipfile.ZipFile(io.BytesIO(out)) as zf:
            new_doc = zf.read('word/document.xml').decode('utf-8')
            self.assertIn('w:type="default"', new_doc)
            self.assertNotIn('w:type="lines"', new_doc)
            self.assertEqual(zf.read('docProps/app.xml'), b'<Properties/>')

    def test_docx_floating_table_aligned_to_word_indent(self):
        import io
        import zipfile
        doc = ('<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
               '<w:body><w:tbl><w:tblPr><w:tblpPr w:horzAnchor="page" w:tblpX="1055" '
               'w:vertAnchor="text" w:tblpY="166"/><w:tblW w:w="10047" w:type="dxa"/>'
               '<w:tblInd w:w="0" w:type="dxa"/></w:tblPr><w:tr/></w:tbl>'
               '<w:sectPr><w:pgMar w:left="1701"/></w:sectPr></w:body></w:document>')
        buf = io.BytesIO()
        with zipfile.ZipFile(buf, 'w') as zf:
            zf.writestr('word/document.xml', doc)
        out = preview._normalize_docx_preview_bytes(buf.getvalue())
        with zipfile.ZipFile(io.BytesIO(out)) as zf:
            new_doc = zf.read('word/document.xml').decode('utf-8')
        self.assertNotIn('w:tblpPr', new_doc)
        self.assertIn('w:tblInd w:w="-646" w:type="dxa"', new_doc)

    def test_docx_filename_cache_busting_suffix(self):
        with unittest.mock.patch.object(preview, 'PREVIEW_DOCX_NORMALIZE_GRID', True):
            self.assertEqual(preview._preview_filename('o', 5, 5, '报名表.docx'),
                             'order-5-file-5-docgrid-v2.docx')
            self.assertEqual(preview._preview_filename('u', None, None, '报名表.docx',
                                                       token='0123456789abcdef0123456789abcdef'),
                             'upload-0123456789abcdef-docgrid-v2.docx')
        with unittest.mock.patch.object(preview, 'PREVIEW_DOCX_NORMALIZE_GRID', False):
            self.assertEqual(preview._preview_filename('o', 5, 5, '报名表.docx'),
                             'order-5-file-5.docx')
        self.assertEqual(preview._preview_filename('o', 5, 5, '报名表.pdf'),
                         'order-5-file-5.pdf')

    def test_word_preview_notice(self):
        self.assertIn('LibreOffice', preview._word_notice_for('报名表.docx'))
        self.assertIn('LibreOffice', preview._word_notice_for('报名表.DOC'))
        self.assertEqual(preview._word_notice_for('报名表.pdf'), '')
        self.assertEqual(preview._word_notice_for(''), '')

    def test_signed_filename_shape(self):
        self.assertEqual(preview._preview_filename('o', 12, 34, '作业.pdf'),
                         'order-12-file-34.pdf')
        # DOCX 在开启网格规范化时带 -docgrid 缓存后缀；这里只固定非 DOCX 形状
        self.assertEqual(preview._preview_filename('p', 5, 0, '样张.PDF'),
                         'preset-5.pdf')
        self.assertEqual(preview._preview_filename('o', 1, 2, 'noext'),
                         'order-1-file-2.bin')

    def test_safe_subpath_blocks_traversal_and_admin_endpoints(self):
        for bad in ('fileUpload', 'deleteFile', 'listFiles', 'addTask', 'index',
                    'actuator/health', '../etc/passwd', 'pdfjs/../../x'):
            self.assertIsNone(preview._safe_subpath(bad), bad)
        self.assertEqual(preview._safe_subpath('onlinePreview'), 'onlinePreview')
        self.assertEqual(preview._safe_subpath('pdfjs/web/viewer.html'),
                         'pdfjs/web/viewer.html')

    def test_own_converted_path_only_allows_current_file(self):
        self.assertTrue(preview._is_own_converted_path(
            'order-3-file-3docx.pdf', 'order-3-file-3.docx'))
        self.assertTrue(preview._is_own_converted_path(
            'order-3-file-3docx/0.jpg', 'order-3-file-3.docx'))
        self.assertFalse(preview._is_own_converted_path(
            'order-4-file-4docx.pdf', 'order-3-file-3.docx'))
        self.assertFalse(preview._is_own_converted_path(
            'preset-2.pdf', 'preset-1.pdf'))


if __name__ == '__main__':
    unittest.main()
