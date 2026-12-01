import { onBeforeUnmount, ref, type Ref } from 'vue'
import { prefersReducedMotion } from './reduced-motion'

/** 断路器跳闸后的复位时间（ms）。要盖住最长的那一段跳闸动画（斜纹带 + 边框闪），
 *  否则类会在动画中途被摘掉，读到的是"闪了一下就没了"。 */
const TRIP_MS = 600

/** 断路器跳闸：**一次性**的错误反馈，取代通用的 shake。
 *
 *  `trip()` 只置一个布尔，视觉全在 CSS（`.trip--on`）。连续失败时每次都重播 ——
 *  跳闸是"这一下坏了"，不是"一直坏着"，所以它必须每次都能重新触发。
 *  减少动效下不置位：错误本身由文案与颜色承担，动画只是加粗。
 *
 *  重播**不靠 rAF 切类**：那种写法在 rAF 被冻结的环境里一次都不播（不报错）。
 *  这里改成：置位后直接用 WAAPI 在宿主上跑一遍，动画本身不依赖 rAF 调度。
 *  类名仍然保留，因为斜纹带是伪元素画的 —— WAAPI 碰不到伪元素，
 *  所以那条带子走 CSS transition（transition 由样式引擎驱动，不靠 rAF）。
 */
export function useBreakerTrip(): {
  tripped: Ref<boolean>
  trip: (host?: HTMLElement | null) => void
} {
  const tripped = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined

  function trip(host?: HTMLElement | null): void {
    if (prefersReducedMotion.value) return
    if (timer !== undefined) clearTimeout(timer)
    // 先归零再在**同步的下一拍**置位：同一帧内 true→true 不会重播 transition，
    // 必须真的经历一次 false。用微任务而不是 rAF —— 后者在后台会停。
    tripped.value = false
    void Promise.resolve().then(() => {
      tripped.value = true
    })
    // 边框闪一下（伪元素之外的那一圈）。WAAPI 在这里可用，且不依赖 rAF。
    if (host && typeof host.animate === 'function') {
      host.animate(
        [{ borderColor: 'var(--err)' }, { borderColor: '' }],
        { duration: 240, easing: 'ease-out' },
      )
    }
    timer = setTimeout(() => {
      timer = undefined
      tripped.value = false
    }, TRIP_MS)
  }

  onBeforeUnmount(() => {
    if (timer !== undefined) clearTimeout(timer)
  })

  return { tripped, trip }
}
