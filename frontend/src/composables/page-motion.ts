/** 页面级动效的落点：学生端几页里那些「只演一次」的动作（行入位、读数落字、尺条充填、
 *  扫描复核、保存合闸）都从这里走。
 *
 *  统一用 Web Animations API 直接 element.animate()，不切类名。理由与 StatusTag / useBreakerTrip 同一条：
 *  天然可重入，不依赖「先摘类、下一帧再挂」。本仓还有第二条理由：base.css 自己的 @layer utilities
 *  那一段排在 Tailwind 生成的工具类**之后**（tokens.css 先引入 utilities.css；编译产物里核对过这个次序），
 *  同层同特异度下后写的赢 —— 所以 .wo 这类自带 transition 简写的元素，会把模板上的 transition-*
 *  过渡类整个盖掉：订单行原先写的入位与让位过渡类因此不起作用。WAAPI 的样式在级联之外，不受这件事影响。
 *
 *  三条纪律（与 composables/motion 那一套同源）：
 *  1. 时长与曲线**只读 tokens.css 的 --motion-***，这里不出现裸毫秒和裸 cubic-bezier。读不到时长令牌时
 *     才退到一个兜底的毫秒数（WAAPI 只认数字，口径同 RouteTransition 读装配窗口那一句），
 *     读不到曲线令牌时退到关键字曲线 ease-out。
 *  2. 减少动效：位移、缩放、扫描、合闸整件不播；只有「东西出现了」的那一次明暗保留，退成一档快的淡入
 *     （与 base.css 各段减少动效分支同一个口径：不是放慢，是退到静态等价形态）。
 *  3. 关键帧的终点一律写 transform: none，填充只向回（backwards）：演完之后元素上不留任何恒等变换。
 */
import { prefersReducedMotion } from './reduced-motion'
import { motionTokenMs } from './motion-token'
import { revealDelayMs } from './route-veil'

type EaseToken =
  | '--motion-ease-out'
  | '--motion-ease-in-out'
  | '--motion-ease-clamp'
  | '--motion-ease-seat'
  | '--motion-ease-feed'
  | '--motion-ease-back'

/** 读不到曲线令牌时的兜底。只用 CSS 的关键字曲线，不在这里抄一份具体的 cubic-bezier ——
 *  曲线的事实来源只有 tokens.css 一处（时长那边的兜底是数字，因为 WAAPI 只认毫秒）。 */
const EASE_FALLBACK = 'ease-out'

function rootStyle(): CSSStyleDeclaration {
  return getComputedStyle(document.documentElement)
}

/** 读一支时长令牌，换算成毫秒（认单位：构建会把 1250ms 压成 1.25s，见 motion-token.ts）。 */
export function motionMs(token: string, fallback: number): number {
  if (typeof document === 'undefined') return fallback
  return motionTokenMs(token, fallback, rootStyle())
}

/** 读一支曲线令牌。令牌的值本身就是一段 cubic-bezier 文本，WAAPI 认这种写法 ——
 *  曲线的事实来源仍然只有 tokens.css 一处，这里不另抄一份。 */
export function motionEase(token: EaseToken): string {
  if (typeof document === 'undefined') return EASE_FALLBACK
  return rootStyle().getPropertyValue(token).trim() || EASE_FALLBACK
}

export interface MotionTiming {
  /** 时长令牌，如 '--motion-dur-rack' */
  dur: string
  /** 读不到时长令牌时的兜底毫秒数 */
  durFallback: number
  /** 曲线令牌，默认走纸入位那支 */
  ease?: EaseToken
  /** 延迟（毫秒）。依次落位的间隔用 staggerDelay 算，不要在这里写裸数 */
  delay?: number
  /** 填充：默认 backwards（延迟期间停在第一帧）；重读一串本来就在屏上的字时用 none */
  fill?: FillMode
}

/** 同一组东西依次落位时，序号超过这个之后不再往后推 —— 与 RouteTransition 的 ASM_MAX_INDEX 同一个上限，
 *  理由也相同：第二十行不该为它的入场等半秒。 */
export const MAX_STAGGER_INDEX = 11

/** 步进：密的（行、字）用 --motion-step，疏的（面板、卡片）用 --motion-step-assembly。 */
export function stepMs(kind: 'step' | 'step-assembly' = 'step'): number {
  return motionMs(kind === 'step' ? '--motion-step' : '--motion-step-assembly', kind === 'step' ? 34 : 46)
}

/** 第 index 件的延迟。 */
export function staggerDelay(index: number, kind: 'step' | 'step-assembly' = 'step'): number {
  return Math.min(Math.max(index, 0), MAX_STAGGER_INDEX) * stepMs(kind)
}

