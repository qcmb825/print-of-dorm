import { describe, expect, it } from 'vitest'
import {
  canChangeStatus,
  canPrice,
  canReachOrder,
  priceBlockReason,
  statusBlockReason,
  type Viewer,
} from './orderStatus'
import type { OrderStatus } from '@/api/types'

/** 普通管理员（id=7）。 */
const ME: Viewer = { userId: 7, isDefaultAdmin: false }
/** 默认管理员：不受「仅接单人可动」的限制。 */
const BOSS: Viewer = { userId: 1, isDefaultAdmin: true }
/** 另一个普通管理员。 */
const OTHER: Viewer = { userId: 9, isDefaultAdmin: false }

/** 一张「我接的、还在流程里」的单作为基准，逐条按需覆盖。 */
function order(status: OrderStatus = '待打印', claimedBy: number | null = 7) {
  return { status, claimed_by: claimedBy }
}

describe('改状态的可点判据', () => {
  it('已取件是终态：接单人自己、别人、默认管理员，一个都不许改', () => {
    //    这是 2026-12 修的那个洞：判据里漏了「已取件」，
    //    于是订单台给已经交出去的单照渲染「改状态」下拉，点了才被后端 400 顶回来。
    for (const viewer of [ME, OTHER, BOSS]) {
      expect(canChangeStatus(order('已取件'), viewer)).toBe(false)
    }
  })

  it('已取件给出的理由是「状态不能再改」，不是别的分支串台', () => {
    //    专门盯文案：接单人自己应当同时满足 canReachOrder，
    //    若「已取件」那条排在权限判断**之前**，这里就会拿到权限那句话。
    expect(statusBlockReason(order('已取件'), ME)).toBe('已取件 · 状态不能再改')
    expect(statusBlockReason(order('已取件'), BOSS)).toBe('已取件 · 状态不能再改')
  })

  it('待计费只能走计费，改状态这条路不给', () => {
    expect(statusBlockReason(order('待计费'), ME)).toBe('待计费 · 先填金额')
    expect(canChangeStatus(order('待计费'), BOSS)).toBe(false)
  })

  it('没接单要先接单', () => {
    expect(statusBlockReason(order('待打印', null), ME)).toBe('尚未接单 · 接单后可改状态')
    // 默认管理员能改别人的单，但「没接单」这一条对它同样成立吗？
    // 后端是 `claimed_by IS NULL` 先挡（非超管分支），超管则直接放行到状态判断 ——
    // 这里按界面口径：默认管理员不受接单限制。
    expect(canChangeStatus(order('待打印', null), BOSS)).toBe(true)
  })

  it('别人接的单改不动', () => {
    expect(statusBlockReason(order('待打印'), OTHER)).toBe('已由他人接单 · 仅接单人可改')
    expect(canChangeStatus(order('待打印'), OTHER)).toBe(false)
  })

  it('活态 + 自己接的单可以改（默认管理员也可以）', () => {
    for (const status of ['待打印', '打印中', '可取件', '未取件'] as OrderStatus[]) {
      expect(canChangeStatus(order(status), ME)).toBe(true)
      expect(canChangeStatus(order(status), BOSS)).toBe(true)
    }
  })
})

describe('计费的可点判据', () => {
  it('已取件不能改价（取件时钱已当面结清）', () => {
    for (const viewer of [ME, OTHER, BOSS]) {
      expect(canPrice(order('已取件'), viewer)).toBe(false)
    }
    expect(priceBlockReason(order('已取件'), ME)).toBe('已取件 · 金额不可修改')
  })

  it('没接单不能计费', () => {
    expect(priceBlockReason(order('待打印', null), ME)).toBe('尚未接单 · 接单后可填金额')
  })

  it('别人接的单不能计费', () => {
    expect(priceBlockReason(order('待打印'), OTHER)).toBe('已由他人接单 · 仅接单人可计费')
  })

  it('自己接的、没过终态的单可以计费', () => {
    expect(canPrice(order('待打印'), ME)).toBe(true)
    expect(canPrice(order('待计费'), ME)).toBe(true)
  })
})

describe('canReachOrder', () => {
  it('自己接的 / 默认管理员 才算够得着', () => {
    expect(canReachOrder(order('待打印'), ME)).toBe(true)
    expect(canReachOrder(order('待打印'), OTHER)).toBe(false)
    expect(canReachOrder(order('待打印', null), ME)).toBe(false)
    expect(canReachOrder(order('待打印', null), BOSS)).toBe(true)
  })
})
