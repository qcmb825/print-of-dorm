<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { QrCode, RefreshCw, Upload } from '@lucide/vue'
import { NButton } from 'naive-ui'
import { ApiError } from '@/api/client'
import { BOT_QR_URL, botHintApi } from '@/api/endpoints'
import type { BotHint } from '@/api/types'
import { notify } from '@/composables/feedback'
import { ackLine } from '@/composables/page-motion'

defineProps<{
  canManageQr: boolean
}>()

const botHint = ref<BotHint | null>(null)
const botHintBusy = ref(false)
const botQrOk = ref(true)
const botQrInput = ref<HTMLInputElement | null>(null)
/** 这一块面板本体：三个动作办成时，合闸线画在它的上缘。 */
const panel = ref<HTMLElement | null>(null)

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
    ackLine(panel.value)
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
    // 办成了：面板上缘自左向右亮一条合闸线（与设置页其余几块保存成功是同一个动作）。
    ackLine(panel.value)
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
    ackLine(panel.value)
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
  <!-- 引导悬浮窗收起后，仍要在这里找回机器人号与二维码。
       宽度收在 .measure 里：这是一块说明 + 一个动作的表单区，与设置页其余几块同宽、同左缘。 -->
  <section ref="panel" class="panel panel-raised measure mb-3 p-3.5 sm:p-4">
    <h2 class="mb-1 flex items-center gap-1.5 font-heading text-base font-bold">
      <QrCode :size="15" />
      QQ 机器人
    </h2>
    <!-- 说明写成规格行：下单、推送、订单各一行（键取原句里的那个词），
         原先三件事连成两行字，「两边是同一份单」这句最要紧的反而埋在句尾。
         顶上留一段：原来那一段话是 p，靠浏览器默认的上外边距与标题隔开，
         换成 div 之后那段空白没有了，得自己给。 -->
    <div class="mb-3 mt-3 flex flex-col gap-1.5">
      <div class="field field--cn">
        <span class="field__k">下单</span>
        <span class="field__lead" />
        <span class="field__v">在 QQ 里把文件发给机器人 · 选档位与份数即下单</span>
      </div>
      <div class="field field--cn">
        <span class="field__k">推送</span>
        <span class="field__lead" />
        <span class="field__v">打好后 QQ 直接推送</span>
      </div>
      <div class="field field--cn">
        <span class="field__k">订单</span>
        <span class="field__lead" />
        <span class="field__v">网页端与机器人下的单是<strong>同一份</strong> · 在哪边查都一样</span>
      </div>
    </div>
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
        <!-- 引导的状态也是一行规格：键是那条引导，值是它现在的状态与下一步。 -->
        <div class="field field--cn">
          <template v-if="botHint?.closed">
            <span class="field__k">右下角的引导</span>
            <span class="field__lead" />
            <span class="field__v">已收起 · 点下方按钮可重新显示</span>
          </template>
          <template v-else>
            <span class="field__k">右下角引导</span>
            <span class="field__lead" />
            <span class="field__v">会显示 {{ botHint?.max_clicks ?? 3 }} 次 · 点满后自动收起 · 之后可在本区找回</span>
          </template>
        </div>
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