/** el 所在的那块整块在装配序列里落定，还要多久（毫秒）。
 *
 *  页面里的东西（榜单的行、卡片里的奖品）多半不是装配序列认的「整块」，它们跟着外面那块面板
 *  一起被面板的入位遮着。数据在面板让开之前就到了的时候，行自己的入位如果立刻播，就全演在
 *  还没显形的面板里，面板落定时行早已就位 —— 等于没播。所以先问一句：外面这块在序列里是几号
 *  （RouteTransition 把序号写在 --asm-i 上），等到它落了大半再开始。
 *  不在装配窗口里（.asm-block 已被摘掉）就是 0 —— 就地出现的东西不该平白慢半拍。 */
export function afterAssembly(el: Element | null | undefined): number {
  const block = el?.closest<HTMLElement>('.asm-block')
  if (!block) return 0
  const index = Number(block.style.getPropertyValue('--asm-i'))
  if (!Number.isFinite(index)) return 0
  return (
    revealDelayMs() +
    index * stepMs('step-assembly') +
    motionMs('--motion-dur-rack', 440) * 0.6
  )
}

function canAnimate(el: Element | null | undefined): el is HTMLElement {
  return !!el && typeof el.animate === 'function'
}

/** 播一段一次性动作。减少动效下不播，返回 undefined（调用方不必再自己判一次）。 */
export function play(
  el: Element | null | undefined,
  frames: Keyframe[],
  timing: MotionTiming,
): Animation | undefined {
  if (!canAnimate(el) || prefersReducedMotion.value) return undefined
  return el.animate(frames, {
    duration: motionMs(timing.dur, timing.durFallback),
    easing: motionEase(timing.ease ?? '--motion-ease-out'),
    delay: timing.delay ?? 0,
    fill: timing.fill ?? 'backwards',
  })
}

/** 减少动效下唯一保留的那一下明暗（见文件头第 2 条）：入位淡入、退场淡出。 */
function fade(el: HTMLElement, to: number): Animation {
  return el.animate([{ opacity: 1 - to }, { opacity: to }], {
    duration: motionMs('--motion-dur-fast', 150),
    easing: motionEase('--motion-ease-out'),
    fill: 'backwards',
  })
}

/** 演完（或被打断）之后接着做：Vue 的过渡钩子要等这一声才会收尾。 */
function settle(animation: Animation, done: () => void): void {
  void animation.finished.then(done, done)
}

function run(
  el: Element | null | undefined,
  frames: Keyframe[],
  timing: MotionTiming,
  to: 0 | 1,
  done: () => void,
): void {
  if (!canAnimate(el)) {
    done()
    return
  }
  const animation = prefersReducedMotion.value ? fade(el, to) : play(el, frames, timing)
  if (!animation) {
    done()
    return
  }
  settle(animation, done)
}

/** 入位：按给定的关键帧演，演完调 done（给 Vue 的过渡钩子用，也可以不传）。
 *  减少动效下换成一次淡入 —— 位移、缩放撤掉，「它出现了」这一次明暗留下。 */
export function enter(
  el: Element | null | undefined,
  frames: Keyframe[],
  timing: MotionTiming,
  done: () => void = () => {},
): void {
  run(el, frames, timing, 1, done)
}

/** 退场：与入位同一套，只是减少动效下退成一次淡出。 */
export function leave(
  el: Element | null | undefined,
  frames: Keyframe[],
  timing: MotionTiming,
  done: () => void,
): void {
  run(el, frames, timing, 0, done)
}

/** 一组整块依次入位（读数格那一排、一列卡片）。块自己排在装配序列里时由装配负责，这里跳过；
 *  数据晚于装配才到的那些才在这里补一次入位。
 *
 *  **不要**同时给这些块的容器挂 .motion-stagger：装配期间 .asm-block 那条规则特异度更高、
 *  先赢；装配类一摘掉，.motion-stagger 的 motion-enter 就成了一个新的动画、从头再播 ——
 *  块会在落定一秒多之后再入位一次。 */
