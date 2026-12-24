<script setup lang="ts">
/** 页面标题区：**一份电子文档的头**。
 *
 *  海报式三层：① 机读行（编号黑块 + 英文页名 + 校时）② 主体（描边巨号编号 + 巨题）
 *  ③ 收尾的墨梁。描边巨号是「占场」用的，读屏不读（编号在机读行里已经有一份）。
 *
 *  编号从路由 meta.code 取，不要求调用方传 ——「页面编号」只有一个事实来源
 *  （router/index.ts），页面增删时不会出现"界面上的编号和导航对不上"。
 *
 *  heading：管理端用 lg，学生端用 md。手机屏幕高度有限，
 *  巨题会占掉过多屏高，而学生端以手机为主。
 */
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useClock } from '@/composables/clock'

const props = defineProps<{
  title: string
  subtitle?: string
  heading?: 'lg' | 'md'
  /** 数据通道的健康度。挂在校时基光标上：
   *  · live  正常（默认）—— 1.1s 单闪，与全站一致；
   *  · alarm 连续拉取失败 —— 同周期**双闪**。这是给既有循环加语义分档，
   *    不是新增一件常驻循环 —— 全站的光标与状态灯都是这一个周期。
   *  为什么用闪烁频率而不是加个红点：红点会变成第二个"状态色"，
   *  而这一页没有"错误状态"这个概念 —— 数据旧了也是数据，只是别再装作是新的。 */
  channel?: 'live' | 'alarm'
}>()

const route = useRoute()
const pageCode = computed(() => route.meta.code as string | undefined)
/** 英文页名（眉题的第二段）。与巨号幽灵字同一个事实来源（route.meta.en）。 */
const enName = computed(() => route.meta.en as string | undefined)

/** 字号落差即层级：lg 档桌面 100px（--text-6xl），md 档 52px。
 *  上一版封顶 44px 被评「太规矩」—— 这套语言的层级本来就靠极端落差建立。 */
const headingClass = computed(() =>
  props.heading === 'md' ? 'ph__title--md' : 'ph__title--lg',
)

/** 同步时钟（SYNC 字段）。它是把"文档"读成"电子文档"最省力的一处 ——
 *  纸上不会有正在走的秒。约束与理由见 composables/clock.ts。 */
const clock = useClock()

/** 巨题拆成可以各自落位的单元：一个汉字一格，连续的字母 / 数字是一个词（拆开就不是一个词了），
 *  空白原样留着。换场时它们逐格落进字模（样式见 base.css 的「装配」一节）；
 *  平时读起来与不拆的标题没有差别（每一格只是一个行内块，字距仍由标题统一管）。
 *  --unit-i 只数会动的格：空白不参与节拍。 */
const titleUnits = computed(() => {
  const units: { text: string; space: boolean; index: number }[] = []
  let index = 0
  for (const match of props.title.matchAll(/\s+|[\u3400-\u4dbf\u4e00-\u9fff]|[^\s\u3400-\u4dbf\u4e00-\u9fff]+/g)) {
    const space = /^\s+$/.test(match[0])
    units.push({ text: match[0], space, index: space ? 0 : index++ })
  }
  return units
})
</script>

<template>
  <!-- page-head / page-title__unit / page-head__desc / page-head__actions 这几个类名
       是换场装配动画的钩子（base.css「装配」一节），改名要连那边一起改。 -->
  <header class="page-head ph" :class="heading === 'md' && 'ph--md'">
    <div class="ph__meta">
      <span v-if="pageCode" class="ph__code">{{ pageCode }}</span>
      <span v-if="enName" class="ph__en">// {{ enName }}</span>
      <span class="ph__meta-rule" aria-hidden="true" />
      <span class="field ph__sync" aria-hidden="true">
        <span class="field__k">SYNC</span>
        <span class="field__v tnum">{{ clock || '--:--:--' }}</span>
        <span class="caret" :class="channel === 'alarm' && 'caret--alarm'" />
      </span>
    </div>

    <div class="ph__body">
      <span v-if="pageCode" class="ph__index" aria-hidden="true">{{ pageCode }}</span>
      <div class="ph__titles">
        <div class="flex max-w-full flex-wrap items-center gap-3">
          <h1 class="ph__title" :class="headingClass" :aria-label="title">
            <template v-for="(unit, index) in titleUnits" :key="index">
              <span v-if="unit.space"> </span>
              <span
                v-else
                class="page-title__unit"
                aria-hidden="true"
                :style="{ '--unit-i': unit.index }"
              >{{ unit.text }}</span>
            </template>
          </h1>
          <slot name="title-append" />
        </div>
        <p v-if="subtitle" class="page-head__desc ph__desc">{{ subtitle }}</p>
      </div>
      <div class="page-head__actions ph__actions">
        <slot name="actions" />
      </div>
    </div>

    <div class="page-head__foot ph__rule" aria-hidden="true">
      <span class="ph__rule-block" />
      <span class="ph__rule-line" />
      <span class="ph__rule-tag">SECTOR {{ pageCode ?? '--' }}</span>
    </div>
  </header>
</template>

