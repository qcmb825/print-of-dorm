<script setup lang="ts">
/** 两端外壳共用的状态带。它留在文档流且不挂视差：悬浮会遮挡内容，
 *  而逐帧移动整行文字会反复重栅格化，反而降低可读性。 */
import { useRoute } from 'vue-router'

defineProps<{ pageNo: string }>()

const route = useRoute()
</script>

<template>
  <!-- 状态带留在文档流里，不悬浮遮挡内容；会呼吸的读数不进入朗读流。 -->
  <div
    class="mt-8 flex items-center gap-3 border-t pt-1.5"
    style="border-color: var(--border)"
  >
    <span class="flex shrink-0 items-center gap-1.5" aria-hidden="true">
      <span class="status-led" />
      <span class="readout">SESSION ACTIVE</span>
    </span>
    <span class="readout hidden shrink-0 sm:inline">
      {{ route.meta.code ?? '--' }} // PRINT SERVICE
    </span>
    <span class="ticks min-w-8 flex-1" aria-hidden="true" />
    <span class="readout hidden shrink-0 sm:inline" aria-hidden="true">P.{{ pageNo }}</span>
  </div>
</template>
