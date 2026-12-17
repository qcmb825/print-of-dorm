/** 换场覆盖层（RouteVeil）的单例状态机 —— 模块级单例，与 composables/feedback.ts 同一个套路。
 *
 *  为什么是单例：RouteTransition 在三个地方用（App 外壳、学生端布局、管理端布局），
 *  如果每个宿主各自渲染一份覆盖层，跨布局过场时会有两三层全屏 fixed 互相叠加，
 *  同一时刻可能出现两层面板、两条读数。所以状态收在这里，覆盖层只在 App.vue 渲染一次。
 *
 * 状态机只有三态：idle → out（闸板合上来盖住）→ in（停留、换手、滑出）→ idle。
 * 推进靠的是 Vue 的过渡钩子（before-leave / after-leave / after-enter），
 * 这里**不放任何驱动动画的定时器** —— 时长只有 tokens.css 一份事实来源，
 * 改令牌不用改这里，也不会出现"CSS 改了 100ms、JS 没跟"的错位。
 *
 * 唯一的例外是 out 的**起点**：它由 arm() 在导航起手时（router.beforeEach）就置上，
 * 不等 before-leave。目标页的脚本可能要现取、守卫里可能有往返，路由提交之前的那段时间
 * Transition 根本没起、闸板也不会合，用户点下去看到的是「什么都没发生」（实测能到一秒上下）。
 * 闭锁早于离场开始只是多遮一段，不会让换手露出来；之后 before-leave 来**认领**这次闭锁
 * （见 begin），读数与档位以它为准。
 *
 * JS 侧刻意不读 prefers-reduced-motion：减少动效下的降级完全由 CSS 承担
 * （闸板整层不出现、只留一次缓慢的明暗过渡）。少一处可能和 CSS 漂移的状态。
 * 也正因为这里不依赖任何时长，全局那条 `transition-duration: 0.001ms !important`
 * 兜底不会把状态机压坏 —— 时长被压短只是让钩子更早回来，状态流转照旧。
 */
import { readonly, ref, watch } from 'vue'
import type { RouteLocationNormalized } from 'vue-router'
import { whenRequestsIdle } from '@/api/client'
import { motionTokenMs } from '@/composables/motion-token'

export type VeilPhase = 'idle' | 'out' | 'in'

/** shell = 登录 / 学生端 / 管理端之间的整壳切换；inline = 布局内子页之间。
 *  两档共用同一副结构、同一批类名，只有幅度与时长各降一档（见 tokens.css 的 --veil-*）。 */
export type VeilProfile = 'shell' | 'inline'

/** 换场的行进方向：1 往前走（闸板从左合上来、向右滑出），−1 往回走（镜像）。 */
export type VeilDir = 1 | -1

export interface VeilTarget {
  /** 等宽大写的代号：外壳档是 GUEST / STUDENT / STAFF，子页档是 SECTOR + meta.code */
  code: string
  /** 目标页名，中文 */
  title: string
  /** 中央巨词：外壳档使用外壳代号，子页档使用路由表里的英文名。 */
  word: string
  /** 目标在站内的「位置」，只用来判断这次是往前走还是往回走：
   *  rank 是外壳的次序（登录 0 / 学生端 1 / 管理端 2），sector 是外壳内的页码。
   *  缺省按「往前走」—— 换场是机械动作，方向只决定它从哪边来，不承载信息。 */
  rank?: number
  sector?: number
  /** 目标页的路径。只用来在导航起手时给指向它的链接挂上应答标记（见 lockTargetLinks）。 */
  path?: string
}

/** 闸板的片数。与 tokens.css 的 --motion-route-blades 必须是同一个数：样式按它把整屏高度
 *  均分给每一片，模板里却要真的渲染出这么多片 —— 少渲染一片，屏幕底部就有一条盖不住的缝，
 *  换手那一帧会从那里露出旧页。片数只管几何：闭锁与滑出都是所有片共用同一段位移与时长。 */
export const VEIL_BLADES = 10

