import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue'
import { prefersReducedMotion } from './reduced-motion'

/** 指针遥测：把指针在视口里的位置报成两格读数，像仪器角上那块一直在跳的坐标窗。
 *
 *  它报的是**真值**（clientX / clientY，取整），只是把已经发生的移动写成数字 ——
 *  这一层是「环境遥测」：页面静止时它什么也不做，指针一动，边角上就有一行东西在跟着报数。
 *
 *  两条边界：
 *  · 只在有悬停指针的设备上出数（触屏上没有「指针停在哪」这件事），没出过数时显示占位；
 *  · 减少动效下不出数：一块每动一下鼠标就重排一行的读数，和会动的装饰是同一类东西。
 *  更新按帧合并（一帧最多写一次），指针事件再密也不会一帧排几次版。 */
const pad = (n: number): string => String(Math.max(0, Math.round(n))).padStart(4, '0')

export function usePointerTelemetry(): { x: Ref<string>; y: Ref<string> } {
  const x = ref('--')
  const y = ref('--')
  let raf = 0
  let lastX = 0
  let lastY = 0

  function write(): void {
    raf = 0
    const nextX = pad(lastX)
    const nextY = pad(lastY)
    if (x.value !== nextX) x.value = nextX
    if (y.value !== nextY) y.value = nextY
  }

  function onMove(event: PointerEvent): void {
    lastX = event.clientX
    lastY = event.clientY
    if (!raf) raf = requestAnimationFrame(write)
  }

  onMounted(() => {
    if (prefersReducedMotion.value || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return
    }
    window.addEventListener('pointermove', onMove, { passive: true })
  })

  onBeforeUnmount(() => {
    window.removeEventListener('pointermove', onMove)
    if (raf) cancelAnimationFrame(raf)
  })

  return { x, y }
}
