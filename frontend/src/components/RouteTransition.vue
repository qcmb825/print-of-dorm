<script setup lang="ts">
/** 路由 / 页面切换的统一过渡。三处在用：App 外壳（登录页 ↔ 布局）、学生端和管理端的
 *  RouterView。类名只写一份，免得三处各调各的、几次迭代后就不一致了。
 *
 *  这个组件负责三件事：把 keyed 的 .route-stage 交给 <Transition>；
 *  在正确的钩子里把「换场开始了 / 该换手了 / 演完了」报给 RouteVeil 的单例状态机；
 *  以及在新树插进 DOM 的那一刻给它挂上**装配**（.route-assembling）——
 *  面板滑出、把新页露出来的时候，页头、整块、行是依次落位的，不是整张「已经在那儿」。
 *  真正的视觉全在 styles/base.css 的 route-* 区块和 RouteVeil.vue 里。
 *
 *  保留 mode="out-in"（不可改）：
 *  - 同时渲染新旧两棵树，学生端 position:fixed 的底部标签栏会叠在管理端侧栏上；
 *  - 两棵树的滚动高度会互相干扰，进出页面时会互相顶。
 *
 *  不加 appear：登录首屏本来就在等 /hello 探活，再叠一段入场只是推迟可用时间。
 *  （首屏的装配另有入口：开屏层开始让开的那一刻，见下面 onMounted。）
 *
 *  profile 决定这一处的档位：
 *  - "shell"（App.vue）：整壳切换，外壳那层 stage 里包着整个布局，包含 StudentLayout 的
 *    fixed 底栏与两端的 sticky 头/侧栏，所以**那一层元素自己**只允许动 opacity；
 *    它里面的页面内容照常装配 —— 动的是各个块自己，不是它们的祖先。
 *  - "inline"（两个布局，默认值）：只包 <main> 里的页面组件，站点里唯一的 fixed 与三处
 *    sticky 全在 main 之外（已核对 src 全目录），所以这一档可以接回站点既有的横向接入语汇。
 */
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  useRouteVeil,
  veilTargetOf,
  type VeilProfile,
  type VeilTarget,
} from '@/composables/route-veil'
import { whenBoot } from '@/composables/boot-gate'
import { motionTokenMs } from '@/composables/motion-token'

const props = withDefaults(
  defineProps<{
    transitionKey: string
    /** 不传就是布局内子页档 */
    profile?: VeilProfile
    /** 外壳档的代号与页名，见 App.vue；子页档留空则自动取 meta.code / meta.title */
    veilCode?: string
    veilTitle?: string
  }>(),
  { profile: 'inline' },
)

const route = useRoute()
const veil = useRouteVeil()
/** 这一次换场往前走还是往回走。内容层据此决定从哪边接入（方向由状态机算，见 route-veil.ts）。 */
const veilDir = veil.dir
/** 面板开始让开的那一刻（相位进到 in）挂装配 —— 新页是跟着面板的让开长出来的，见下面 watch。 */
const veilPhase = veil.phase

const stage = ref<HTMLElement | null>(null)

/** 这一次换场的编号。三个钩子都是异步到场的（after-leave 在离场结束时、
 *  after-enter 在入场结束时），必须带着编号回去认领 —— 否则连点导航时，
 *  上一次的 after-enter 会把新一次换场提前收掉，面板在半路被切掉。 */
let runId = 0
/** 本实例是不是正拥有一次在飞的换场。用来判断「这次 props 变化该不该改写场记读数」。 */
let inFlight = false

/** 目标页。before-leave 那一刻 vue-router 已经提交了新路由（路由先落、组件后换），
 *  所以 route 上读到的是**要去哪**，不是从哪来。
 *  外壳档的代号与页名取自这里收到的 props（App.vue 写死的「学生端 / 管理控制台 / 登录入口」，
 *  不能取 meta —— 那是目标页的），子页档取路由表里的 meta（见 veilTargetOf）。 */
/** App.vue 传进来的外壳代号对应哪一个外壳（veilTargetOf 用它取那份写死的页名）。 */
const SHELL_BY_CODE = { GUEST: 'guest', STAFF: 'staff', STUDENT: 'student' } as const

function currentTarget(): VeilTarget {
  const shell = props.veilCode === undefined ? undefined : SHELL_BY_CODE[props.veilCode as keyof typeof SHELL_BY_CODE]
  const target = veilTargetOf(route, shell)
  return props.veilTitle === undefined ? target : { ...target, title: props.veilTitle }
}

function onBeforeLeave(): void {
  inFlight = true
  runId = veil.begin(props.profile, currentTarget())
}

function onAfterLeave(): void {
  veil.open(runId)
}

function onAfterEnter(): void {
  inFlight = false
  veil.settle(runId)
}

/* ── 装配 ──────────────────────────────────────────────────────────────
 * 面板开始让开的那一刻（换手已经发生、状态机把相位推到 in —— 见下面的 watch）给新树挂上
 * .route-assembling；样式据此让页头的字落下、整块依次入位、行逐排出现。
 * 为什么不在新树插进 DOM 的那一刻（before-enter）挂：那时闸板还盖着，而且可能还要等
 * 首屏数据；装配的头几百毫秒会被压在闸板下面演完，面板让开时露出来的已经是一张「装好了」的页。
 * 挂多长时间由 tokens.css 的 --motion-dur-assembly 定（运行时读，不在这里再写一个数），
 * 样式里各段动画的延迟 + 时长都必须落在这个窗口之内 —— 到点摘类的时候
 * 动画如果还没演完，元素会直接跳到终态（终态就是它本来的样子，所以只会少看半截，不会坏）。
 * 读令牌必须认单位（motion-token.ts）：构建会把 1250ms 压成 1.25s。 */