/** 外壳的次序：登录在最外，学生端其次，管理端最深。换壳的换场拿它判方向。 */
const SHELL_RANK: Record<string, number> = { GUEST: 0, STUDENT: 1, STAFF: 2 }

/** 外壳档的代号与页名。**不能从 route.meta 取**：换壳那一刻读到的 meta 是目标页的，
 *  登录 → 学生端会读到「下单打印」，而这一层换掉的是整个外壳，说「学生端」才对。
 *  导航起手（arm）与 App.vue 的外壳读数共用这一份，免得两处各写一套名字。 */
const SHELL_LABELS = {
  guest: { code: 'GUEST', title: '登录入口' },
  staff: { code: 'STAFF', title: '管理控制台' },
  student: { code: 'STUDENT', title: '学生端' },
} as const

type ShellKey = keyof typeof SHELL_LABELS

/** 一个路径属于哪个外壳。与 App.vue 的 shellTransitionKey、两个布局的 transitionKey
 *  （route.path）是同一套划分 —— 「这次导航换不换组件」靠它们判断。 */
function shellKeyOf(path: string): ShellKey {
  if (path === '/login') return 'guest'
  return path.startsWith('/staff') ? 'staff' : 'student'
}

/** 这次导航会不会换掉 Transition 包着的那棵树。
 *  只改查询参数、锚点的导航不换组件（两个布局的键都是 route.path），就不会有离场、
 *  不会有 before-leave 来认领起手 —— 那种导航不该让闸板合一下又退回去。 */
export function willSwapRoute(to: RouteLocationNormalized, from: RouteLocationNormalized): boolean {
  if (from.matched.length === 0) return false // 首次导航：没有旧页，外壳那层 Transition 还没挂上
  return shellKeyOf(to.path) !== shellKeyOf(from.path) || to.path !== from.path
}

/** 一条路由对应的换场目标。
 *
 *  代号取路由表里的 meta.code（01–07），不拿 route.path：读数是给人看的编号，
 *  而 route.path 是一串以斜杠开头的英文路径 —— 那是调试信息。
 *  rank / sector 是这一页在站内的位置，只用来算换场的方向。 */
export function veilTargetOf(
  route: Pick<RouteLocationNormalized, 'path' | 'meta'>,
  shell?: ShellKey,
): VeilTarget {
  if (shell) {
    const label = SHELL_LABELS[shell]
    return { ...label, word: label.code, rank: SHELL_RANK[label.code] ?? 1, sector: 0, path: route.path }
  }
  const code = (route.meta.code as string | undefined) ?? '--'
  return {
    code: `SECTOR ${code}`,
    title: (route.meta.title as string | undefined) ?? '',
    word: (route.meta.en as string | undefined) ?? '',
    rank: route.path === '/login' ? 0 : route.path.startsWith('/staff') ? 2 : 1,
    sector: Number.parseInt(code, 10) || 0,
    path: route.path,
  }
}

/** 导航起手时该用哪一档、报哪一个目标。 */
export function armTargetOf(
  to: RouteLocationNormalized,
  from: RouteLocationNormalized,
): { profile: VeilProfile; target: VeilTarget } {
  const toShell = shellKeyOf(to.path)
  if (toShell !== shellKeyOf(from.path)) return { profile: 'shell', target: veilTargetOf(to, toShell) }
  return { profile: 'inline', target: veilTargetOf(to) }
}

const phase = ref<VeilPhase>('idle')
const profile = ref<VeilProfile>('inline')
const target = ref<VeilTarget>({ code: '', title: '', word: '' })

/** 「露面」的时刻：组件若是在换场盖着的时候挂上来的，等换场进入停留（相位 in）；其余时候立即兑现。
 *
 *  新页的组件在换手那一帧挂载，那时闸板还盖着。挂上来就动的读数（指针摆动、数字滚动）
 *  前半截全演在闸板底下，等闸板滑走时已经停了 —— 看上去就是「整张出现」。
 *  要让人看见它在动的东西，先等这个。abort（导航作废、闸板退回去）同样算露面。
 *
 *  兑现的是「刚才是不是真的等了」：等过的才需要再留出 revealDelayMs() 那一段
 *  （相位进到 in 时面板还盖着，要过了停留、尾边扫过来才轮到它）；没等过的是页面里就地出现的
 *  东西，不该平白慢半拍。 */
