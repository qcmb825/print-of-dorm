import { describe, expect, it } from 'vitest'
import { studentOrderStatusLabel } from './format'

describe('studentOrderStatusLabel', () => {
  it('未接单的待计费订单明确显示尚未打印', () => {
    expect(studentOrderStatusLabel({ status: '待计费', claimed_by: null })).toBe('待接单 · 尚未打印')
  })

  it('已接单但未计费的订单不会重新显示成待接单', () => {
    expect(studentOrderStatusLabel({ status: '待计费', claimed_by: 7 })).toBe('已接单 · 尚未打印')
  })

  it('其他状态仍使用原始状态文案', () => {
    expect(studentOrderStatusLabel({ status: '待打印', claimed_by: 7 })).toBe('待打印')
    expect(studentOrderStatusLabel({ status: '可取件', claimed_by: 7 })).toBe('可取件')
  })
})
