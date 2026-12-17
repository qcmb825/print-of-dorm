<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Pencil, Plus, Printer, Search, Trash2 } from '@lucide/vue'
import {
  NButton,
  NFormItem,
  NInput,
  NSelect,
  NSkeleton,
  NSwitch,
  useMessage,
} from 'naive-ui'
import { ApiError } from '@/api/client'
import { printersApi } from '@/api/endpoints'
import type { Printer as PrinterEntity } from '@/api/types'
import EmptyState from '@/components/EmptyState.vue'
import { confirmAction } from '@/composables/feedback'
import { useRollText } from '@/composables/motion'

const props = defineProps<{
  printers: PrinterEntity[]
  loading: boolean
  reload: (silent?: boolean) => Promise<void>
}>()

const message = useMessage()

/** 「启用几台 / 共几台」是两格裸的读数：滚动（useRollText）—— 停用一台之后，
 *  数字从 2 摆到 1，而不是跳过去。减少动效下直接给终值（见 roll-up.ts）。 */
const activeReadout = useRollText(() => props.printers.filter((p) => p.is_active === 1).length)
const totalReadout = useRollText(() => props.printers.length)
const editingPrinterId = ref<number | null>(null)
const savingPrinter = ref(false)
const probing = ref(false)
const probeModel = ref<string | null>(null)

const printerForm = reactive({
  name: '',
  host: '',
  mode: 'ipp' as 'ipp' | 'raw9100',
  port: '',
  ipp_path: '/ipp/print',
})

const canSubmitPrinter = computed(
  () => printerForm.name.trim().length >= 2
    && printerForm.host.trim().length >= 3
    && !savingPrinter.value,
)

/** 提交按钮灰着的原因（挂 title）。条件与 canSubmitPrinter 一一对应，只是把「哪一条没过」说出来。 */
const printerSubmitBlockReason = computed(() => {
  if (savingPrinter.value) return '保存中'
  if (printerForm.name.trim().length < 2) return '名称至少 2 个字符'
  if (printerForm.host.trim().length < 3) return '先填主机地址（IP 或主机名）'
  return null
})

const modeOptions = [
  { label: 'ipp（推荐：带份数/单双面/彩黑参数，拿得到任务号）', value: 'ipp' },
  { label: 'raw9100（兜底：无任务回报，参数只有单双面/份数）', value: 'raw9100' },
]

function resetPrinterForm(): void {
  editingPrinterId.value = null
  printerForm.name = ''
  printerForm.host = ''
  printerForm.mode = 'ipp'
  printerForm.port = ''
  printerForm.ipp_path = '/ipp/print'
  probeModel.value = null
}

function startEditPrinter(printer: PrinterEntity): void {
  editingPrinterId.value = printer.id
  printerForm.name = printer.name
  printerForm.host = printer.host
  printerForm.mode = printer.mode
  printerForm.port = printer.port === 0 ? '' : String(printer.port)
  printerForm.ipp_path = printer.ipp_path
  probeModel.value = null
}

async function probePrinter(): Promise<void> {
  const host = printerForm.host.trim()
  if (!host) {
    message.warning('先填主机地址再探测')
    return
  }
  probing.value = true
  probeModel.value = null
  try {
    const result = await printersApi.probe(host)
    printerForm.mode = result.mode
    printerForm.port = result.port === 631 && result.ipp_path === '/ipp/print' ? '' : String(result.port)
    printerForm.ipp_path = result.ipp_path ?? printerForm.ipp_path
    probeModel.value = result.model
    message.success(result.model ? `探到了：${result.model}` : '探到了，参数已回填')
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '探测未完成')
  } finally {
    probing.value = false
  }
}

async function submitPrinter(): Promise<void> {
  savingPrinter.value = true
  const payload = {
    name: printerForm.name.trim(),
    host: printerForm.host.trim(),
    mode: printerForm.mode,
    port: printerForm.port.trim(),
    ipp_path: printerForm.ipp_path.trim(),
  }
  try {
    if (editingPrinterId.value === null) {
      await printersApi.create(payload)
      message.success('打印机已创建')
    } else {
      await printersApi.update(editingPrinterId.value, payload)
      message.success('打印机已更新')
    }
    resetPrinterForm()
    await props.reload(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '保存未生效')
  } finally {
    savingPrinter.value = false
  }
}

async function togglePrinterActive(printer: PrinterEntity): Promise<void> {
  try {
    await printersApi.setActive(printer.id, printer.is_active !== 1)
    message.success(printer.is_active === 1 ? '已停用' : '已启用')
    await props.reload(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '切换未生效')
  }
}

async function removePrinter(printer: PrinterEntity): Promise<void> {
  const action = await confirmAction({
    title: '删除打印机',
    content: `「${printer.name}」将从下发选择器里消失。历史下发记录（print_jobs）不跟着删，仍可在数据库里查到。`,
    positiveText: '删除',
    dangerous: true,
  })
  if (!action) return
  try {
    await printersApi.remove(printer.id)
    message.success(`打印机「${printer.name}」已删除`)
    if (editingPrinterId.value === printer.id) resetPrinterForm()
    await props.reload(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '删除未生效')
  }
}
</script>