export function revealBlocks(scope: ParentNode | null | undefined, selector: string): void {
  if (!scope) return
  const blocks = Array.from(scope.querySelectorAll<HTMLElement>(selector))
  blocks.forEach((block, index) => {
    if (block.classList.contains('asm-block')) return
    enter(
      block,
      [
        { opacity: 0, transform: 'translate3d(0, 14px, 0)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        dur: '--motion-dur-rack',
        durFallback: 440,
        delay: afterAssembly(block) + staggerDelay(index, 'step-assembly'),
      },
    )
  })
}

/** 括角咬合：.bracket-lg 的两枚角从略大处收拢到位（与 base.css 的 bracket-clamp 同一组关键帧）。
 *  角是伪元素画的，这里走 WAAPI 的 pseudoElement —— 不支持它的环境里什么都不发生，括角照常在位。 */
export function clampBrackets(el: Element | null | undefined, delay = 0): void {
  if (!canAnimate(el) || prefersReducedMotion.value) return
  for (const pseudo of ['::before', '::after'] as const) {
    try {
      el.animate(
        [{ opacity: 0, transform: 'scale(1.35)' }],
        {
          pseudoElement: pseudo,
          duration: motionMs('--motion-dur-base', 180),
          easing: motionEase('--motion-ease-back'),
          delay,
          fill: 'backwards',
        },
      )
    } catch {
      // 不支持在伪元素上播动画：忽略，括角的静态形态就是终态。
    }
  }
}

/** 落章：一小块文字自己盖下来（与 StatusTag 的落章同一组关键帧）。只给面积很小的东西用。 */
export function stamp(el: Element | null | undefined, delay = 0): Animation | undefined {
  return play(
    el,
    [{ opacity: 0.35, transform: 'scale(1.14)' }, { opacity: 1, transform: 'none' }],
    { dur: '--motion-dur-base', durFallback: 180, ease: '--motion-ease-back', delay },
  )
}

/** 咬合：括角、字块从略大处收拢到位（与 base.css 的 bracket-clamp 同一组关键帧）。 */
export function clampIn(el: Element | null | undefined, delay = 0): Animation | undefined {
  return play(
    el,
    [{ opacity: 0, transform: 'scale(1.35)' }, { opacity: 1, transform: 'none' }],
    { dur: '--motion-dur-base', durFallback: 180, ease: '--motion-ease-back', delay },
  )
}

/** 一串小单元依次落进字模（单号的每一位、中奖名单的每一个名字）：从上方压下来，咬合曲线坐实。
 *  与页头巨题逐格落位是同一个动作（base.css 的 asm-unit-in）。
 *
 *  reread（重读）：这串字本来就在屏上，要的是「它被重新读了一遍」—— 每一位在自己的那一拍之前
 *  照常可见，轮到时才从上方重新落下。不传则是首读：轮到之前那一位是空的。 */
export function landUnits(
  container: Element | null | undefined,
  units: ArrayLike<Element>,
  delay = 0,
  { reread = false }: { reread?: boolean } = {},
): void {
  if (!canAnimate(container) || prefersReducedMotion.value) return
  const step = stepMs('step')
  Array.from(units).forEach((unit, index) => {
    play(
      unit,
      [
        { opacity: 0, transform: 'translate3d(0, -0.32em, 0)' },
        { opacity: 1, transform: 'none' },
      ],
      {
        dur: '--motion-dur-clamp',
        durFallback: 320,
        ease: '--motion-ease-clamp',
        delay: delay + index * step,
        fill: reread ? 'none' : 'backwards',
      },
    )
  })
}

/** 现造一层只演一次的浮层，演完即删。宿主必须自带定位（.wo / .panel 都是 relative）。
 *  用现造的而不是写进模板：扫描带、合闸线只在某一拍出现，为它给每一行都常驻一个空元素不划算；
 *  而且它的生死由动画自己收尾，不占用页面的任何响应式状态。 */
function overlay(host: HTMLElement, style: Partial<CSSStyleDeclaration>): HTMLElement | undefined {
  const layer = document.createElement('span')
  layer.setAttribute('aria-hidden', 'true')
  Object.assign(layer.style, style)
  layer.style.pointerEvents = 'none'
  host.appendChild(layer)
  return layer
}

/** 扫描复核：一道淡琥珀的横带自上而下扫过整行 —— 「这一行刚被机器重读了一遍」。
 *  用在状态变了的订单、有人回复了的工单上：变化本身已有颜色与文字，这一下只负责把视线带过去。
 *  减少动效下不播（扫掠是位移，整件撤）。 */
export function scanRow(host: HTMLElement | null | undefined, delay = 0): void {
  if (!canAnimate(host) || prefersReducedMotion.value) return
  const band = overlay(host, {
    position: 'absolute',
    left: '0',
    right: '0',
    top: '0',
    height: '38%',
    zIndex: '1',
    opacity: '0',
    background: 'linear-gradient(to bottom, transparent, var(--accent-tint) 50%, transparent)',
  })
  if (!band) return
  // 行高是带子的 1 / 0.38 ≈ 2.64 倍：从完全在行上方走到完全在行下方，一行只经过一次。
  // 首尾各留一小段明暗：行不裁切，带子在行外的那两截不该压到上下相邻的行上。
  const animation = band.animate(
    [
      { opacity: 0, transform: 'translate3d(0, -100%, 0)', offset: 0 },
      { opacity: 1, transform: 'translate3d(0, -40%, 0)', offset: 0.14 },
      { opacity: 1, transform: 'translate3d(0, 204%, 0)', offset: 0.86 },
      { opacity: 0, transform: 'translate3d(0, 264%, 0)', offset: 1 },
    ],
    {
      duration: motionMs('--motion-dur-line', 520),
      easing: motionEase('--motion-ease-in-out'),
      delay,
      fill: 'backwards',
    },
  )
  const remove = (): void => band.remove()
  void animation.finished.then(remove, remove)
}

/** 合闸线：保存成功时，面板上缘自左向右亮起一条古铜细线，停一拍，淡出。
 *  它是跳闸（useBreakerTrip：失败时一条 hazard 斜纹从右往左合上来）的另一半 ——
 *  同一块面板的顶边，出事时是红斜纹、办成时是古铜直线，方向也相反。
 *  不写字：办成这件事已经由 toast 说了，这一下只是把「是这一块办成了」指出来。
 *  减少动效下不播（与跳闸同一个口径）。 */
export function ackLine(host: HTMLElement | null | undefined): void {
  if (!canAnimate(host) || prefersReducedMotion.value) return
  const line = overlay(host, {
    position: 'absolute',
    top: '-1px',
    left: '0',
    right: '0',
    height: '2px',
    zIndex: '2',
    opacity: '0',
    transformOrigin: '0 50%',
    background: 'var(--accent-text)',
  })
  if (!line) return
  const draw = motionMs('--motion-dur-line', 520)
  const hold = motionMs('--motion-dur-rack', 440)
  const animation = line.animate(
    [
      { opacity: 1, transform: 'scaleX(0)', offset: 0 },
      { opacity: 1, transform: 'none', offset: draw / (draw + hold) },
      { opacity: 0, transform: 'none', offset: 1 },
    ],
    {
      duration: draw + hold,
      easing: motionEase('--motion-ease-out'),
      fill: 'backwards',
    },
  )
  const remove = (): void => line.remove()
  void animation.finished.then(remove, remove)
}

/** 跳闸带：一条 hazard 斜纹从右往左合上来，停一拍，退掉。与 base.css 的 .trip--on 是同一条带子，
 *  给「同一块面板上会反复出事的那几行」用（逐份上传的文件块）—— .trip 靠切类名重播，
 *  一行一份就得给每行各备一份状态；这里现造现删，哪一行失败就盖哪一行。
 *  减少动效下不播（失败本身由行内的文字与颜色说明）。 */
export function tripBand(host: HTMLElement | null | undefined): void {
  if (!canAnimate(host) || prefersReducedMotion.value) return
  const band = overlay(host, {
    position: 'absolute',
    top: '0',
    right: '0',
    left: '0',
    height: '4px',
    zIndex: '2',
    opacity: '0',
    transformOrigin: 'right center',
    backgroundImage: 'repeating-linear-gradient(-45deg, var(--err) 0 3px, transparent 3px 6px)',
  })
  if (!band) return
  const animation = band.animate(
    [
      { opacity: 1, transform: 'scaleX(0)', offset: 0 },
      { opacity: 1, transform: 'none', offset: 0.35 },
      { opacity: 1, transform: 'none', offset: 0.75 },
      { opacity: 0, transform: 'none', offset: 1 },
    ],
    {
      duration: motionMs('--motion-dur-line', 520),
      easing: motionEase('--motion-ease-out'),
      fill: 'backwards',
    },
  )
  const remove = (): void => band.remove()
  void animation.finished.then(remove, remove)
}

/* ---------- 跨页交接：刚下的那一单 ----------
 *
 *  下单成功的回执（transition-receipt.ts）跨换场留在屏幕上，把单号报给学生；换手之后
 *  「我的订单」是新挂上的一页，它并不知道哪一行是刚出来的那一行。这里留一个模块级的格子：
 *  下单页写下单号，订单页挂上时取走（取过即清）。只在内存里活一次 —— 刷新、后退、
 *  从别处进来都取不到，也就不会有一行莫名其妙地「刚出来」。 */
let freshPickupCode: string | null = null

export function announceFreshOrder(code: string): void {
  freshPickupCode = code
}

export function takeFreshOrder(): string | null {
  const code = freshPickupCode
  freshPickupCode = null
  return code
}
