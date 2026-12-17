<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { NAlert, NButton, NInput, NModal, useMessage } from 'naive-ui'
import { ApiError } from '@/api/client'
import { staffOrderApi } from '@/api/endpoints'
import { DUPLEX_LABELS, type Order } from '@/api/types'
import {
  COLOR_TYPE_LABEL,
  copiesLabel,
  normalizePrice,
  orderFileLabel,
  paperLabel,
  pickupCodeLabel,
} from '@/utils/format'
import { useRollText } from '@/composables/motion'

const props = defineProps<{ order: Order | null }>()
const emit = defineEmits<{ close: []; saved: []; failed: [] }>()

/** 预估价那一格是裸的金额，做成滚动读数：弹窗每次打开，它从零摆到预填的那个数，
 *  像仪表通电后的第一下。关着的时候读数停在零上（那一行这时不渲染，零不会被人看见），
 *  所以下一单打开时又是从零摆起。减少动效下直接给终值（见 roll-up.ts）。 */
const estimateReadout = useRollText(() => {
  const estimate = props.order?.est_price
  return estimate === null || estimate === undefined ? '¥0.00' : `¥${estimate.toFixed(2)}`
})

const message = useMessage()
const priceInput = ref('')
const pricing = ref(false)

/** 空输入不算错（用户刚开始输），填了东西才给格式提示。 */
const priceError = computed(() =>
  priceInput.value.trim() === '' ? null : normalizePrice(priceInput.value) === null
    ? '金额格式无效 · 上限 99999.99 / 最多两位小数'
    : null,
)

watch(
  () => props.order,
  (order) => {
    if (!order) {
      priceInput.value = ''
      return
    }
    if (order.price === null || order.price === undefined) {
      // 预估价只是管理员核定金额的起点，不会绕过确认直接提交。
      priceInput.value = order.est_price === null || order.est_price === undefined
        ? ''
        : order.est_price.toFixed(2)
    } else {
      // 已有金额优先于预估价，避免覆盖已经确认的费用。
      priceInput.value = order.price.toFixed(2)
    }
  },
  { immediate: true },
)

async function submitPrice(): Promise<void> {
  const order = props.order
  if (!order) return
  const amount = normalizePrice(priceInput.value)
  if (amount === null) {
    message.error('金额格式无效 · 例 3.50')
    return
  }
  pricing.value = true
  try {
    // 金额按十进制字符串原样传递，不经过二进制浮点转换。
    await staffOrderApi.price(order.id, amount)
    message.success(
      order.price === null || order.price === undefined
        ? `单号 ${pickupCodeLabel(order.pickup_code)} · 已计费 ¥${Number(amount).toFixed(2)}`
        : `单号 ${pickupCodeLabel(order.pickup_code)} · 金额已改为 ¥${Number(amount).toFixed(2)}`,
    )
    emit('saved')
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '计费未完成 · 稍后重试')
    // 409「刚被别人计过费了」这类要刷一下才看得到新金额。
    emit('failed')
  } finally {
    pricing.value = false
  }
}
</script>

<template>
  <NModal
    :show="order !== null"
    preset="card"
    class="max-w-[420px]"
    :title="order && (order.price === null || order.price === undefined) ? '订单计费' : '修改金额'"
    :bordered="false"
    @update:show="(value: boolean) => !value && emit('close')"
  >
    <template v-if="order">
      <p class="mb-3 min-w-0 text-sm leading-6 text-ink-3">
        <span
          class="block truncate font-semibold text-ink"
          :title="order.preset_content ?? order.filename"
        >
          {{ orderFileLabel(order) }}
        </span>
        <span class="tnum">
          #{{ order.id }} ·
          {{ order.color_type ? COLOR_TYPE_LABEL[order.color_type] : '黑白' }}
          /
          {{ order.duplex ? DUPLEX_LABELS[order.duplex] : '单面' }}
          · {{ copiesLabel(order.copies) }} · {{ paperLabel(order.paper_name) }}
        </span>
      </p>
      <!-- 预设单没有文件，必须把这单要印的内容摆在计费输入框旁边。 -->
      <p
        v-if="order.preset_content"
        class="mb-3 px-3 py-2 text-xs leading-5 whitespace-pre-wrap"
        style="background-color: var(--muted)"
      >
        {{ order.preset_content }}
      </p>

      <p
        v-if="(order.price === null || order.price === undefined)
          && order.est_price !== null && order.est_price !== undefined"
        class="mb-3 text-xs leading-5 text-ink-3"
      >
        系统按下单时的
        <template v-if="order.est_pages"> {{ order.est_pages }} 页 </template>
        文件估算为
        <span class="tnum font-semibold text-ink">{{ estimateReadout }}</span>
        · 已预填，可改；最终金额以你打开文件核定为准。
      </p>

      <NInput
        v-model:value="priceInput"
        size="large"
        placeholder="例 3.50"
        :status="priceError ? 'error' : undefined"
        @keydown.enter="submitPrice"
      >
        <template #prefix>
          <span class="font-heading font-bold" style="color: var(--accent-text)">¥</span>
        </template>
      </NInput>
      <p class="mt-2 text-xs" :style="{ color: priceError ? 'var(--err)' : 'var(--text-tertiary)' }">
        {{ priceError ?? '最多两位小数 · 计费后订单从「待计费」进入「待打印」' }}
      </p>

      <NAlert
        v-if="order.price !== null && order.price !== undefined"
        type="warning"
        :bordered="false"
        class="mt-3"
      >
        当前 ¥{{ order.price.toFixed(2) }} · 修改后学生端立即生效。
      </NAlert>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton quaternary @click="emit('close')">取消</NButton>
        <NButton
          type="primary"
          class="!font-bold"
          :loading="pricing"
          :disabled="!priceInput.trim() || priceError !== null"
          :title="priceInput.trim() === '' ? '先填金额' : (priceError ?? undefined)"
          @click="submitPrice"
        >
          {{ order && (order.price === null || order.price === undefined) ? '确认计费' : '保存金额' }}
        </NButton>
      </div>
    </template>
  </NModal>
</template>
