/** 管理端页面级动效的补充小件（只给 views/staff 下的页面用）。
 *
 *  地基有两层：@/composables/motion 的零件（数字滚动、露面时机、装配序列、.motion-stagger），
 *  以及 @/composables/page-motion 的一次性动作（WAAPI：行入位、扫描复核、保存合闸线）。
 *  管理端几页把它们接起来时还缺几样「响应式 + 走 CSS」的配角，收在这里，免得每页各写一遍：
 *  · useRevealed / staggerClass —— 「这一页露面了、所在的那一块落座了」，以及等它入场的清单；
 *  · rowEnterProps / replay —— 表格行的走纸（NDataTable 自己渲染的行，挂不上一对一的动画调用），
 *    和让一段入场重播；
 *  · RollReadout —— 列表里（v-for 或渲染函数里）的单个滚动读数。
 *
 *  与 composables/page-motion 的分工：那边是一句调用播一段、演完不留状态；这边管的是
 *  「什么时候开始」（露面时机）和「类驱动的入场」（挂在表格行属性上的关键帧）。
 *
 *  时长与曲线一律读 tokens.css 的 --motion-*（读的时候认单位，见 composables/motion-token.ts），
 *  这里不出现裸的毫秒或曲线；每一件在系统要求减少动效时都有自己的退路。 */
import {
  defineComponent,
  h,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  type CSSProperties,
  type PropType,
  type Ref,
} from 'vue'
import { prefersReducedMotion, revealDelayMs, useRollText, whenRevealed } from '@/composables/motion'
import { motionTokenMs } from '@/composables/motion-token'

/* ── 表格行的走纸 ────────────────────────────────────────────────────────
 * NDataTable 的行由组件自己渲染，套不上 TransitionGroup，也拿不到每一行的元素引用去逐个
 * element.animate()；所以入场挂在行属性上（row-props）：新进来的行滑进来，
 * 翻页 / 换筛子时整批逐排出现。关键帧用的是装配里行的那一副（asm-row-in，见 base.css）；
 * 减少动效下换成一次淡入（motion-reduce 那一支），位移撤掉。 */
export const ROW_ENTER_CLASS =
  'animate-[asm-row-in_var(--motion-dur-slow)_var(--motion-ease-out)_both] '
  + 'motion-reduce:animate-[motion-enter-fade_var(--motion-dur-fast)_var(--motion-ease-out)_both]'

/** 行入场的属性。staggered：整批换纸时按行序错开一步（十排之后不再往后推，与装配同一个上限）；
 *  不排延迟的就是「在哪一行就当场走纸进来」。减少动效下不排延迟：那一支只剩淡入，
 *  再让后面的行在延迟里等着透明，读成「卡了一下才出来」。 */
export function rowEnterProps(
  index: number,
  staggered: boolean,
): { class: string; style?: CSSProperties } {
  const delay = staggered && !prefersReducedMotion.value
  return {
    class: ROW_ENTER_CLASS,
    style: delay ? { animationDelay: `calc(${Math.min(index, 9)} * var(--motion-step))` } : undefined,
  }
}

/** 露面之前先占位不显示、露面之后换上错峰入场的类名（给 .motion-stagger 的容器用）。
 *
 *  数据多半在换场盖着的时候就到了，那时错峰入场播出来没人看见。所以容器的直接子元素
 *  先压成透明（占位，高度不变），等到时机再把 .motion-stagger 换上 —— 它的动画带 backwards
 *  填充，延迟里的项本来就是透明的，换上去的那一帧不会闪。
 *  **只给嵌在面板里的清单用**：清单的项自己若也是装配里的整块（.panel），两套入位会打架，
 *  见 AuditView 里的说明。 */
export function staggerClass(revealed: boolean): string {
  return revealed ? 'motion-stagger' : '[&>*]:opacity-0'
}

/** 让一段已经播过的入场重播：先摘掉（这一下是瞬时的），下一拍再挂回。
 *  中间强制读一次布局 —— 不经过这一步，两次改动会并进同一帧，动画不会重新开始。
 *  不用 rAF：它在后台标签页里会整个停住。减少动效下不折腾，直接停在终态。 */
