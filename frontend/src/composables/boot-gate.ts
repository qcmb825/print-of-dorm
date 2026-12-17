/** 开屏层（index.html 里的 #boot）走到哪一步了 —— 给应用里的东西问「它让开了没有」。
 *
 *  开屏层比应用先执行，也不在 Vue 的树里，应用只能看 DOM 才知道它的状态。
 *  这里用 MutationObserver 盯两件**真实发生**的事，不用定时器去猜（ROUTE_TRANSITION 第 4 节：
 *  不要用一份计时器猜测另一层已经结束 —— 猜早了会叠在一起，猜晚了会空等）：
 *    · 'exit' —— 面板开始扫开（#boot 被写上 data-phase="exit"）。页面正从面板下露出来，
 *                首屏的装配该在这一刻起步，让内容是「跟着面板的让开长出来的」，不是等它扫完才动；
 *    · 'gone' —— 那一层被整个摘掉。到这一刻屏幕上才没有盖在页面上的东西，
 *                浮层（弹窗、提示）从现在起才轮得到出场。
 *  后者是前者的必然结果，所以等 'gone' 的调用方在 'exit' 时继续等，反之立即兑现。
 *  开屏层已经不在时（这一段先于应用执行完）两个阶段都立即兑现。 */
export type BootStage = 'exit' | 'gone'

interface Waiter {
  stage: BootStage
  resolve: () => void
}

let waiters: Waiter[] = []
let observer: MutationObserver | undefined

/** 现在走到了哪一步；开屏层还盖着就是 null。 */
function stageNow(): BootStage | null {
  const boot = document.getElementById('boot')
  if (!boot) return 'gone'
  return boot.dataset.phase === 'exit' ? 'exit' : null
}

function reached(now: BootStage, want: BootStage): boolean {
  return now === 'gone' || want === 'exit'
}

function flush(): void {
  const now = stageNow()
  if (now === null) return
  waiters = waiters.filter((waiter) => {
    if (!reached(now, waiter.stage)) return true
    waiter.resolve()
    return false
  })
  // 没人等了就把观察者收掉：它只为这一刻存在，开屏层摘掉之后再也不会有事件。
  if (waiters.length === 0) {
    observer?.disconnect()
    observer = undefined
  }
}

export function whenBoot(stage: BootStage): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  return new Promise<void>((resolve) => {
    waiters.push({ stage, resolve })
    if (!observer) {
      observer = new MutationObserver(flush)
      // 属性变化 = 面板开始扫开；body 的子节点增删 = 那一层被摘掉。
      const boot = document.getElementById('boot')
      if (boot) observer.observe(boot, { attributes: true, attributeFilter: ['data-phase'] })
      observer.observe(document.body, { childList: true })
    }
    flush()
  })
}
