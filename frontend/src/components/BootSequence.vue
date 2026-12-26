<script setup lang="ts">
/** 登录授权仪式（POST）：登录成功后的全屏电影级终端接入动画。
 *
 *  上下曜岩帷幕合拢 → 香槟金地平发丝线由中向外延展 → 遮罩浮出巨字标题与核验节点 →
 *  三阶段状态依次点亮并平滑交棒给路由转场。
 *  保留全部五条安全纪律：硬超时看门狗、读屏单一结论、真实事件口径、
 *  prefers-reduced-motion 零阻断直进、z-index: 90 不压 RouteVeil。
 */
import { onBeforeUnmount, onMounted, ref } from 'vue'

withDefaults(
  defineProps<{
    /** 目标外壳名，显示在右下角（STUDENT / STAFF）。 */
    target?: string
  }>(),
  { target: 'STUDENT' },
)

const emit = defineEmits<{ done: [] }>()

const STAGES = [
  { code: '01', label: 'CREDENTIAL' },
  { code: '02', label: 'SESSION' },
  { code: '03', label: 'TERMINAL' },
] as const

/** 硬上限：超过无条件放行，绝不锁死用户。 */
const HARD_LIMIT_MS = 3200

const visible = ref(false)
const activeStage = ref(-1)
const finished = ref(false)

let timers: ReturnType<typeof setTimeout>[] = []
let handoff: ReturnType<typeof setTimeout> | undefined

function clearTimers(): void {
  for (const timer of timers) clearTimeout(timer)
  timers = []
}

function finish(): void {
  if (finished.value) return
  finished.value = true
  clearTimers()
  handoff = setTimeout(() => {
    handoff = undefined
    visible.value = false
    emit('done')
  }, 420)
}

onMounted(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    finish()
    return
  }
  visible.value = true
  // 三阶段节点从容依次点亮，与香槟金地平线推进同步
  timers.push(setTimeout(() => { activeStage.value = 0 }, 520))
  timers.push(setTimeout(() => { activeStage.value = 1 }, 820))
  timers.push(setTimeout(() => { activeStage.value = 2 }, 1120))
  timers.push(setTimeout(finish, 1580))
  timers.push(setTimeout(finish, HARD_LIMIT_MS))
})

onBeforeUnmount(() => {
  clearTimers()
  if (handoff !== undefined) {
    clearTimeout(handoff)
    handoff = undefined
    emit('done')
  }
})
</script>

<template>
  <Teleport to="body">
    <div v-if="visible" class="post" :data-finished="finished ? '' : undefined">
      <div class="post__curtain post__curtain--top" aria-hidden="true" />
      <div class="post__curtain post__curtain--bottom" aria-hidden="true" />

      <div class="post__mat" aria-hidden="true">
        <div class="post__grid" />

        <div class="post__head">
          <span class="readout">SYS // NEKO PRINT</span>
          <span class="readout">TERMINAL 00</span>
        </div>

        <div class="post__stage">
          <div class="post__mask">
            <p class="post__eyebrow">
              <span class="post__dot" />
              <span>AUTHORIZATION GRANTED</span>
            </p>
          </div>

          <div class="post__mask">
            <h1 class="post__hero">NEKO PRINT</h1>
          </div>

          <div class="post__horizon">
            <span class="post__horizon-track" />
            <span class="post__horizon-beam" />
          </div>

          <div class="post__mask">
            <p class="post__sub">身份核验通过 · 正在接入终端</p>
          </div>

          <ol class="post__nodes">
            <li
              v-for="(item, idx) in STAGES"
              :key="item.code"
              class="post__node"
              :class="idx <= activeStage && 'post__node--on'"
            >
              <span class="post__node-dot" />
              <span class="post__node-code">{{ item.code }}</span>
              <span class="post__node-label">{{ item.label }}</span>
            </li>
          </ol>
        </div>

        <div class="post__foot">
          <span class="readout">PROTOCOL // AUTH</span>
          <span class="readout">DEST // {{ target }}</span>
        </div>
      </div>

      <p class="sr-only" role="status">登录成功，正在进入</p>
    </div>
  </Teleport>
</template>
