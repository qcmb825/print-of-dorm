<script setup lang="ts">
/** 主区背景水印：当前页的英文代号（route.meta.en），空心描边出血排印。
 *  位于内容流之前，只从页边、栏距和留白处透出，不遮挡实底卡片与数据。 */
import { useRoute } from 'vue-router'

withDefaults(defineProps<{ /** 兼容布局传入属性（保留签名避免破坏调用方）。 */ vticksClass?: string }>(), {
  vticksClass: '',
})

const route = useRoute()
</script>

<template>
  <span class="watermark" data-parallax style="--depth: 20px" aria-hidden="true">
    {{ route.meta.en ?? route.meta.code }}
  </span>
</template>