<template>
  <section class="panel mt-4 p-4">
    <h3 class="mb-3 flex items-center gap-2 font-heading text-base font-bold">
      <component
        :is="editingPrinterId === null ? Plus : Pencil"
        :size="15"
        style="color: var(--accent-text)"
      />
      {{ editingPrinterId === null ? '添加打印机' : `编辑打印机 #${editingPrinterId}` }}
      <span class="tech-label ml-2 text-ink-3 tech-label--cn text-xs">
        启用 {{ activeReadout }} 台 / 共 {{ totalReadout }} 台
      </span>
    </h3>

    <div class="grid gap-3 lg:grid-cols-[1fr_1fr_auto]">
      <NFormItem label="名称" :show-feedback="false" class="!mb-0">
        <NInput
          v-model:value="printerForm.name"
          :maxlength="40"
          placeholder="例：黑白机 / 彩机（订单台按它显示）"
        />
      </NFormItem>
      <NFormItem label="主机地址（IP 或主机名）" :show-feedback="false" class="!mb-0">
        <NInput
          v-model:value="printerForm.host"
          :maxlength="120"
          placeholder="打印机面板的网络设置里能查到"
        />
      </NFormItem>
      <div class="flex items-end">
        <NButton
          :loading="probing"
          :disabled="printerForm.host.trim().length < 3"
          :title="printerForm.host.trim().length < 3 ? '先填主机地址' : undefined"
          @click="probePrinter"
        >
          <template #icon><Search :size="14" /></template>
          探测
        </NButton>
      </div>
    </div>
    <p class="mt-1.5 text-xs text-ink-3">
      探测会实测这台机器说哪种协议、队列路径是什么、型号叫什么，并回填下面三项。
      <template v-if="probeModel"> —— 探到的型号：<span class="font-semibold">{{ probeModel }}</span></template>
    </p>

    <div class="mt-3 grid gap-3 sm:grid-cols-3">
      <NFormItem label="协议(模式)" :show-feedback="false" class="!mb-0">
        <NSelect v-model:value="printerForm.mode" :options="modeOptions" />
      </NFormItem>
      <NFormItem label="端口（留空 = 协议默认 631/9100）" :show-feedback="false" class="!mb-0">
        <NInput v-model:value="printerForm.port" placeholder="留空 = 默认" />
      </NFormItem>
      <NFormItem label="IPP 队列路径" :show-feedback="false" class="!mb-0">
        <NInput
          v-model:value="printerForm.ipp_path"
          :disabled="printerForm.mode !== 'ipp'"
          placeholder="/ipp/print"
        />
      </NFormItem>
    </div>

    <div class="mt-3 flex items-center gap-2">
      <!-- 默认按钮而不是主按钮：这个组件整段嵌在「打印选项」页里，那一页唯一的主按钮
           是上方的「新建预设」；同一屏再放一颗黄的，两颗就都不像「主推进动作」了。 -->
      <NButton
        :loading="savingPrinter"
        :disabled="!canSubmitPrinter"
        :title="printerSubmitBlockReason ?? undefined"
        @click="submitPrinter"
      >
        <template #icon><Printer :size="15" /></template>
        {{ editingPrinterId === null ? '添加打印机' : '保存修改' }}
      </NButton>
      <NButton v-if="editingPrinterId !== null" quaternary @click="resetPrinterForm">
        取消编辑
      </NButton>
      <span class="text-xs text-ink-3">
        只收网络打印机（IPP / RAW 9100）· 地址必须与服务器同网段 · 停用只影响新下发
      </span>
    </div>

    <Transition
      mode="out-in"
      enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
      leave-to-class="opacity-0"
    >
      <div v-if="loading" key="loading" class="mt-4 space-y-2">
        <NSkeleton height="52px" />
        <NSkeleton height="52px" />
      </div>
      <EmptyState
        v-else-if="printers.length === 0"
        key="empty"
        class="mt-4"
        code="00"
        title="还没有配置打印机"
        hint="上面填好地址（可以先探测）→ 添加。一台都没配时，订单台不出现「下发打印」，照旧人工打印"
      />
      <TransitionGroup
        v-else
        key="populated"
        tag="div"
        class="mt-4 space-y-2"
        enter-active-class="transition duration-[var(--motion-dur-base)] ease-out"
        enter-from-class="opacity-0 translate-x-1"
        leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
        leave-to-class="opacity-0"
        move-class="transition duration-[var(--motion-dur-base)] ease-out"
      >
        <div
          v-for="printer in printers"
          :key="printer.id"
          class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border p-2.5"
          style="border-color: var(--border)"
        >
          <span class="text-sm font-bold">{{ printer.name }}</span>
          <span class="tnum text-xs text-ink-2">{{ printer.host }}</span>
          <span class="tech-label tech-label--cn text-2xs text-ink-3 tech-label--cn">{{ printer.mode }}</span>
          <!-- 「启用 / 停用」是中文小标签：走 13px（text-xs），不跟旁边的拉丁读数一起用 12px ——
               汉字在 12px 低于中文小标签的下限。 -->
          <span v-if="printer.is_active === 1" class="tech-label tech-label--cn text-xs" style="color: var(--ok)">启用</span>
          <span v-else class="tech-label tech-label--cn text-xs" style="color: var(--warn)">停用</span>
          <span class="ml-auto flex items-center gap-1">
            <NSwitch
              :round="false"
              size="small"
              :value="printer.is_active === 1"
              :aria-label="`启用 ${printer.name}`"
              @update:value="() => togglePrinterActive(printer)"
            />
            <NButton size="tiny" quaternary @click="startEditPrinter(printer)">
              <template #icon><Pencil :size="13" /></template>
            </NButton>
            <NButton size="tiny" quaternary @click="removePrinter(printer)">
              <template #icon><Trash2 :size="13" /></template>
            </NButton>
          </span>
          <p class="tnum w-full text-xs text-ink-3">
            #{{ printer.id }} · {{ printer.mode === 'ipp' ? `IPP ${printer.host}:${printer.port || 631}${printer.ipp_path}` : `RAW ${printer.host}:${printer.port || 9100}` }} · 添加人 {{ printer.author ?? '—' }}
          </p>
        </div>
      </TransitionGroup>
    </Transition>
  </section>
</template>
