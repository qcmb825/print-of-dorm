"""Import-time isolation shared by backend tests.

Project configuration creates directories and opens log files when imported, so the
environment must point at a temporary data root before importing any app module.
"""

import atexit
import os
from pathlib import Path
import shutil
import tempfile


TEST_ROOT = Path(tempfile.mkdtemp(prefix='print-of-dorm-tests-'))
atexit.register(shutil.rmtree, TEST_ROOT, ignore_errors=True)

os.environ['DATA_DIR'] = str(TEST_ROOT / 'data')
os.environ['DATABASE_PATH'] = str(TEST_ROOT / 'data' / 'test.db')
os.environ['LOG_DIR'] = str(TEST_ROOT / 'data' / 'logs')
os.environ['UPLOAD_FOLDER'] = str(TEST_ROOT / 'data' / 'uploads')
os.environ['PAY_QR_FOLDER'] = str(TEST_ROOT / 'data' / 'pay-qr')
os.environ['ASSET_FOLDER'] = str(TEST_ROOT / 'data' / 'assets')
os.environ['PRESET_DOC_FOLDER'] = str(TEST_ROOT / 'data' / 'preset-docs')
os.environ['LOTTERY_IMAGE_FOLDER'] = str(TEST_ROOT / 'data' / 'lottery-images')
os.environ['LOG_CONSOLE'] = '0'
os.environ['LOG_ACCESS'] = '0'
os.environ['BOT_TOKEN'] = 'test-only'
os.environ['SECRET_KEY'] = 'test-only-session-key'
os.environ['API_BASE'] = 'http://127.0.0.1:9'
os.environ['ONEBOT_WS'] = 'ws://127.0.0.1:9'
os.environ['SITE_URL'] = 'http://example.test'
os.environ['LLM_API_KEY'] = ''
os.environ['BATCH_MAX_FILES'] = '10'
