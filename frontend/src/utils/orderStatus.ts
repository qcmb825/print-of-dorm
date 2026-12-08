/** 订单台「改状态」与「计费」这两颗按钮的可点判据 —— 从组件里抽出来，只为能被测试。
 *
 *  为什么值得单独一个文件：这两组判定必须与后端 `api_update_status` /
 *  `api_price_order` 的分支**逐条对应**，而它们各自有四五条。写漏一条的症状
 *  既不是报错也不是异常，而是「界面上看起来能做、点下去才被 400 顶回来」——
 *  对操作的人来说等于「这系统坏了」。
 *
 *  2026-12 就漏过一条：`statusBlockReason` 少了「已取件」，于是订单台给一张
 *  已经交出去的单照渲染「改状态」下拉，谁点都能看到「可取件」这个选项。
 *  用户报上来的原话是「所有管理员都能让已取件订单的状态变为可取件」——
 *  后端一直是挡着的，挡不住的只是界面。这种「判据漏一条」靠人眼复核很难发现，
 *  所以把判定搬到纯函数里，由 `orderStatus.test.ts` 逐条钉住。
 */
import type { OrderStatus } from '@/api/types'

/** 「这一单归不归我管」要看的两件事。 */
export interface Viewer {
  /** 当前登录账号的 id（未登录不会走到这里，0 兜底）。 */
  userId: number
  /** 是不是默认管理员 —— 不受「仅接单人可动」的限制。 */
  isDefaultAdmin: boolean
}

/** 只看判定用到的那几列，不依赖完整的 Order：列表行、详情、按码核对都能喂进来。 */
export interface OrderGate {
  status: OrderStatus
  claimed_by: number | null
}

/** 这一单归不归自己管（自己接的，或者自己是默认管理员）。
 *  未接单时 `claimed_by` 是 null，而 userId 是个数字，自然对不上。 */
export function canReachOrder(order: Pick<OrderGate, 'claimed_by'>, viewer: Viewer): boolean {
  return viewer.isDefaultAdmin || order.claimed_by === viewer.userId
}

/** 改状态点不动的原因；null 表示可以点。**分支与后端 `api_update_status` 逐条对应**：
 *
 *    ① 待计费           → 只能通过「计费」离开，改状态这条路不给
 *    ② 没接单 / 不是接单人 → 无权（默认管理员不受此限）
 *    ③ 已取件           → 终态，任何状态都改不了
 *
 *  ③ 是后端 `if row['status'] == ST_DONE: 400` 那一条的镜像，**曾经漏过**：
 *  漏掉之后界面上给已取件的单照渲染「改状态」，而纸早就交到学生手上了。
 *  改这条判断时请连 `orderStatus.test.ts` 里那两条用例一起看。
 */
export function statusBlockReason(order: OrderGate, viewer: Viewer): string | null {
  if (order.status === '待计费') return '待计费 · 先填金额'
  if (!canReachOrder(order, viewer)) {
    // 未接单和「别人接的」是两回事：一个是还没轮到自己，一个是轮不到自己
    return order.claimed_by === null ? '尚未接单 · 接单后可改状态' : '已由他人接单 · 仅接单人可改'
  }
  if (order.status === '已取件') return '已取件 · 状态不能再改'
  return null
}

export function canChangeStatus(order: OrderGate, viewer: Viewer): boolean {
  return statusBlockReason(order, viewer) === null
}

/** 计费按钮点不动的原因；null 表示可以点。
 *
 *  分三种而不是一句笼统的「不能计费」：按钮灰在那儿的时候，管理员得知道
 *  下一步该干什么 —— 是去接单，还是去找揽下这单的人。
 *  已取件排最前：取件时钱当面结清了，那是金额的终点。
 */
export function priceBlockReason(order: OrderGate, viewer: Viewer): string | null {
  if (order.status === '已取件') return '已取件 · 金额不可修改'
  if (order.claimed_by === null) return '尚未接单 · 接单后可填金额'
  if (!canReachOrder(order, viewer)) return '已由他人接单 · 仅接单人可计费'
  return null
}

export function canPrice(order: OrderGate, viewer: Viewer): boolean {
  return priceBlockReason(order, viewer) === null
}
