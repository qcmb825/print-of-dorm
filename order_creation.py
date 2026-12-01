"""Create file-backed orders after their uploads are completely saved.

The service takes the actor explicitly so direct, chunked, prepared and bot entry
points share one transaction without depending on Flask's request context.
"""

import os

from config import DUPLEX_MIXED, ORDER_LOG_CREATE, ORDER_SOURCE_WEB, ST_UNPRICED, logger
from db import get_db, insert_order_row, log_order_event
import pricing


def batch_order_filename(entries):
    """Keep the legacy summary column useful when one order contains many files."""
    if not entries:
        return ''
    if len(entries) == 1:
        return entries[0]['name']
    return '%s 等 %d 份文件' % (entries[0]['name'][:60], len(entries))


def insert_order_files_with_options(conn, order_id, files):
    """Insert per-file option snapshots; the caller owns the transaction."""
    for index, entry in enumerate(files):
        conn.execute('''
            INSERT INTO order_files (order_id, filename, file_path, size, pages, sort_order,
                                     color_type, duplex, copies, price_item_id,
                                     price_item_name, paper_name, paper_remark)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ''', (order_id, entry.get('filename') or '', entry.get('file_path') or '',
              entry.get('size'), entry.get('pages'), index,
              entry.get('color_type'), entry.get('duplex'), entry.get('copies'),
              entry.get('price_item_id'), entry.get('price_item_name'),
              entry.get('paper_name'), entry.get('paper_remark')))


