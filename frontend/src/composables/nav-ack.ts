import { nextTick } from 'vue'
import { NavigationFailureType, isNavigationFailure, useRouter } from 'vue-router'
import { armTargetOf, useRouteVeil, willSwapRoute } from '@/composables/route-veil'

/** 导航起手的应答：路由**一开始**切换，就让换场覆盖层进入闭锁（闸板开始合），
 *  并在 <html> 上挂 data-nav="pending"；换场走完或导航作废时摘掉。
 *
 *  为什么要在起手时就动：点了导航之后，路由并不当帧提交 —— 目标页的脚本可能要现取，
 *  守卫里也可能有一次往返。这一段里换场的 Transition 还没起，如果等它才合闸板，
 *  画面上就什么都没发生，用户读到的是「没点上」（实测这段能到一秒上下）。
 *  路由提交那一刻才有东西可**换**，但**回应**不必等到那一刻：闭锁是盖住旧页，
 *  旧页此刻就在；等提交之后再让 Transition 来认领这场闭锁（见 route-veil.ts 的 arm / begin）。
 *  屏幕正中的路由牌报的是目标页，所以它只表示「收到，正在去」，不假装已经到了。
 *
 *  不起手的两种导航：首次导航（没有旧页，外壳那层 Transition 还没挂上），
 *  以及不换组件的导航（只改查询参数或锚点）—— 后者没有离场，不会有谁来认领，
 *  起手了就只能让闸板合一下再退回去。
 *
 *  作废的三个出口：afterEach 带着失败（被守卫拦下、重复点了当前页）；
 *  路由提交了却没有人认领；onError 兜守卫抛错。
 *  三处都漏掉的话，下一次 beforeEach 也会重新起手，看门狗到点也会复位，
 *  不会留下一块永远盖着的闸板。
 *
 *  **连点不算作废**：手快连点两下，先起手的那次导航会被后一次顶掉（vue-router 把它标成
 *  cancelled），但它不是失败 —— 后一次已经在起手、马上就会提交。把它当失败去退闸板，
 *  闸板会合到一半退回去、再合一次，正是连点时最不该看到的抽动。 */
export function useNavigationAck(): void {
  if (typeof document === 'undefined') return
  const router = useRouter()
  const veil = useRouteVeil()

  router.beforeEach((to, from) => {
    if (!willSwapRoute(to, from)) return
    const { profile, target } = armTargetOf(to, from)
    veil.arm(profile, target)
  })

  router.afterEach(async (_to, _from, failure) => {
    if (failure) {
      if (!isNavigationFailure(failure, NavigationFailureType.cancelled)) veil.abort()
      return
    }
    // 路由提交了。认领（before-leave）发生在提交之后的那一次渲染里，所以等本轮渲染结束再判断：
    // 那时还没人认领，就说明这次导航不会换组件，不会有 Transition 来接手。
    await nextTick()
    veil.abort()
  })

  router.onError(() => veil.abort())
}
