<script setup lang="ts">
/** 空态 / 错误态：**一块被括角框住的空格 + 一行编号读数 + 一格刻度**。
 *
 *  为什么不用 `NEmpty`：那是"通用后台"的形状 —— 居中插图 + 一句话 + 圆角，
 *  和这套"工单/档案"的语言不同源（它的插图与圆角还绕不过全站归零的清点）。
 *  更要紧的是它把两种语义混成一个样子：**空**（这里还没有东西）和**错**
 *  （哪里不对）需要给出不同的下一步，而形状可以共用、文案与编号必须分开。
 *
 *  两种语义靠 `tone` 区分：`quiet` 是空态（陈述事实），`alarm` 是错误态
 *  （编号走警示色，因为它要人停下来看一眼）。编号自己写 —— 调用方最清楚
 *  这一格是"队列为空"还是"订单不存在"。
 *
 *  纯展示：不 aria-hidden（空态是这一页当前唯一的内容，读屏用户必须听到它），
 *  主文用 role="status" 播报。
 *
 *  ── 敲入（2026-11）────────────────────────────────────────────────
 *  编号读数逐字打出来，末尾挂一枚光标，打完光标就撤 —— 空态不是"没有内容"，
 *  是"这台终端报了一条 00 / QUEUE EMPTY"。它是页面上唯一一件"被写出来"的东西，
 *  所以给一次写入的动作是合理的，也是这一层唯一的动效。
 *  **只打在编号上**：主文与提示是第一眼要读的内容，不能有打字过程。
 *  减少动效下整行直接出现（见 useTypewriter 的注释）。
 *
 *  换场里挂上来时（空列表那一页），打字等面板让开、再留出与整块入位相同的一段延迟才开始 ——
 *  换手那一帧这一块还压在闸板底下，挂上来就打，等闸板让开时字已经打完了（见 whenRevealed）。
 *  就地出现（筛完列表变空）时 whenRevealed 立即兑现，不等。
 */
import { onBeforeUnmount, ref } from 'vue'
import { prefersReducedMotion, revealDelayMs, useTypewriter, whenRevealed } from '@/composables/motion'
const props = withDefaults(
  defineProps<{
    /** 编号读数，例如 '00 / QUEUE EMPTY'、'ERR / 404' */
    code: string
    /** 一句话主文 */
    title: string
    /** 可选的第二行：下一步该做什么 */
    hint?: string
    /** quiet = 空态；alarm = 错误态（编号走 err 色） */
    tone?: 'quiet' | 'alarm'
  }>(),
  { tone: 'quiet' },
)

/** 编号什么时候可以开始打：没露面之前源值是空串，打字机什么都不做。 */
const revealed = ref(false)
let revealTimer: ReturnType<typeof setTimeout> | undefined
void whenRevealed().then((waited) => {
  if (!waited || prefersReducedMotion.value) {
    revealed.value = true
    return
  }
  // 与第一块整块入位的延迟同一段（见 route-veil.ts 的 revealDelayMs）。
  revealTimer = setTimeout(() => {
    revealTimer = undefined
    revealed.value = true
  }, revealDelayMs())
})
onBeforeUnmount(() => {
  if (revealTimer !== undefined) clearTimeout(revealTimer)
})

const { text: typedCode, typing } = useTypewriter(() => (revealed.value ? props.code : ''))
</script>

<template>
  <div class="grid place-items-center py-6">
    <!-- empty-state：括角挂上来时咬合一次（样式见 base.css 的 .empty-state），
         与进纸口那副括角是同一个动作 —— 取景框先框住，里头的东西再报出来。 -->
    <div
      class="bracket-lg empty-state w-full max-w-sm px-5 py-6 text-center"
      style="--bracket-arm: 20px"
    >
      <span class="readout" :style="tone === 'alarm' ? { color: 'var(--err)' } : undefined">
        {{ typedCode }}<span v-if="typing" class="caret" aria-hidden="true" />
      </span>
      <!-- 插图是图形，要看得见：取三级墨。四级的 45% 墨在满页硬线中间读成「没画完」。 -->
      <div v-if="$slots.icon" class="mt-3 flex justify-center text-ink-3" aria-hidden="true">
        <slot name="icon" />
      </div>
      <p class="mt-3 text-sm font-semibold" role="status">{{ title }}</p>
      <p v-if="hint" class="mt-1 text-xs text-ink-3">{{ hint }}</p>
      <span class="ticks mx-auto mt-3.5 block w-28" aria-hidden="true" />
      <div v-if="$slots.action" class="mt-4 flex justify-center">
        <slot name="action" />
      </div>
    </div>
  </div>
</template>