def create_order_from_saved_files(entries, color, duplex, remark, copies,
                                  item=None, source=ORDER_SOURCE_WEB, *, actor):
    """Create one order from saved files and return ``(id, pickup_code, estimate)``.

    The caller validates names, options and uploads. Any database failure rolls
    back the order and removes every supplied file, because none of them is then
    owned by an order.
    """
    entries = list(entries or [])
    if not entries:
        raise ValueError('create_order_from_saved_files 至少需要一份文件')

    plans = []
    for entry in entries:
        # Presence differs from an explicit None: an omitted key inherits the
        # order-level item, while None means this file deliberately has no item.
        plan_item = entry['item'] if 'item' in entry else item
        plan_duplex = pricing.normalize_duplex(
            entry['duplex'] if entry.get('duplex') else duplex)
        plan_copies = copies if entry.get('copies') is None else entry.get('copies')
        try:
            plan_copies = int(plan_copies)
        except (TypeError, ValueError):
            plan_copies = 1
        if plan_copies < 1:
            plan_copies = 1
        # Validated routes reject this combination. Keep the direct-call fallback
        # consistent with pricing, and make the otherwise silent downgrade visible.
        if plan_duplex == 'double' and plan_item and not pricing.supports_duplex(plan_item):
            logger.warning('建单兜底：档位「%s」不支持双面，第 %s 份的 duplex 已降为 single —— '
                           '正常路径应由 resolve_price_item/resolve_preset_item 先报错拦住',
                           pricing.format_item_label(plan_item), len(plans) + 1)
            plan_duplex = 'single'
        plan_color = entry.get('color')
        if plan_color not in ('black', 'color'):
            plan_color = color if color in ('black', 'color') else 'black'
        plans.append({'item': plan_item, 'copies': plan_copies,
                      'duplex': plan_duplex, 'color': plan_color})

    conn = None
    try:
        conn = get_db()
        total_pages = 0
        notes = []
        for entry in entries:
            pages, note = pricing.count_pages(entry['path'], entry['name'])
            entry['pages'] = pages
            notes.append('%s=%s' % (entry['name'],
                                    pages if pages is not None else note))
            if pages:
                total_pages += pages
            if not entry.get('size'):
                size_path = entry.get('path')
                try:
                    entry['size'] = os.path.getsize(size_path) if size_path else None
                except OSError:
                    entry['size'] = None

        # No readable pages is different from a real zero-page document: only the
        # former must suppress the estimate instead of presenting a misleading 0.
        pages_for_estimate = total_pages or None
        est_price, _est_files, est_reason = pricing.estimate_for_files(conn, [
            {'pages': entry.get('pages'), 'copies': plan['copies'],
             'duplex': plan['duplex'], 'item': plan['item']}
            for entry, plan in zip(entries, plans)
        ])
        if est_price is None:
            logger.info('订单预估价为空（%s / %s）：文件=%s', '，'.join(notes), est_reason,
                        batch_order_filename(entries))

        # Legacy order columns remain a summary: total copies, mixed duplex and
        # the first file's option snapshot. order_files is authoritative per file.
        duplexes = {plan['duplex'] for plan in plans}
        order_duplex = duplexes.pop() if len(duplexes) == 1 else DUPLEX_MIXED
        total_copies = sum(plan['copies'] for plan in plans)
        first = plans[0]
        first_color = pricing.item_color(first['item']) if first['item'] else first['color']
        order_id, pickup_code = insert_order_row(conn, {
            'user_id': actor['id'],
            'filename': batch_order_filename(entries),
            'file_path': entries[0]['path'],
            'color_type': first_color,
            'duplex': order_duplex,
            'remark': remark,
            'status': ST_UNPRICED,
            'copies': total_copies,
            'paper_type_id': None,
            'paper_name': first['item']['paper'] if first['item'] else None,
            'paper_remark': first['item']['note'] if first['item'] else None,
            'price_item_id': first['item']['id'] if first['item'] else None,
            'price_item_name': pricing.format_item_label(first['item']) if first['item'] else None,
            'source': source,
            'est_price': est_price,
            'est_pages': pages_for_estimate if est_price is not None else None,
        })
        insert_order_files_with_options(conn, order_id, [
            {'filename': entry['name'], 'file_path': entry['path'],
             'size': entry.get('size'), 'pages': entry.get('pages'),
             'color_type': pricing.item_color(plan['item']) if plan['item'] else plan['color'],
             'duplex': plan['duplex'],
             'copies': plan['copies'],
             'price_item_id': plan['item']['id'] if plan['item'] else None,
             'price_item_name': pricing.format_item_label(plan['item']) if plan['item'] else None,
             'paper_name': plan['item']['paper'] if plan['item'] else None,
             'paper_remark': plan['item']['note'] if plan['item'] else None}
            for entry, plan in zip(entries, plans)
        ])
        log_order_event(
            conn, order_id, actor['id'], actor['role'], ORDER_LOG_CREATE,
            '上传文件「%s」并提交打印%s'
            % (batch_order_filename(entries),
               describe_print_options(total_copies, first['item'], plans)),
        )
        conn.commit()
        return order_id, pickup_code, est_price
    except Exception:
        if conn is not None:
            conn.rollback()
        for entry in entries:
            save_path = entry.get('path')
            if save_path and os.path.exists(save_path):
                try:
                    os.remove(save_path)
                except OSError:
                    logger.warning('清理孤儿文件失败: %s', os.path.basename(save_path))
        raise
    finally:
        if conn is not None:
            conn.close()


def describe_print_options(copies, item, plans=None):
    """Describe the submitted options without erasing mixed per-file values."""
    if not plans or len(plans) <= 1:
        parts = []
        if copies is not None:
            parts.append('%s 份' % copies)
        if item:
            parts.append('价目项「%s」' % pricing.format_item_label(item))
        return ('，' + '，'.join(parts)) if parts else ''
    signature = {(plan['copies'], plan['duplex'],
                  plan['item']['id'] if plan['item'] else None) for plan in plans}
    head = '，%d 份文件，共 %s 份' % (len(plans), copies)
    if len(signature) > 1:
        return head + '，混合参数（逐份见文件清单）'
    only = plans[0]['item']
    if only:
        return head + '，每份都是价目项「%s」' % pricing.format_item_label(only)
    return head + '，没选价目项'
