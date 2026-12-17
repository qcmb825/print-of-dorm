<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  NButton,
  NInputNumber,
  NModal,
  NRadioButton,
  NRadioGroup,
  NSelect,
  useMessage,
} from 'naive-ui'
import { ApiError } from '@/api/client'
import { priceTableApi, staffOrderApi } from '@/api/endpoints'
import type { Order, PriceItem } from '@/api/types'
import { resolveOrderFileParams } from '@/utils/orderFiles'

interface ParamRow {
  file_id: number
  filename: string
  pages: number | null
  copies: number
  duplex: 'single' | 'double'
  price_item_id: number | null
}

const props = defineProps<{ order: Order | null }>()
const emit = defineEmits<{ close: []; saved: [] }>()

const message = useMessage()
const paramsRows = ref<ParamRow[]>([])
const paramItems = ref<PriceItem[]>([])
const paramSaving = ref(false)

const paramItemOptions = computed(() =>
  paramItems.value.map((item) => ({ label: item.label, value: item.id })),
)

/** 不支持双面的档位直接禁用对应选项，而不是等保存时被服务端拒绝。 */
function duplexAllowed(itemId: number | null): boolean {
  if (itemId === null) return true
  const item = paramItems.value.find((entry) => entry.id === itemId)
  return item ? item.price_double !== null : true
}

watch(
  () => props.order,
  (order) => {
    if (!order) {
      paramsRows.value = []
      return
    }
    paramsRows.value = (order.files ?? []).map((file) => {
      const params = resolveOrderFileParams(order, file)
      return {
        file_id: file.id,
        filename: file.filename,
        pages: file.pages ?? null,
        copies: params.copies ?? 1,
        duplex: params.duplex ?? 'single',
        price_item_id: params.priceItemId,
      }
    })
    // 价目项拉一次就缓存，避免每次打开弹窗都重复请求。
    if (!paramItems.value.length) void loadParamItems()
  },
  { immediate: true },
)

async function loadParamItems(): Promise<void> {
  try {
    const data = await priceTableApi.load()
    paramItems.value = data.items ?? []
  } catch {
    // 拉不到就只让改份数 / 单双面；档位留空，服务端会保留原档。
  }
}

async function submitParams(): Promise<void> {
  const order = props.order
  if (!order || paramSaving.value) return
  paramSaving.value = true
  try {
    const data = await staffOrderApi.updateParams(order.id, {
      files: paramsRows.value.map((row) => ({
        file_id: row.file_id,
        copies: row.copies,
        duplex: row.duplex,
        price_item_id: row.price_item_id,
      })),
    })
    message.success(data.changed ? '参数已更新 · 已留痕' : '参数没有变化')
    emit('saved')
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '改参数失败 · 稍后重试')
  } finally {
    paramSaving.value = false
  }
}
</script>

<template>
  <NModal
    :show="order !== null"
    preset="card"
    class="max-w-[560px]"
    title="改打印参数"
    :bordered="false"
    @update:show="(value: boolean) => !value && emit('close')"
  >
    <template v-if="order">
      <p class="mb-3 text-xs leading-5 text-ink-3">
        改完会重算预估价，并在时间线上留一条「修改参数」。没动的格保持原样。
      </p>
      <!-- 逐份过目：每一份按顺序入位（.motion-stagger）。弹窗挂在 body 上、不在装配序列里，
           这一条只在弹窗打开时播一遍。 -->
      <div class="motion-stagger space-y-2.5">
        <div
          v-for="(row, index) in paramsRows"
          :key="row.file_id"
          class="border p-2.5"
          style="border-color: var(--border)"
        >
          <p class="mb-2 min-w-0 truncate text-xs font-semibold" :title="row.filename">
            <span class="tnum text-ink-3">{{ index + 1 }}.</span> {{ row.filename }}
            <span v-if="row.pages != null" class="tnum font-normal text-ink-3">
              · {{ row.pages }} 页
            </span>
          </p>
          <div class="grid gap-2 sm:grid-cols-3">
            <NSelect
              v-model:value="row.price_item_id"
              :options="paramItemOptions"
              size="small"
              clearable
              placeholder="档位"
            />
            <NInputNumber
              v-model:value="row.copies"
              :min="1"
              :max="50"
              size="small"
              placeholder="份数"
            />
            <NRadioGroup v-model:value="row.duplex" size="small">
              <NRadioButton value="single">单面</NRadioButton>
              <NRadioButton value="double" :disabled="!duplexAllowed(row.price_item_id)">
                双面
              </NRadioButton>
            </NRadioGroup>
          </div>
        </div>
      </div>
    </template>
    <template #footer>
      <div class="flex justify-end gap-2">
        <NButton quaternary @click="emit('close')">取消</NButton>
        <NButton type="primary" :loading="paramSaving" @click="submitParams">保存</NButton>
      </div>
    </template>
  </NModal>
</template>