export function whenRevealed(): Promise<boolean> {
  if (phase.value !== 'out') return Promise.resolve(false)
  return new Promise((resolve) => {
    const stop = watch(phase, (next) => {
      if (next === 'out') return
      stop()
      resolve(true)
    })
  })
}

/** 露面（相位进到 in）之后、第一块整块开始入位之前的那一段。样式那边写作「停留 + 若干个装配步进」，
 *  这里读的是同样两支令牌：--motion-dur-route-hold-inline 与 --motion-step-assembly。
 *  样式直接读得到它们，挂上来就在动的读数得自己算这一段。读不到时按零算，
 *  最坏的结果是指针早摆一点。读的时候要认单位（motion-token.ts）：构建会把 260ms 压成 .26s。
 *
 *  为什么按「第一块整块入位」算、而不是按「面板什么时候让开这一块」算：让开是横向的一道斜边
 *  扫过去，从停留结束到整页让开只有一眨眼，而且左右两块差的不过几十毫秒；真正决定一件东西
 *  「什么时候被看见在动」的是它所在那块整块的入位节拍。读数跟着那一块一起动，看到的才是
 *  「量出来了」，而不是一块空面板上数字自己在跳。 */
export function revealDelayMs(): number {
  const style = getComputedStyle(document.documentElement)
  return (
    motionTokenMs('--motion-dur-route-hold-inline', 0, style) +
    motionTokenMs('--motion-step-assembly', 0, style) * 3.5
  )
}

/** 上一次换场的去向，也就是这一次的来处。路由牌上写「从哪到哪」、闸板决定从哪边合上来，
 *  靠的都是它。第一次换场（冷启动后）没有来处，路由牌只报去向。 */
const from = ref<VeilTarget | null>(null)
const dir = ref<VeilDir>(1)
let lastTarget: VeilTarget | null = null

/** 本次 out 是不是「上一次换场还没走完就又点了一次」。
 *  重入时路由牌不重演「从零浮现」（它已经亮着了），只重新对准。 */
const reentrant = ref(false)

/** 导航已经起手、闸板已经在合，但还没有哪一次 Transition 来认领它（见 begin）。
 *  认领之后它一直是 false，直到下一次导航起手。 */
let armed = false

let runSeq = 0
let watchdog: ReturnType<typeof setTimeout> | null = null

/** 兜底复位。正常路径永远由 @after-enter 收尾，这里只防两种情况：
 *  - 正在播的 enter 被一次新的 leave 取消（Vue 的 leave() 会先取消同元素的 enter），
 *    取消走的是 onEnterCancelled 而不是 onAfterEnter，settle() 就永远不会被调用。
 *    那种情况下用户必然已经点了下一次导航 —— 新的一次 begin() 会重新计时并自行收尾；
 *  - 起手之后路由迟迟不提交（网络断了）。盖着一块不会动的闸板比露出旧页更糟。
 *  给得比任何一档总时长都宽，只在真的卡死时才轮到它。 */
const WATCHDOG_MS = 3000

/** 闸板盖着屏、等新页面把首屏数据拿回来的上限（毫秒）。
 *
 *  为什么要有它、而不是「一直等到数据到」：接口慢起来是没底的（弱网、大列表），
 *  让用户对着一块盖着屏幕的闸板干等，比「先滑出、让页面自己装」更糟 ——
 *  面板让开之后页面本来就在逐块装配，骨架屏跟着一起入位并不难看；数据晚到的那几块
 *  到时候自己滚出读数（见 composables/roll-up.ts）。
 *  本机与校园网的首屏请求都在 100ms 上下，这个上限基本只在真的慢时才用满。 */
const DATA_WAIT_MAX_MS = 240

function disarmWatchdog(): void {
  if (watchdog !== null) {
    clearTimeout(watchdog)
    watchdog = null
  }
}