function assemblyWindowMs(): number {
  // 读不到（令牌被改名、或是个非法值）时退回一个够长的窗口：宁可多挂一会儿，
  // 也不要在动画演到一半时把类摘掉。
  return motionTokenMs('--motion-dur-assembly', 1400)
}

/** 依次入位的「整块」。样式只认 .asm-block —— 由 assemble() 按下面的选择器挑出来、逐个挂上，
 *  不直接按选择器挂动画：嵌在别的块里的块（面板里的一格仪表）跟着外层那一块一起入位，
 *  同一条选择器若直接驱动动画，里外两层会各排各的。页面要让自己的一块排进这条序列，
 *  给它挂 data-asm 即可；要把它排除出去（比如一块自己另有动画的面板），用 data-asm="skip"。 */
const ASM_BLOCKS =
  '.panel, .panel-raised, .gauge, .wo, .ink-plate, .n-data-table, .n-skeleton, .n-upload-dragger, .empty-state, .upload-mode-bar, .n-alert, .n-tabs, [data-asm]'
const ASM_SKIP = '[data-asm="skip"], [data-asm-skip] *'
const ASM_BLOCK_CLASS = 'asm-block'

/** 最靠后的整块从哪一号起共用同一个延迟：序列太长时尾部不再往后推，
 *  否则第二十行要等一秒多才出现，读成「这页卡了」。 */
const ASM_MAX_INDEX = 11

let assemblyTimer: ReturnType<typeof setTimeout> | undefined

function assemble(el: Element): void {
  el.classList.add('route-assembling')
  const blocks = Array.from(el.querySelectorAll<HTMLElement>(ASM_BLOCKS)).filter((node) => {
    // 页头有自己的节拍（字落下、梁展开），它里面的东西不按整块再排一次。
    if (node.closest('.page-head')) return false
    if (node.matches(ASM_SKIP) || node.parentElement?.closest(ASM_SKIP) != null) return false
    // 嵌在另一块里的块跟着外层那一块一起入位，不另排一次。
    const outer = node.parentElement?.closest(ASM_BLOCKS)
    return outer == null || !el.contains(outer)
  })
  blocks.forEach((node, index) => {
    node.classList.add(ASM_BLOCK_CLASS)
    node.style.setProperty('--asm-i', String(Math.min(index, ASM_MAX_INDEX)))
  })
  if (assemblyTimer !== undefined) clearTimeout(assemblyTimer)
  assemblyTimer = setTimeout(() => {
    assemblyTimer = undefined
    el.classList.remove('route-assembling')
    for (const node of blocks) {
      node.classList.remove(ASM_BLOCK_CLASS)
      node.style.removeProperty('--asm-i')
    }
  }, assemblyWindowMs())
}

/** 面板开始让开 → 装配起步。只有正拥有这一场换场的那个实例动手（另一个布局里的实例是闲着的，
 *  同样会收到这次相位变化）。减少动效下样式把各段换成零延迟的淡入，这里不用分支。 */
watch(veilPhase, (next) => {
  if (next !== 'in' || !inFlight) return
  if (stage.value) assemble(stage.value)
})

onBeforeUnmount(() => {
  if (assemblyTimer !== undefined) clearTimeout(assemblyTimer)
})

/** 首屏的装配：开屏层**开始让开**的那一刻挂上装配 —— 页面是跟着面板的让开长出来的，
 *  不是等它扫完才整张出现。只管外壳这一层（它先于任何一次换场存在）；
 *  开屏层已经不在时立即兑现，此时挂上也没有坏处（等价于一次入场的装配）。 */
onMounted(() => {
  if (props.profile !== 'shell') return
  void whenBoot('exit').then(() => {
    if (stage.value) assemble(stage.value)
  })
})

/** 换场还没演完又导航了一次时，Vue 不会再调 before-leave（见 route-veil.ts 的 retarget），
 *  但新的 transition-key 已经写进 props、换手时挂上的是最新那棵树 ——
 *  不跟着改写，缝上就会写着上一个目标页名。只有拥有在飞换场的那个实例才改写：
 *  同一时刻另一个布局的实例是 idle 的，让它插手会把别人的读数改坏。 */
watch(
  () => props.transitionKey,
  () => {
    if (!inFlight) return
    veil.retarget(props.profile, currentTarget())
  },
)
</script>

<template>
  <Transition
    mode="out-in"
    enter-active-class="route-enter-active"
    enter-from-class="route-enter-from"
    leave-active-class="route-leave-active"
    leave-to-class="route-leave-to"
    @before-leave="onBeforeLeave"
    @after-leave="onAfterLeave"
    @after-enter="onAfterEnter"
  >
    <div
      :key="props.transitionKey"
      ref="stage"
      class="route-stage"
      :data-profile="props.profile"
      :data-dir="veilDir === 1 ? 'fwd' : 'back'"
    >
      <slot />
    </div>
  </Transition>
</template>
