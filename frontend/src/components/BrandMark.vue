<script setup lang="ts">
/** 品牌标识：方块图标 + 名称 + 等宽副标签，取自参考站的顶栏处理。 */
import { Printer } from '@lucide/vue'
</script>

<template>
  <!-- 图标底是「淡琥珀面 + 古铜框」：框是一条线，线一律古铜 ——
       淡琥珀描边铺在同色的底上等于没有框，那一格读成一块没有边的黄。 -->
  <RouterLink to="/" class="flex shrink-0 items-center gap-2.5 no-underline" style="color: inherit">
    <span
      class="grid size-9 shrink-0 place-items-center border"
      style="
        background-color: var(--accent-tint-soft-solid);
        border-color: var(--accent-text);
        color: var(--accent-text);
      "
      aria-hidden="true"
    >
      <Printer :size="18" />
    </span>
    <span class="flex flex-col leading-none whitespace-nowrap">
      <span class="font-heading text-base font-bold tracking-tight">猫娘打印服务</span>
      <span class="tech-label mt-0.5 text-ink-3 text-2xs">Neko Print</span>
    </span>
  </RouterLink>
</template>