// 把换场相位与「导航在途」镜像到 <html> 的 data-veil-phase / data-nav 上。
// 装饰元素（刻度尺、水印、导航的应答）用它挂"切页时动起来"的动效 —— 换场覆盖层那三个
// data-* 挂在 body 上的 .route-veil 上，装饰元素在内容树里，够不到它，只能借 html 传。
if (typeof document !== 'undefined') {
  watch(phase, (v) => {
    document.documentElement.dataset.veilPhase = v
  })
}

/** 这次换场往前走还是往回走：先比外壳的次序，同一个外壳里再比页码。
 *  没有来处、或者两处位置分不出先后（详情页沿用所属栏目的编号）时，一律往前走。 */
function travelDir(fromTarget: VeilTarget | null, toTarget: VeilTarget): VeilDir {
  if (!fromTarget) return 1
  const byRank = (toTarget.rank ?? 1) - (fromTarget.rank ?? 1)
  if (byRank !== 0) return byRank > 0 ? 1 : -1
  const bySector = (toTarget.sector ?? 0) - (fromTarget.sector ?? 0)
  return bySector < 0 ? -1 : 1
}

/** 导航应答：在途期间给目标路径的那几个链接挂上 data-nav-lock。
 *
 *  点下去的那一下，目标项要**立刻**变成「已咬合」的样子 —— 路由还没提交，
 *  router-link-active 不会亮，而那正是用户确认「点上了」的依据。
 *  只挂属性、不动 Vue 管的任何东西：这些节点下一次重渲染时 Vue 只补它自己关心的属性，
 *  这个多出来的属性会留着，由 clearNavSignal() 统一摘。 */
function lockTargetLinks(path: string): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>(`a[href="${path}"]`)) {
    link.dataset.navLock = ''
  }
}

function clearNavSignal(): void {
  const root = document.documentElement
  delete root.dataset.nav
  for (const link of document.querySelectorAll<HTMLAnchorElement>('[data-nav-lock]')) {
    delete link.dataset.navLock
  }
}

