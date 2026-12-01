import { onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { prefersReducedMotion } from './reduced-motion'

/** 数值变化反馈：被观察的值**真的变了**才亮一下，亮的是数字自己。
 *
 *  三条与"别把它做成定时闪烁"直接相关的设计：
 *
 *  1. **只在变化时触发**，不按时间触发。看板每 20 秒轮询一次，如果按"刷新了"就亮，
 *     那每隔 20 秒全屏的格子一起眨一下 —— 那是最糟的一类动效（无信息、有干扰、
 *     还停不下来）。这里看的是值本身，没变就什么都不发生。
 *  2. **用 class 切换 + transition，不用 animation。** 同一批元素上已经有
 *     .motion-stagger 挂着 animation-delay，再来一条 animation 会互相顶掉
 *     （同属性、同时长、后写的赢），表现成"要么不跳、要么入场延迟失效"。
 *     transition 走的是另一条通道，两者可以共存。
 *  3. **减少动效下直接不跳。** 这条反馈是锦上添花（数字已经变了），
 *     不值得为它破一次纪律 —— 不是"跳小一点"。
 *
 *  用法：`const ticking = useValueTick(() => props.value)`，
 *  然后把 `.value-tick--on` 按需挂到数字元素上。
 */
export function useValueTick(
  source: () => unknown,
  { holdMs = 420, skipFirst = true }: { holdMs?: number; skipFirst?: boolean } = {},
): Ref<boolean> {
  const ticking = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let seen = 0

  watch(source, () => {
    // 首次变化是**数据到达**（占位值 → 真实值），不是"更新"。这一跳的语义是
    // "你正在看的这个数变了"，而第一次有值时还没有"你正在看的"那个数 ——
    // 让它在骨架屏收尾时再闪一下，读到的是"页面在抖"。
    seen += 1
    if (skipFirst && seen === 1) return
    if (prefersReducedMotion.value) return
    ticking.value = true
    if (timer !== undefined) clearTimeout(timer)
    timer = setTimeout(() => {
      timer = undefined
      ticking.value = false
    }, holdMs)
  })

  onBeforeUnmount(() => {
    if (timer !== undefined) clearTimeout(timer)
  })

  return ticking
}

/** 打字机的字间间隔（ms）。
 *
 *  这个值不进 tokens.css：它不是"过渡时长"，没有一条 CSS 曲线能表达"每 24ms 落一个字"。
 *  24ms 是等宽字体下一眼能看出"在敲"、又不至于慢到要等的档位 —— 再快就是瞬间出现，
 *  再慢（40ms 以上）一行 20 字的读数要 800ms，读者会先失去耐心。
 *
 *  **它不是动画时长**，所以不适用 tokens.css 里"交互反馈 < 200ms"那条规矩：
 *  整行打完的时长由字数决定，语义是"这条读数正在被写入"。 */
export const TYPE_MS = 24

/** 逐字打出文本。用于**编号读数**这类短、等宽、语义是"被写进去"的字符串。
 *
 *  三条边界，都是这套语言里已经定过的：
 *  1. **只给编号读数用**（空态编号、试算金额）。正文、表单标签、订单号一律不用 ——
 *     那些是要读准的东西，打字过程会把它们短暂变成不可读的残字。
 *  2. 减少动效下**直接给全量文本**，不是"打快一点"。位移和闪烁都撤掉，
 *     但"这段文字存在"这件事必须立刻成立。
 *  3. 值变化时从头打。同一时刻只有最后一次运行有效（run 号闸门）——
 *     轮询/防抖让源值连变时，旧的那次必须当场作废，否则两行字会叠在一起。
 */
export function useTypewriter(
  source: () => string,
  { skipFirst = false, typeMs = TYPE_MS }: { skipFirst?: boolean; typeMs?: number } = {},
): { text: Ref<string>; typing: Ref<boolean> } {
  const text = ref('')
  const typing = ref(false)
  let timer: ReturnType<typeof setTimeout> | undefined
  let run = 0
  let seen = 0

  function stop(): void {
    if (timer !== undefined) {
      clearTimeout(timer)
      timer = undefined
    }
    typing.value = false
  }

  function play(value: string): void {
    stop()
    run += 1
    const id = run
    if (prefersReducedMotion.value) {
      text.value = value
      return
    }
    typing.value = true
    text.value = ''
    let i = 0
    const step = (): void => {
      if (id !== run) return
      i += 1
      text.value = value.slice(0, i)
      if (i < value.length) {
        timer = setTimeout(step, typeMs)
      } else {
        timer = undefined
        typing.value = false
      }
    }
    timer = setTimeout(step, typeMs)
  }

  watch(
    source,
    (value) => {
      seen += 1
      // skipFirst：首次是"数据到达"，不是"数据更新"。与 useValueTick 同一口径 ——
      // 骨架屏收尾时打一遍字，读到的是"页面在抖"。
      if (skipFirst && seen === 1) {
        stop()
        text.value = value
        return
      }
      play(value)
    },
    { immediate: true },
  )

  onBeforeUnmount(stop)

  return { text, typing }
}
