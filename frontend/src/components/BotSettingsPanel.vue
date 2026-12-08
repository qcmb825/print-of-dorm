<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { QrCode, RefreshCw, Upload } from '@lucide/vue'
import { NButton } from 'naive-ui'
import { ApiError } from '@/api/client'
import { BOT_QR_URL, botHintApi } from '@/api/endpoints'
import type { BotHint } from '@/api/types'
import { notify } from '@/composables/feedback'

defineProps<{
  canManageQr: boolean
}>()

const botHint = ref<BotHint | null>(null)
const botHintBusy = ref(false)
const botQrOk = ref(true)
const botQrInput = ref<HTMLInputElement | null>(null)

async function loadBotHint(): Promise<void> {
  try {
    botHint.value = await botHintApi.get()
    botQrOk.value = true
  } catch (error) {
    // 拉不到就不显示这一块的二维码与状态，其余设置照常用。
    if (!(error instanceof ApiError)) throw error
  }
}

async function reopenBotHint(): Promise<void> {
  botHintBusy.value = true
  try {
    await botHintApi.reset()
    await loadBotHint()
    notify.success('引导已重新打开 · 任意页面可见')
  } catch (error) {
    notify.error(error instanceof ApiError ? error.message : '操作未生效')
  } finally {
    botHintBusy.value = false
  }
}

function pickBotQr(): void {
  botQrInput.value?.click()
}

async function onBotQrPicked(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = '' // 同一个文件再选一次也要能触发 change。
  if (!file) return
  botHintBusy.value = true
  try {
    const res = await botHintApi.uploadQr(file)
    notify.success(res.msg || '二维码已更新')
    await loadBotHint()
  } catch (error) {
    notify.error(error instanceof ApiError ? error.message : '上传未完成 · 稍后重试')
  } finally {
    botHintBusy.value = false
  }
}

async function removeBotQr(): Promise<void> {
  botHintBusy.value = true
  try {
    await botHintApi.removeQr()
    notify.success('二维码已撤下')
    await loadBotHint()
  } catch (error) {
    notify.error(error instanceof ApiError ? error.message : '撤下未生效')
  } finally {
    botHintBusy.value = false
  }
}

onMounted(() => {
  void loadBotHint()
})
</script>

<template>
  <!-- 引导悬浮窗收起后，仍要在这里找回机器人号与二维码。 -->
  <section class="panel panel-raised mb-3 p-3.5 sm:p-4">
    <h2 class="mb-1 flex items-center gap-1.5 font-heading text-base font-bold">
      <QrCode :size="15" />
      QQ 机器人
    </h2>
    <p class="mb-3 text-xs leading-5 text-ink-3">
      在 QQ 里把文件发给机器人 · 选档位与份数即下单；打好后 QQ 直接推送。
      网页端与机器人下的单是<strong>同一份</strong>，在哪边查都一样。
    </p>
    <div class="flex flex-wrap items-start gap-4">
      <template v-if="botHint?.has_qr && botQrOk">
        <img
          :src="BOT_QR_URL"
          alt="QQ 机器人二维码"
          class="size-32 border object-contain"
          style="border-color: var(--border)"
          @error="botQrOk = false"
        />
      </template>
      <div
        v-else
        class="grid size-32 shrink-0 place-items-center border px-2 text-center text-xs"
        style="border-color: var(--border); color: var(--text-tertiary)"
      >
        <span>
          {{ botHint?.has_qr ? '二维码读取失败' : '管理员未上传二维码' }}
        </span>
      </div>

      <div class="flex min-w-[200px] flex-1 flex-col gap-2">
        <p class="text-xs leading-5 text-ink-3">
          <template v-if="botHint?.closed">
            右下角的引导已收起 · 点下方按钮可重新显示。
          </template>
          <template v-else>
            右下角引导会显示 {{ botHint?.max_clicks ?? 3 }} 次 · 点满后自动
            收起，之后可在本区找回。
          </template>
        </p>
        <div class="flex flex-wrap items-center gap-2">
          <NButton
            v-if="botHint?.closed"
            size="small"
            :loading="botHintBusy"
            @click="reopenBotHint"
          >
            <template #icon><RefreshCw :size="14" /></template>
            重新显示引导
          </NButton>
          <!-- 二维码代表站点对外的门面，仅高级视图可维护。 -->
          <template v-if="canManageQr">
            <NButton size="small" :loading="botHintBusy" @click="pickBotQr">
              <template #icon><Upload :size="14" /></template>
              {{ botHint?.has_qr ? '换一张二维码' : '上传二维码' }}
            </NButton>
            <NButton
              v-if="botHint?.has_qr"
              size="small"
              quaternary
              type="error"
              :loading="botHintBusy"
              @click="removeBotQr"
            >
              撤下
            </NButton>
            <input
              ref="botQrInput"
              type="file"
              accept="image/png,image/jpeg"
              class="hidden"
              @change="onBotQrPicked"
            />
          </template>
        </div>
      </div>
    </div>
  </section>
</template>
