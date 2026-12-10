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

#   单页发出去时最多几页。手机 QQ 里连发六张已经是「一大片」，再多就该走九合一。
MAX_PAGES = 6
#   1.6 倍 ≈ 950px 宽（A4）。手机屏上字看得清，单页 PNG 通常 100–300KB，
#   远在平台图片大小限制之内。调大只会让发送变慢、看不出差别。
RENDER_SCALE = 1.6

#    九合一：3×3 一格一页，一眼看完全貌。超过这么多页的部分只能去网页看。
GRID_COLS = 3
GRID_ROWS = 3
GRID_MAX_PAGES = GRID_COLS * GRID_ROWS
#    每格缩到 420px 宽：整张 1290×1900 上下，手机里放大能看清标题和大致版式，
#    再大就超过 QQ 对图片的处理尺寸、而且学生只需要「这是个什么」。
GRID_CELL_WIDTH = 420
#    格与格之间的缝。纯白底 + 一条灰缝，比加边框更像「一叠纸」而不是「九张卡」。
GRID_GAP = 2

IMAGE_EXTENSIONS = ('png', 'jpg', 'jpeg')


def _extension(path):
    name = getattr(path, 'name', '') or str(path)
    return name.rsplit('.', 1)[-1].lower() if '.' in name else ''


def is_image(path):
    return _extension(path) in IMAGE_EXTENSIONS


def _open_doc(path):
    import pypdfium2 as pdfium
    with open(str(path), 'rb') as fh:
        return pdfium.PdfDocument(io.BytesIO(fh.read()))


def doc_pages(path):
    """这份文档有几页。图片恒为 1；读不出来时回 None。

    刻意不抛异常：调用方在发消息的中途，一个坏 PDF 不能把整条命令打断
    （与 `pricing.count_pages` 同一条纪律）。
    """
    if is_image(path):
        return 1
    try:
        return len(_open_doc(path))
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

        doc = _open_doc(path)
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


def render_grid(path, max_pages=GRID_MAX_PAGES, cell_width=GRID_CELL_WIDTH):
    """把前几页缩成一格一页、拼成一张「九合一」；失败回 None。

    为什么要这张图：一页一页发的最坏情况是六条消息下去，学生还是不知道
    「这份东西到底长什么样」。一张九合一是一屏看完，代价只有一条消息。

    页数不足 N 时**留白**而不是缩小格子：格子的位置本身在说话——
    第 4 格开始是空的，学生一眼就知道这份只有三页，不用去数。
    """
    try:
        from PIL import Image
        if is_image(path):
            with open(str(path), 'rb') as fh:
                single = Image.open(io.BytesIO(fh.read())).convert('RGB')
            total = 1
            images = [single]
        else:
            doc = _open_doc(path)
            total = len(doc)
            images = []
            for index in range(min(total, max_pages)):
                # 每页按**自己的宽度**缩到 cell_width：A4 和 300×300 的插图
                # 会得到不同的高度，下面统一居中贴进格子。
                width_pt = doc[index].get_size()[0] or 595
                scale = float(cell_width) / float(width_pt)
                images.append(doc[index].render(scale=scale).to_pil().convert('RGB'))
        if not images:
            return None

        # 格子高度取「A4 比例」与「最高那一页」里较大的那个：混合尺寸时
        # 不会把某一格压扁，也不会留一条突兀的白边。
        tallest = max(img.height for img in images)
        cell_w = max(img.width for img in images)
        cell_h = max(tallest, int(cell_w * 1.414))

        width = GRID_COLS * cell_w + (GRID_COLS + 1) * GRID_GAP
        rows_used = (len(images) + GRID_COLS - 1) // GRID_COLS
        height = max(1, rows_used) * cell_h + (max(1, rows_used) + 1) * GRID_GAP
        canvas = Image.new('RGB', (width, height), (255, 255, 255))
        seam = (208, 208, 208)
        # 先铺横向缝，再铺纵向缝 —— 顺序无所谓，都只画在留白区。
        for row in range(rows_used + 1):
            y = row * (cell_h + GRID_GAP)
            canvas.paste(seam, (0, y, width, y + GRID_GAP))
        for col in range(GRID_COLS + 1):
            x = col * (cell_w + GRID_GAP)
            canvas.paste(seam, (x, 0, x + GRID_GAP, height))
        for index, img in enumerate(images):
            row, col = divmod(index, GRID_COLS)
            left = GRID_GAP + col * (cell_w + GRID_GAP) + (cell_w - img.width) // 2
            top = GRID_GAP + row * (cell_h + GRID_GAP) + (cell_h - img.height) // 2
            canvas.paste(img, (left, top))

        out = io.BytesIO()
        canvas.save(out, format='PNG', optimize=True)
        return out.getvalue()
    except Exception as exc:                      # noqa: BLE001
        logger.warning('预设样张九合一渲染失败：%s', exc.__class__.__name__)
        return None
