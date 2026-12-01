import { ref } from 'vue'

/** 系统是否要求减少动效。**响应式**：用户可以在会话中途改系统设置，
 *  所以必须监听 change，不能只读一次 .matches（那会让设置改了也不生效）。 */
export const prefersReducedMotion = ref(false)

if (typeof window !== 'undefined') {
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  prefersReducedMotion.value = mq.matches
  mq.addEventListener('change', (e) => {
    prefersReducedMotion.value = e.matches
    // 从"减少"切回"正常"时把变量归零，避免残留一个非零位移冻在那里
    if (e.matches) {
      document.documentElement.style.removeProperty('--px')
      document.documentElement.style.removeProperty('--py')
    }
  })
}
