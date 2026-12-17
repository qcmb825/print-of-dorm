import { computed, onBeforeUnmount, onMounted, ref, watch, type Ref } from 'vue'
import { prefersReducedMotion } from './reduced-motion'
import { revealDelayMs } from './route-veil'

/** 读数滚动：一格读数上的数字，从上一次的读数滚到新的读数（仪表的指针摆过去，不是数字闪一下）。
 *
 *  三条边界：
 *  1. **只滚「裸的量」**：数值前后只能挂货币、百分号、单位符号这类记号（¥3.50 / 75% / 12）。
 *     夹在句子里的数字（「第 1 名」「共 3 条」）不滚 —— 滚动的中间态会读成一句错话
 *     （「第 0 名」），而读数要的是准。
 *  2. **中间值都是真值的插值**：从上一个真实读数单调走到新的真实读数，不经过随机的数字。
 *     首次出现时从零摆到读数 —— 仪表刚通电那一下。
 *  3. 减少动效下**直接落到新读数**：滚动是指针的大幅摆动，正是该撤的那一类；读数本身照常更新。
 *
 *  用法：`const text = useRollText(() => props.value)`，模板里输出 text。
 *  变化来得比滚动还快时（轮询、连点），从当前显示的位置续着滚，不从头再来。 */
const ROLL_MS = 520

/** 一格读数拆成「前缀 / 数值 / 后缀」。拆不出数值，或数值不是普通的十进制写法时返回 null。 */
function parse(value: string): { head: string; num: number; decimals: number; grouped: boolean; tail: string } | null {
  const match = /^([^\d]*?)(-?\d+(?:,\d{3})*(?:\.\d+)?)(.*)$/.exec(value)
  if (!match) return null
  const [, head, raw, tail] = match
  // 后缀里还有数字的（时间戳、编号、区间）不是一个量，整串原样显示。
  if (/\d/.test(tail)) return null
  // 前导零、带逗号却不成组这类写法，重新格式化会把它改掉 —— 那是要原样显示的东西，不滚。
  if (/^0\d/.test(raw.replace(/^-/, ''))) return null
  if (raw.includes(',') && !/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(raw)) return null
  const decimals = (raw.split('.')[1] ?? '').length
  return { head, num: Number(raw.replace(/,/g, '')), decimals, grouped: raw.includes(','), tail }
}

function format(shape: NonNullable<ReturnType<typeof parse>>, num: number): string {
  const body = shape.grouped
    ? Math.abs(num).toLocaleString('en-US', {
        minimumFractionDigits: shape.decimals,
        maximumFractionDigits: shape.decimals,
      })
    : Math.abs(num).toFixed(shape.decimals)
  return `${shape.head}${num < 0 ? '-' : ''}${body}${shape.tail}`
}

/** 前缀里只许出现记号，不许出现文字（汉字、字母）：有文字就是一句话，不是一个量。 */
const MARKS_ONLY = /^[\s¥￥$€£%‰]*$/

export function useRollText(
  source: () => string | number | null | undefined,
  /** wait：换场盖着的时候挂上来的读数，等面板让开再摆（见 route-veil.ts 的 whenRevealed）。
   *  不传就是挂上即摆。 */
  options: { wait?: () => Promise<boolean> } = {},
): Ref<string> {
  const plain = (): string => {
    const value = source()
    return value === null || value === undefined ? '' : String(value)
  }

  const shown = ref(plain())
  const target = ref(plain())
  let shape = parse(target.value)
  let shownNum = shape?.num ?? 0
  let fromNum = shownNum
  let startAt = 0
  let raf = 0
  let alive = true

  function stop(): void {
    if (raf) cancelAnimationFrame(raf)
    raf = 0
  }

  function frame(now: number): void {
    // startAt 可以落在将来（露面之前的空等）：那一小段里读数停在零上。
    const t = Math.min(1, Math.max(0, (now - startAt) / ROLL_MS))
    // 前段快、尾段慢：指针摆过去之后在读数上稳住，而不是匀速爬到。
    const eased = 1 - (1 - t) * (1 - t) * (1 - t)
    shownNum = fromNum + (shape!.num - fromNum) * eased
    shown.value = format(shape!, shownNum)
    if (t < 1) {
      raf = requestAnimationFrame(frame)
    } else {
      raf = 0
      shownNum = shape!.num
      shown.value = target.value
    }
  }

  function roll(next: string): void {
    const nextShape = parse(next)
    const sameQuantity =
      nextShape !== null &&
      shape !== null &&
      nextShape.head === shape.head &&
      nextShape.tail === shape.tail &&
      nextShape.decimals === shape.decimals &&
      nextShape.grouped === shape.grouped
    target.value = next
    // 不滚的三种：拆不出量、前后不是同一个量（单位或格式变了）、系统要求减少动效。
    if (!nextShape || !MARKS_ONLY.test(nextShape.head) || !sameQuantity || prefersReducedMotion.value) {
      stop()
      shape = nextShape
      shownNum = nextShape?.num ?? 0
      shown.value = next
      return
    }
    shape = nextShape
    fromNum = shownNum
    startAt = performance.now()
    stop()
    raf = requestAnimationFrame(frame)
  }

  // 首次出现：数值先摆在零上，挂载后摆到读数。首帧就是零的话什么都不用做。
  // 换场里挂上来的那一刻闸板还盖着，所以先等露面，再留出与整块入位相同的一段延迟
  // （面板让开后闸板还盖着 --veil-hold），指针是在读数被看见之后才摆的。
  onMounted(async () => {
    const waited = options.wait ? await options.wait() : false
    if (!alive) return
    if (shape && MARKS_ONLY.test(shape.head) && shape.num !== 0 && !prefersReducedMotion.value) {
      shownNum = 0
      shown.value = format(shape, 0)
      fromNum = 0
      startAt = performance.now() + (waited ? revealDelayMs() : 0)
      stop()
      raf = requestAnimationFrame(frame)
    }
  })

  watch(computed(plain), roll)
  onBeforeUnmount(() => {
    alive = false
    stop()
  })
  return shown
}
