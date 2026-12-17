<script setup lang="ts">
/** 两端外壳共用的页脚带：一条墨面上的一行印刷标记 —— 色标、状态灯、刻度、版号。
 *
 *  它留在文档流且不挂视差：悬浮会遮挡内容，而逐帧移动整行文字会反复重栅格化，
 *  反而降低可读性。
 *
 *  2026-12 把原来叠在一起的两行（状态带 + 装饰条）并成这一行。两行说的其实是
 *  同一件事（「这一页是哪一张、终端还活着」），分成上下两条读起来像重复了两遍，
 *  而且两条都是 45% 墨的小字，压在幽灵字上读成一片水渍。合并之后：
 *  · 行数从两行减到一行，重复的记号（第二个页码框、第二把刻度尺）不再出现；
 *  · 底是一块**墨面**（留黑的几处结构性位置之一）—— 读数从「淡墨小字」变成
 *    「墨上的浅字」，而且幽灵字被它整个盖住，不再从页脚读数底下透上来。
 *  同一个 .readout 在这里自动取浅色（.ink-plate 就地换墨），模板不用另写一套字色。
 */
import { useRoute } from 'vue-router'
import { usePointerTelemetry } from '@/composables/motion'

defineProps<{ pageNo: string }>()

const route = useRoute()

/** 指针坐标读数：仪器角上那块一直在报数的坐标窗（只在有悬停指针的设备上出数，见 telemetry.ts）。
 *  它是这条带上唯一「会跟着人动」的东西 —— 页面静止时它也静止，指针一动它就报数。 */
// 解构成顶层 ref：模板只自动解包顶层 ref，套在对象里的不会被解包。
const { x: pointerX, y: pointerY } = usePointerTelemetry()
</script>

<template>
  <!-- 页脚带留在文档流里，不悬浮遮挡内容；整行是装饰，不进入朗读流。 -->
  <div
    class="ink-plate mt-10 flex items-center gap-4 px-4 py-2.5 select-none"
    aria-hidden="true"
  >
    <!-- 色标：整套语言里唯一"有攻击性"的记号，这里只作校色用（墨面上走琥珀）。 -->
    <span class="hazard h-3 w-9 shrink-0" />

    <span class="flex shrink-0 items-center gap-1.5">
      <span class="status-led" />
      <!-- 最窄的一档（< 24rem，320 宽的手机）只留灯：带上这六个音节，整行要挤出带外三十来个像素，
           而带子不裁切，溢出的字会落在纸面上。 -->
      <span class="readout hidden min-[24rem]:inline">SESSION ACTIVE</span>
    </span>

    <!-- 窄屏只留状态与页码：这一行在手机上本来就在跟内容抢那几个字的位置。 -->
    <span class="ticks min-w-8 flex-1" />
    <span class="readout hidden shrink-0 sm:inline">{{ route.meta.code ?? '--' }} // PRINT SERVICE</span>
    <span class="ticks hidden min-w-8 flex-1 sm:block" />
    <span class="readout hidden shrink-0 sm:inline">REV 2.006</span>
    <!-- 坐标读数：四位定宽（tnum），数字跳的时候整行不挪位。 -->
    <span class="readout tnum hidden shrink-0 lg:inline">X {{ pointerX }} / Y {{ pointerY }}</span>
    <span class="readout shrink-0">P.{{ pageNo }}</span>
  </div>
</template>
