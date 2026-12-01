import { describe, expect, it } from 'vitest'
import { resolveOrderFileParams } from './orderFiles'

const order = {
  color_type: 'color',
  duplex: 'double',
  copies: 2,
  price_item_id: 4,
  price_item_name: 'A4 · 彩色',
  paper_name: 'A4',
  paper_remark: '70g',
} as const

describe('resolveOrderFileParams', () => {
  it('优先采用文件行里的每一项参数', () => {
    expect(resolveOrderFileParams(order, {
      color_type: 'black',
      duplex: 'single',
      copies: 5,
      price_item_id: 8,
      price_item_name: 'A3 · 黑白',
      paper_name: 'A3',
      paper_remark: '80g',
    })).toEqual({
      colorType: 'black',
      duplex: 'single',
      copies: 5,
      priceItemId: 8,
      priceItemName: 'A3 · 黑白',
      paperName: 'A3',
      paperRemark: '80g',
    })
  })

  it('文件行为空时逐项回退到订单级，并保留未记录的份数', () => {
    expect(resolveOrderFileParams({ ...order, copies: null })).toEqual({
      colorType: 'color',
      duplex: 'double',
      copies: null,
      priceItemId: 4,
      priceItemName: 'A4 · 彩色',
      paperName: 'A4',
      paperRemark: '70g',
    })
  })

  it('订单级 mixed 不会冒充某一份文件的单双面', () => {
    const mixedOrder = { ...order, duplex: 'mixed' } as const
    expect(resolveOrderFileParams(mixedOrder).duplex).toBeNull()
    expect(resolveOrderFileParams(mixedOrder, { duplex: null }).duplex).toBeNull()
    expect(resolveOrderFileParams(mixedOrder, { duplex: 'single' }).duplex).toBe('single')
  })

  it('某一字段有文件级值时不影响其他字段继续回退', () => {
    const params = resolveOrderFileParams(order, { copies: 3 })
    expect(params.copies).toBe(3)
    expect(params.priceItemName).toBe('A4 · 彩色')
    expect(params.duplex).toBe('double')
  })
})
