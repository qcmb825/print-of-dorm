<script setup lang="ts">
/** 表单分段头：`▰ 01 // 选择文件 ————————— STEP 1/3`。
 *
 *  为什么要有它：下单页是学生端**唯一的操作页**，也是最长的一页。长表单在手机上
 *  滚起来是一整坨 —— 填到一半退出去再回来，第一件事是"我刚才填到哪了"。
 *  切段之后，"我在第几步"变成眼睛能看到的，而不是靠记忆。
 *
 *  它不是那种通用的步骤条（带圆点、带连接线、当前步高亮）：那套是向导
 *  （wizard）的形状，暗示"你只能一步一步来"。这一页三段的字段一直是全部可编辑的，
 *  所以这里只给**编号 + 名称 + 一条线**，是分隔不是导航。
 *
 *  编号走 --stack-mono（与页面编号、读数同一套语气），中文名走标题字族：
 *  中文放进等宽栈会带上 0.14em 字距，两个字之间空出一大块，反而不好读。
 *
 *  ── 进度（state）──────────────────────────────────────────────────
 *  页面把每一段「走到哪了」交进来，分段头只负责在**变化的那一拍**演一下，静态外观
 *  在三种状态下完全一样（这里仍然不是步骤条，不靠高亮表态）：
 *  · 轮到一段（idle → active）：中间那条线自左向右画出来；
 *  · 一段齐了（→ done）：斜切块咬合落位，STEP 读数重读一遍 —— 机器把计数往前走了一格。
 *  减少动效下什么都不播：进度本身已经由页面内容说明（文件传完了、按钮能按了）。
 */
import { ref, watch } from 'vue'
import { prefersReducedMotion } from '@/composables/motion'
import { clampIn, motionEase, motionMs } from '@/composables/page-motion'

const props = defineProps<{
  /** 段号，如 '01' */
  code: string
  /** 段落名，中文 */
  title: string
  /** 右侧的进度读数，如 'STEP 1/3'。窄屏隐藏（那一行已经很挤） */
  step?: string
  /** active = 正在填这一段；done = 这一段已经齐了。不传就是不表态。 */
  state?: 'active' | 'done'
  /** 排进换场的装配序列（data-asm）：分段头和它下面那块面板轮流入位。
   *  只给「头下面紧跟的就是一块面板」的页面用；中间夹着别的内容的页面不要挂 ——
   *  那些内容不在序列里、会先出现，头顶上的分段头反而晚一拍。 */
  asm?: boolean
}>()

const cutEl = ref<HTMLElement | null>(null)
const lineEl = ref<HTMLElement | null>(null)
const stepEl = ref<HTMLElement | null>(null)

watch(
  () => props.state,
  (next, before) => {
    if (!next || prefersReducedMotion.value) return
    if (next === 'done') {
      clampIn(cutEl.value)
      stepEl.value?.animate([{ opacity: 0.35, transform: 'translate3d(-6px, 0, 0)' }], {
        duration: motionMs('--motion-dur-base', 180),
        easing: motionEase('--motion-ease-out'),
        fill: 'none',
      })
    } else if (!before && lineEl.value) {
      lineEl.value.animate([{ transform: 'scaleX(0)' }], {
        duration: motionMs('--motion-dur-line', 520),
        easing: motionEase('--motion-ease-out'),
        fill: 'none',
      })
    }
  },
)
</script>

<template>
  <div class="flex items-center gap-2.5" :data-asm="asm ? '' : undefined">
    <span ref="cutEl" class="cut h-3.5 w-2 shrink-0 bg-[var(--accent-text)]" aria-hidden="true" />
    <span class="readout shrink-0">{{ code }} //</span>
    <h2 class="font-heading shrink-0 text-sm font-bold">{{ title }}</h2>
    <span
      ref="lineEl"
      class="h-px min-w-4 flex-1 origin-left"
      style="background-color: var(--border)"
      aria-hidden="true"
    />
    <span v-if="step" ref="stepEl" class="readout hidden shrink-0 sm:inline">{{ step }}</span>
  </div>
</template>
