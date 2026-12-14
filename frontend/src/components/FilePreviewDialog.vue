<script setup lang="ts">
/** 统一文件预览弹窗：内嵌后端代理的 kkFileView 页面。
 *
 *  浏览器只跟 Flask 打交道：弹窗先通过 props 里的 target 调预览接口拿票据，
 *  再把 iframe 指向 `/api/preview/kk/<ticket>/onlinePreview?...`。
 *  kkFileView 本身只监听回环，端口地址从不出现在前端代码里。
 */
import { computed, ref, watch } from 'vue'
import { ExternalLink, FileWarning } from '@lucide/vue'
import { NButton, NModal, NSkeleton } from 'naive-ui'
import { ApiError } from '@/api/client'
import { previewApi } from '@/api/endpoints'

export type PreviewTarget =
  | { kind: 'order'; orderId: number; fileId: number; title: string }
  | { kind: 'preset'; presetId: number; title: string }
  | { kind: 'pending'; fileToken: string; title: string }

const props = defineProps<{ target: PreviewTarget | null }>()
const emit = defineEmits<{ close: [] }>()

const loading = ref(false)
const error = ref('')
const previewUrl = ref('')
const previewTitle = ref('')
const previewNotice = ref('')

/** 弹窗标题：有文件名就用文件名，否则退回传入的标题。 */
const title = computed(() => previewTitle.value || props.target?.title || '文件预览')

let requestSeq = 0

async function load(target: PreviewTarget): Promise<void> {
  const mySeq = ++requestSeq
  loading.value = true
  error.value = ''
  previewUrl.value = ''
  previewTitle.value = target.title
  previewNotice.value = ''
  try {
    const response =
      target.kind === 'order'
        ? await previewApi.orderFile(target.orderId, target.fileId)
        : target.kind === 'preset'
          ? await previewApi.presetDoc(target.presetId)
          : await previewApi.pendingFile(target.fileToken)
    if (mySeq !== requestSeq) return
    previewTitle.value = response.filename || target.title
    previewNotice.value = response.notice || ''
    // 后端返回的是相对站点根的路径（/api/preview/kk/…），交给同源 iframe 直接加载。
    previewUrl.value = response.url
  } catch (err) {
    if (mySeq !== requestSeq) return
    error.value = err instanceof ApiError ? err.message : '预览加载失败'
  } finally {
    if (mySeq === requestSeq) loading.value = false
  }
}

watch(
  () => props.target,
  (target) => {
    if (target) void load(target)
    else {
      requestSeq += 1
      previewUrl.value = ''
      previewNotice.value = ''
      error.value = ''
      loading.value = false
    }
  },
  { immediate: true },
)

function retry(): void {
  if (props.target) void load(props.target)
}
</script>

<template>
  <NModal
    :show="target !== null"
    preset="card"
    :bordered="false"
    class="w-[96vw] max-w-[1100px]"
    :title="`文件预览 · ${title}`"
    @update:show="(value: boolean) => { if (!value) emit('close') }"
  >
    <div class="preview-shell">
      <div v-if="loading" class="flex flex-col gap-2 p-4">
        <NSkeleton height="420px" :sharp="true" />
        <p class="text-xs text-ink-3">正在打开预览…</p>
      </div>

      <div v-else-if="error" class="flex flex-col items-start gap-3 p-6">
        <p class="flex items-center gap-2 text-sm" style="color: var(--warn)">
          <FileWarning :size="15" />
          {{ error }}
        </p>
        <NButton size="small" quaternary :loading="loading" @click="retry">重新加载</NButton>
      </div>

      <template v-else-if="previewUrl">
        <iframe
          :src="previewUrl"
          :title="title"
          class="preview-frame"
          referrerpolicy="same-origin"
        />
        <div class="flex items-center justify-between gap-3 px-4 py-2">
          <div class="flex min-w-0 flex-col gap-0.5">
            <span class="text-xs text-ink-3">在线预览 · 原文件以下载权限为准</span>
            <span v-if="previewNotice" class="text-2xs text-ink-3">{{ previewNotice }}</span>
          </div>
          <a
            :href="previewUrl"
            target="_blank"
            rel="noopener"
            class="inline-flex shrink-0 items-center gap-1 text-xs no-underline"
            style="color: var(--accent-text)"
          >
            <ExternalLink :size="12" />
            在新窗口打开
          </a>
        </div>
      </template>
    </div>
  </NModal>
</template>

<style scoped>
.preview-shell {
  display: flex;
  flex-direction: column;
  min-height: 420px;
}

.preview-frame {
  width: 100%;
  height: min(76vh, 760px);
  border: 1px solid var(--border);
  background: var(--paper);
}
</style>
