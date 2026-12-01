import type { ColorType, Duplex, OrderDuplex } from '@/api/types'

export interface OrderParamFallback {
  color_type?: ColorType | null
  duplex?: OrderDuplex | null
  copies?: number | null
  price_item_id?: number | null
  price_item_name?: string | null
  paper_name?: string | null
  paper_remark?: string | null
}

export interface OrderFileParamOverrides {
  color_type?: ColorType | null
  duplex?: Duplex | null
  copies?: number | null
  price_item_id?: number | null
  price_item_name?: string | null
  paper_name?: string | null
  paper_remark?: string | null
}

export interface ResolvedOrderFileParams {
  colorType: ColorType | null
  duplex: Duplex | null
  copies: number | null
  priceItemId: number | null
  priceItemName: string | null
  paperName: string | null
  paperRemark: string | null
}

/** 文件行优先、订单级回退。订单级 mixed 只是聚合标记，不能成为某一份的单双面。 */
export function resolveOrderFileParams(
  order: OrderParamFallback,
  file: OrderFileParamOverrides = {},
): ResolvedOrderFileParams {
  const orderDuplex = order.duplex === 'mixed' ? null : order.duplex ?? null
  return {
    colorType: file.color_type ?? order.color_type ?? null,
    duplex: file.duplex ?? orderDuplex,
    copies: file.copies ?? order.copies ?? null,
    priceItemId: file.price_item_id ?? order.price_item_id ?? null,
    priceItemName: file.price_item_name ?? order.price_item_name ?? null,
    paperName: file.paper_name ?? order.paper_name ?? null,
    paperRemark: file.paper_remark ?? order.paper_remark ?? null,
  }
}
