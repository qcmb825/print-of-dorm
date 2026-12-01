import { prefersReducedMotion } from './reduced-motion'

/** 数据回响：轮询拿到**变了的数据**时，让页面上那几件装饰动一次。
 *
 *  与换场回响（`:root[data-veil-phase='out']`）是同一套动画、不同的触发通道：
 *  切页时"整页换了一口气"，数据更新时"有货进来了"。两条通道各自独立，
 *  同时发生也只是各播各的（不同属性、不同元素集合，不互相顶掉）。
 *
 *  实现上靠**类名的移除 → 同步的下一拍加回**强制重播。不能只靠 data-* 属性赋值：
 *  属性值变了但选择器始终匹配时，CSS 动画不会重新开始。
 *  用微任务而不是 rAF：后者在后台标签页里会停，而数据回响最常发生的时刻
 *  恰好就是"用户切回来、页面刚刷新"那一拍。
 *  减少动效下直接不挂 —— 这是纯装饰，没有它信息一字不少。
 */
const PULSE_CLASS = 'decor-pulse'
let pulseTimer: ReturnType<typeof setTimeout> | undefined

export function pulseDecor(): void {
  if (typeof document === 'undefined' || prefersReducedMotion.value) return
  const root = document.documentElement
  root.classList.remove(PULSE_CLASS)
  if (pulseTimer !== undefined) clearTimeout(pulseTimer)
  void Promise.resolve().then(() => {
    root.classList.add(PULSE_CLASS)
  })
  pulseTimer = setTimeout(() => {
    pulseTimer = undefined
    root.classList.remove(PULSE_CLASS)
  }, 400)
}
