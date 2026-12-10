# -*- coding: utf-8 -*-
"""把预设附带文档渲染成**图片**，给 QQ 机器人用。

网页端不需要这个模块：那边把字节原样丢给 pdf.js，翻页、缩放、高清都是浏览器的事
（`PresetDocViewer.vue`）。手机 QQ 里既没有 canvas、也没有「打开一个 PDF」的入口 ——
唯一看得见的东西是图片，所以这条路上必须由服务端把页面变成 PNG。

为什么用 pypdfium2（约 8MB 的 wheel，Windows / Linux 都有预编译包）：
`pricing.count_pages` 是手写的纯标准库解析器，那是为了「绝对不抛异常、绝对不加依赖」，
它只需要数页数。**光栅化是另一件事**，自己写一个 PDF 渲染器不现实；
而 LibreOffice / chromium 那一套（见合作者给的 kkFileView 包，解压 1.3GB）拿到这里
是纯亏 —— 我们要渲染的只有 pdf / jpg / png，一个 8MB 的 wheel 就够，
且不需要另起一个 Java 服务。

取值一律往「宁可不给，也不给一张错的」那边靠：
· 渲染失败回 None，由上层给一句人话 —— 绝不发半张图；
· 页数夹到 MAX_PAGES：一份 50 页的文档一次发 50 张图 = 刷屏 + 被平台限流。
"""
import io

from config import logger

#   一次最多发几页。手机 QQ 里连发六张已经是「一大片」，再多就该去网页看。
MAX_PAGES = 6
#   1.6 倍 ≈ 950px 宽（A4）。手机屏上字看得清，单页 PNG 通常 100–300KB，
#   远在平台图片大小限制之内。调大只会让发送变慢、看不出差别。
RENDER_SCALE = 1.6

IMAGE_EXTENSIONS = ('png', 'jpg', 'jpeg')


def _extension(path):
    name = getattr(path, 'name', '') or str(path)
    return name.rsplit('.', 1)[-1].lower() if '.' in name else ''


def is_image(path):
    return _extension(path) in IMAGE_EXTENSIONS


def doc_pages(path):
    """这份文档有几页。图片恒为 1；读不出来时回 None。

    刻意不抛异常：调用方在发消息的中途，一个坏 PDF 不能把整条命令打断
    （与 `pricing.count_pages` 同一条纪律）。
    """
    if is_image(path):
        return 1
    try:
        import pypdfium2 as pdfium
        with open(str(path), 'rb') as fh:
            doc = pdfium.PdfDocument(io.BytesIO(fh.read()))
        return len(doc)
    except Exception as exc:                      # noqa: BLE001 —— 见上面那段
        logger.warning('预设文档页数读不出：%s', exc.__class__.__name__)
        return None


def render_page(path, page=1, scale=RENDER_SCALE):
    """把第 `page` 页（1 基）渲染成 PNG 字节；失败回 None。

    图片**原样返回**（不解码再编码）：JPEG 重新存成 PNG 只会更大更慢，
    而 QQ 两边都认。
    """
    try:
        if is_image(path):
            # 图片只有一页，page 只能是 1 —— 传 2 说明调用方算错了页数，
            # 给 None 让上层说「没有这一页」，而不是把第 1 页冒充成第 2 页。
            if int(page) != 1:
                return None
            with open(str(path), 'rb') as fh:
                return fh.read()

        import pypdfium2 as pdfium
        with open(str(path), 'rb') as fh:
            doc = pdfium.PdfDocument(io.BytesIO(fh.read()))
        index = int(page) - 1
        if index < 0 or index >= len(doc):
            return None
        bitmap = doc[index].render(scale=float(scale)).to_pil()
        out = io.BytesIO()
        # optimize=True：同样的画面小 20% 左右，而这是走流量发出去的东西。
        bitmap.save(out, format='PNG', optimize=True)
        return out.getvalue()
    except Exception as exc:                      # noqa: BLE001 —— 渲染失败一律收口
        logger.warning('预设文档渲染失败：%s', exc.__class__.__name__)
        return None
