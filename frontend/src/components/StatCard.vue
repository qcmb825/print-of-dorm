<script setup lang="ts">
/** 指标卡：**一枚仪表** —— 左缘刻度轨强调这里是一格「读数」。
 *
 *  数字带"变化反馈"（useValueTick）：看板是轮询刷新的，值真的变了才亮一下 ——
 *  它是"这一格刚刚更新过"的信号，而不是装饰。轮询但值没变时什么都不发生，
 *  所以不会变成每隔 20 秒全屏眨一次眼的定时闪烁。
 *
 *  数字本身会滚（useRollText）：首次出现时指针从零摆到读数，之后每次变化都从上一次的
 *  读数摆过去 —— 像仪表，不像网页里换了一个数。换场里挂上来时等面板让开再摆（whenRevealed），
 *  否则前半截摆在闸板底下，看见的已经是停住的读数。 */
import { computed, type Component } from 'vue'
import { useRollText, useValueTick, whenRevealed } from '@/composables/motion'

const props = withDefaults(
  defineProps<{
    label: string
    value: number | string
    hint?: string
    icon?: Component
    accent?: boolean
  }>(),
  { accent: false },
)

const ticking = useValueTick(() => props.value)
const rolled = useRollText(() => props.value, { wait: whenRevealed })

/** 数字的颜色：强调格一直是强调色；普通格只在"刚变过"的那一下取强调色。
 *  强调格因此看不到这一跳（它的数字本来就是强调色）—— 不给它另发明一种信号：
 *  同一页里两种变化反馈比"少一种"更容易让人误读。 */
const valueStyle = computed(() => (props.accent || ticking.value ? { color: 'var(--accent-text)' } : undefined))
</script>

<template>
  <div
    class="panel-raised stat-card flex flex-col gap-2.5 p-5 pl-6 sm:p-6 sm:pl-7"
    :class="accent && 'stat-card--accent'"
  >
    <div class="flex items-center justify-between gap-2">
      <span class="tech-label text-ink-3 tech-label--cn text-sm">{{ label }}</span>
      <component
        :is="icon"
        v-if="icon"
        :size="18"
        :style="{ color: accent ? 'var(--accent-text)' : 'var(--text-tertiary)' }"
        aria-hidden="true"
      />
    </div>
    <!-- 强调数字走 --accent-text 而不是 --primary：琥珀铺在卡面上只有约 1.8:1 ——
         连大号字要的 3:1 都不够；古铜压在同一个底上过 AA（数值以 audit:contrast 为准）。 -->
    <div
      class="stat-card__value value-tick tnum font-heading text-3xl leading-none font-bold sm:text-4xl"
      :style="valueStyle"
    >
      {{ rolled }}
    </div>
    <div v-if="hint" class="text-sm text-ink-3">{{ hint }}</div>
  </div>
</template>