export function useRouteVeil() {
  /** 导航起手时调用（router.beforeEach，见 composables/nav-ack.ts）—— 路由**还没提交**。
   *  这一刻就把相位置成 out：闸板从这一帧开始合，不再等 Transition 的 before-leave。
   *
   *  - 空闲或正在滑出：从当前的样子直接转入闭锁。滑出到一半又被点了一次导航时，
   *    面板从它当前的位置原路合回来，不跳回屏外重播。
   *  - 已经在闭锁：说明上一次起手还没被认领（连点）或者这一场换场正在进行（被守卫改道），
   *    这时只改写读数 —— 闸板已经在合，重播一遍起点等于让它闪一下。 */
  function arm(next: VeilProfile, nextTarget: VeilTarget): void {
    document.documentElement.dataset.nav = 'pending'
    if (phase.value === 'out') {
      reentrant.value = true
      profile.value = next
      target.value = nextTarget
    } else {
      armed = true
      reentrant.value = phase.value !== 'idle'
      profile.value = next
      from.value = lastTarget
      dir.value = travelDir(lastTarget, nextTarget)
      target.value = nextTarget
      phase.value = 'out'

      disarmWatchdog()
      runSeq += 1
      const id = runSeq
      watchdog = setTimeout(() => {
        watchdog = null
        if (id === runSeq && armed) {
          armed = false
          phase.value = 'idle'
          reentrant.value = false
          clearNavSignal()
        }
      }, WATCHDOG_MS)
    }
    if (nextTarget.path) lockTargetLinks(nextTarget.path)
  }

  /** @before-leave 调用。此刻 vue-router 已经提交了新路由（路由先落、组件后换），
   *  所以传进来的就是**要去哪**，不是从哪来 —— 场记板上写的是目标页名。
   *
   *  闭锁多半已经在导航起手时开始了（见 arm），那就不重起一场，只把这次换场**认领**过来：
   *  相位不动、编号沿用，读数与档位以这里为准 —— 起手那一刻的目标可能只是中途一站
   *  （被守卫改道），而这里拿到的一定是最终挂上去的那棵树。 */
  function begin(next: VeilProfile, nextTarget: VeilTarget): number {
    if (armed) {
      // 已经被起手时置成 out 了，这里不动相位、不重置看门狗。
      armed = false
    } else {
      reentrant.value = phase.value !== 'idle'
      runSeq += 1
      disarmWatchdog()
      const id = runSeq
      watchdog = setTimeout(() => {
        watchdog = null
        if (id === runSeq) {
          phase.value = 'idle'
          reentrant.value = false
        }
      }, WATCHDOG_MS)
    }
    profile.value = next
    from.value = lastTarget
    dir.value = travelDir(lastTarget, nextTarget)
    lastTarget = nextTarget
    target.value = nextTarget
    phase.value = 'out'
    return runSeq
  }

  /** 导航没走成（被守卫拦下、重复点了当前页、守卫抛错），或者它根本不换组件
   *  （没有 Transition 会来认领这次起手）：闸板原路退回去，在途标记摘掉。
   *  已经被认领的换场不归它管 —— 那一场自有 after-enter 收尾。 */
  function abort(): void {
    if (!armed) return
    armed = false
    disarmWatchdog()
    phase.value = 'idle'
    reentrant.value = false
    clearNavSignal()
  }

  /** @after-leave 调用 —— 源码里 remove() 先跑、钩子后调，所以这一刻
   *  新树的 DOM 已经插进页面了，而它带的是 enter-from（透明）。
   *  闸板此时已经盖到位，换手就发生在它后面。
   *
   *  **这里要等一下新页面的首屏数据**：闸板盖着的时候，新页面的 onMounted 已经把
   *  请求发出去了（它们由 api/client.ts 统一计数），等这一小批请求落地再让面板滑出，
   *  用户看到的多半是「面板让开，东西已经在装」。等多久由 DATA_WAIT_MAX_MS 封顶，
   *  且**没有请求在飞时立刻放行**（绝大多数页面）。 */
  async function open(id: number): Promise<void> {
    if (id !== runSeq || phase.value !== 'out') return
    await whenRequestsIdle(DATA_WAIT_MAX_MS)
    // 等待期间可能又导航了一次、或者看门狗已经复位：那就别再推进了
    if (id !== runSeq || phase.value !== 'out') return
    phase.value = 'in'
  }

  /** @after-enter 调用。Vue 的 getTimeout() 算的是 max(duration + delay)，
   *  而内容层的 transition-delay 就是 --veil-hold，所以这一刻恰好等于
   *  「停留 + 滑出」走完的那一帧，不早于面板（连同殿后的黄层）完全离屏。 */
  function settle(id: number): void {
    if (id !== runSeq) return
    disarmWatchdog()
    phase.value = 'idle'
    reentrant.value = false
    armed = false
    clearNavSignal()
  }

  /** 换场进行中又导航了一次时，把场记读数改写到新的目标上。
   *
   *  为什么需要它：out-in 期间 BaseTransition 的 render 开头就 `if (state.isLeaving) return`，
   *  直接返回占位 —— 既不起第二次 leave，也不会再调 onBeforeLeave，所以 begin() 不会被
   *  再调一次，target 会停在第一次的值上。但父组件的这次重渲染已经把新的 transition-key
   *  写进了 props，换手时挂上的是**最新**那棵树。于是屏幕上写着 A、面板后面出现的是 B，
   *  而 settle() 照样用同一个 runId 正常收尾、不报错 —— 错误只体现在读数上。
   *  （导航起手时的 arm 通常已经先把读数改对了；这里再写一次，是给不经路由钩子的键变化留的路。）
   *  只在换场进行中生效（idle 时由紧接着的 begin() 写正确值，这里插手反而会写早一步）。 */
  function retarget(next: VeilProfile, nextTarget: VeilTarget): void {
    if (phase.value === 'idle') return
    profile.value = next
    target.value = nextTarget
  }

  return {
    phase: readonly(phase),
    profile: readonly(profile),
    target: readonly(target),
    from: readonly(from),
    dir: readonly(dir),
    reentrant: readonly(reentrant),
    arm,
    begin,
    open,
    settle,
    abort,
    retarget,
  }
}