export async function replay(toggle: Ref<boolean>, el?: HTMLElement | null): Promise<void> {
  if (prefersReducedMotion.value) return
  toggle.value = false
  await nextTick()
  if (el) el.getBoundingClientRect()
  toggle.value = true
}

/** 从面板让开到第一块整块落座：样式那边是「停留 + 三个半装配步进」起步（revealDelayMs），
 *  再加一整段落座的时长。读不到时按零算，最坏的结果是块里的东西早动一点。 */
function seatDelayMs(): number {
  return revealDelayMs() + motionTokenMs('--motion-dur-rack', 0)
}

/** 露面之后的时机。
 *
 *  块里的东西（图表生长、逐行打出、数字滚动）要等人看得见再动：换场盖着的时候挂上来的
 *  那一批，前半截会全演在闸板底下。装配只管整块入位，而嵌在块里的东西是跟着外层那一块
 *  一起入位的（见 RouteTransition 的 assemble）—— 所以块里的第二拍要排在整块落座之后
 *  （seat: true，默认），否则两段动作叠在一起，读成「抖了一下」。
 *
 *  seat: false 只等面板让开后那一段，给**不参与装配**的清单用（祖先挂了 data-asm-skip）：
 *  那种清单自己没有「外层那一块」可等，它的逐项入场就是第一拍。
 *
 *  - 没被换场盖着（就地挂上、冷启动时开屏层已经让开）：立即兑现。页面里就地出现的东西
 *    不该平白慢半拍。
 *  - 减少动效下同样立即兑现：没有第二拍可等，也不设「先藏后亮」那一段。
 *  - 被盖着：等面板让开，再留出相应的那一段。
 *
 *  wait 给 useRollText 的 wait 选项用：兑现的是 false —— 等待里已经含了 revealDelayMs
 *  那一段，再报 true 会让数字多等一遍。 */
export function useRevealed(options: { seat?: boolean } = {}): {
  revealed: Ref<boolean>
  wait: () => Promise<boolean>
} {
  const seat = options.seat ?? true
  const revealed = ref(false)
  let timer: number | undefined
  let resolveReady: ((waited: boolean) => void) | undefined
  const ready = new Promise<boolean>((resolve) => {
    resolveReady = resolve
  })

  function settle(): void {
    timer = undefined
    revealed.value = true
    resolveReady?.(false)
  }

  onMounted(() => {
    if (prefersReducedMotion.value) {
      settle()
      return
    }
    void whenRevealed().then((waited) => {
      if (!waited) {
        settle()
        return
      }
      timer = window.setTimeout(settle, seat ? seatDelayMs() : revealDelayMs())
    })
  })
  onBeforeUnmount(() => {
    if (timer !== undefined) window.clearTimeout(timer)
  })
  return { revealed, wait: () => ready }
}

/** 列表里的一个滚动读数。
 *
 *  useRollText 要在组件的 setup 里调用（它挂了 onMounted），而 v-for 与表格的渲染函数
 *  没有各自的 setup —— 所以把它包成一颗最小的组件，一格一个实例。
 *  只滚裸的量（11 / ¥9.50 / 82%）；带文字或编号的字符串原样显示，规则在 roll-up.ts。
 *  首次出现从零摆到读数，之后每次变化从上一次的读数摆过去。 */
export const RollReadout = defineComponent({
  name: 'RollReadout',
  props: {
    value: {
      type: [Number, String] as PropType<number | string>,
      default: '',
    },
    /** 与页面里其它动画同拍的露面时机（useRevealed().wait）。不传就按换场自己的节拍。 */
    wait: {
      type: Function as PropType<() => Promise<boolean>>,
      default: undefined,
    },
  },
  setup(props) {
    const rolled = useRollText(() => props.value, { wait: props.wait ?? whenRevealed })
    return () => h('span', rolled.value)
  },
})
