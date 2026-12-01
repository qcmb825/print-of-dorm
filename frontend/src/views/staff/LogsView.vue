<script setup lang="ts">
/** 历史记录：全部订单操作留痕的查询与统计（管理端）。
 *
 *  与订单详情页那份时间线是同一份数据（`order_logs`），区别是这里看全局：
 *  「这段时间里大家都在干什么、哪一档堵住了」。页面分三块，从上到下依次是
 *  **筛条件 → 统计 → 明细**，因为读的人通常是先圈时间范围，再看总览，最后才逐条看。
 *
 *  两个约定：
 *  1. 列表与统计**共用同一份筛选条件**（后端也是同一个 WHERE）——
 *     各带各的筛选条件的话，统计上的数字和下面的明细对不上，而两边都"看着没错"。
 *  2. 动作文案、状态清单**全部来自后端响应**（`by_action` / `by_status`），
 *     前端不另抄一份：抄的那份不会报错，只会在后端调整时静静地过期。
 */
import { computed, h, onMounted, reactive, ref } from 'vue'
import { RefreshCw, Search, X } from '@lucide/vue'
import { NButton, NDataTable, NDatePicker, NInput, NSelect } from 'naive-ui'
import type { DataTableColumns } from 'naive-ui'
import { ApiError } from '@/api/client'
import { historyApi } from '@/api/endpoints'
import type { OrderLogRow, OrderLogStatsResponse, OrderStatus } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatusTag from '@/components/StatusTag.vue'
import { notify } from '@/composables/feedback'
import { LOG_ACTION_COLOR, fullTime } from '@/utils/format'

const filters = reactive({
  range: null as [number, number] | null,
  action: null as string | null,
  status: null as OrderStatus | null,
  q: '',
})

const logs = ref<OrderLogRow[]>([])
const stats = ref<OrderLogStatsResponse | null>(null)
const loading = ref(false)
const page = ref(1)
const size = ref(30)
const total = ref(0)

/** 一次筛选 = 一个序号，列表与统计**共用**它。
 *
 *  这两份数据是一起请求的，但连点两个筛选项时会有两轮请求同时在飞；
 *  先发的那一轮若后到，就会出现「明细是 A 条件、统计是 B 条件」——
 *  两边都看着像正常数据，谁也不会报错，只有人工核对才发现对不上。
 *  序号不是最新就整轮丢掉（loading 与错误提示一起丢，口径同 OrdersView.load）。 */
let requestSeq = 0

/** 本地日期（YYYY-MM-DD）。用本地时区而不是 toISOString：后者是 UTC，
 *  在东八区会让「今天」在晚上 8 点之后变成「明天」，筛出来的结果莫名其妙少一天。 */
function localDate(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function queryParams(): Record<string, string | number> {
  const params: Record<string, string | number> = {}
  if (filters.range) {
    params.from = localDate(filters.range[0])
    params.to = localDate(filters.range[1])
  }
  if (filters.action) params.action = filters.action
  if (filters.status) params.status = filters.status
  if (filters.q.trim()) params.q = filters.q.trim()
  return params
}

async function load(): Promise<void> {
  const mySeq = ++requestSeq
  loading.value = true
  try {
    const params = queryParams()
    const [list, overview] = await Promise.all([
      historyApi.list({ ...params, page: page.value, size: size.value }),
      historyApi.stats(params),
    ])
    // 列表与统计一起收、一起丢：只写回其中一份就正好是那个「条件不一致」的状态。
    if (mySeq !== requestSeq) return
    logs.value = list.logs
    total.value = list.total
    stats.value = overview
  } catch (error) {
    if (mySeq === requestSeq)
      notify.error(error instanceof ApiError ? error.message : '历史记录读取失败 · 稍后重试')
  } finally {
    if (mySeq === requestSeq) loading.value = false
  }
}

/** 改筛选条件一定要回到第 1 页：留在第 5 页会看到空列表，看着像「筛出来没有数据」。 */
function applyFilters(): void {
  page.value = 1
  void load()
}

function resetFilters(): void {
  filters.range = null
  filters.action = null
  filters.status = null
  filters.q = ''
  applyFilters()
}

const hasFilters = computed(
  () => !!(filters.range || filters.action || filters.status || filters.q.trim()),
)

// 下拉选项全部来自后端响应，见文件头第 2 条
const actionOptions = computed(() =>
  (stats.value?.by_action ?? []).map((item) => ({
    label: `${item.label}（${item.count}）`,
    value: item.action,
  })),
)
const statusOptions = computed(() =>
  (stats.value?.by_status ?? []).map((item) => ({
    label: `${item.status}（${item.count}）`,
    value: item.status,
  })),
)

/** 按天趋势画成一排小竖条：不引 ECharts —— 这一页只有一个单序列，
 *  为它加载 200KB 的图表库不值（看板页那边是另一回事，它图表多）。
 *  高度按最大值归一；非零柱用真正的像素下限，极端比例下也不能看不见。 */
const trend = computed(() => {
  const days = stats.value?.by_day ?? []
  const max = Math.max(1, ...days.map((d) => d.count))
  return days.map((d) => ({ ...d, percent: Math.round((d.count / max) * 100) }))
})
const trendMax = computed(() => Math.max(1, ...(stats.value?.by_day ?? []).map((d) => d.count)))
const showTrendCounts = computed(() => trend.value.length <= 12)
const trendGridStyle = computed(() => ({
  // 少数据也占据各自等分槽位，但柱子本身不随槽位无限变宽。
  gridTemplateColumns: `repeat(${Math.max(1, trend.value.length)}, minmax(0, 1fr))`,
  // 日期很多时只让图表内部横滚，不能把整个页面撑宽。
  minWidth: `${Math.max(0, trend.value.length * 20 - 3)}px`,
}))
function showTrendDate(index: number): boolean {
  const count = trend.value.length
  if (count <= 7 || index === 0 || index === count - 1) return true
  // 六个标签已经能交代时间范围；首尾在上面强制保留。
  const step = Math.ceil((count - 1) / 5)
  return index % step === 0
}

const statusFlow = computed(() => (stats.value?.by_status ?? []).filter((s) => s.count > 0))

const columns = computed<DataTableColumns<OrderLogRow>>(() => [
  {
    title: '时间',
    key: 'create_time',
    width: 165,
    render: (row) => h('span', { class: 'tnum text-xs text-ink-2' }, fullTime(row.create_time)),
  },
  {
    title: '订单',
    key: 'order_id',
    width: 90,
    render: (row) => h('span', { class: 'tnum text-xs' }, `#${row.order_id}`),
  },
  {
    title: '操作',
    key: 'action',
    width: 110,
    render: (row) =>
      h('span', { class: 'inline-flex items-center gap-1.5 text-xs font-semibold' }, [
        h('span', {
          class: 'inline-block size-2 shrink-0',
          style: `background-color: ${LOG_ACTION_COLOR[row.action] ?? 'var(--text-tertiary)'}`,
        }),
        row.action_label,
      ]),
  },
  {
    title: '说明',
    key: 'detail',
    minWidth: 260,
    render: (row) => h('span', { class: 'text-xs text-ink-2' }, row.detail || '—'),
  },
  {
    title: '结果状态',
    key: 'to_status',
    width: 110,
    render: (row) =>
      row.to_status
        ? h(StatusTag, { status: row.to_status, size: 'sm' })
        : h('span', { class: 'text-xs text-ink-4' }, '—'),
  },
  {
    title: '操作人',
    key: 'actor_nickname',
    width: 150,
    render: (row) =>
      h('span', { class: 'text-xs' }, [
        row.actor_nickname ?? h('span', { class: 'opacity-50' }, '（无归属）'),
        row.actor_role_label ? h('span', { class: 'ml-1 text-xs text-ink-4' },
                                 `· ${row.actor_role_label}`) : null,
      ]),
  },
])

/** 明细表的横向契约：**从列定义算出来**，不手写常数 —— 改列宽/加列时两处必然漂移，
 *  给大了不管屏幕多宽底部都挂着一条滚动条（订单台当年写死 1474 就是这么踩的）。
 *  说明列是 minWidth，按它的基准值计入。口径与 OrdersView / UsersView 一致。
 *  ⚠️ 与之配套的是**auto 布局**（默认），不要给 el-table 加 `table-layout="fixed"`：
 *  fixed 只按 width 分配、不把剩余空间分给任何一列（宽屏下右侧留一片空白），
 *  而且会把「说明」列那个 minWidth 当成固定宽度锁死，失去随容器伸缩的能力 ——
 *  这个合计值也就从「下限」变成了「精确宽度」。 */
const SCROLL_X = computed(() =>
  columns.value.reduce(
    (sum, column) => sum + (Number(column.width) || Number(column.minWidth) || 0),
    0,
  ),
)

/** 分页配置写在 setup 里而不是模板内联：内联那版要在模板里给 ref 赋值，
 *  编译出来是什么行为得靠记；写在这里一眼就是 page.value = next。 */
const pagination = computed(() => ({
  page: page.value,
  pageSize: size.value,
  itemCount: total.value,
  showSizePicker: true,
  pageSizes: [20, 30, 50, 100],
  // Naive 的 RenderPrefix 把 itemCount 声明成 number | undefined（分页器还没拿到总数时），
  // 照着它写就行 —— 这里给的 itemCount 恒有值，兜一个 0 只为对齐类型。
  prefix: ({ itemCount }: { itemCount: number | undefined }) => `共 ${itemCount ?? 0} 条`,
  onUpdatePage: (next: number) => {
    page.value = next
    void load()
  },
  onUpdatePageSize: (next: number) => {
    size.value = next
    page.value = 1
    void load()
  },
}))

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="mx-auto max-w-[1400px]">
    <PageHeader title="历史记录" subtitle="全部订单操作留痕 · 按时间 / 类型 / 结果状态 / 关键词筛选">
      <template #actions>
        <NButton size="small" quaternary :loading="loading" @click="load">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <!-- 筛选区 -->
    <section class="panel panel-raised mb-3 p-3.5 sm:p-4">
      <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <label class="flex flex-col gap-1">
          <span class="tech-label text-ink-4">时间范围</span>
          <NDatePicker
            v-model:value="filters.range"
            type="daterange"
            size="small"
            clearable
            :actions="['clear', 'confirm']"
            @update:value="applyFilters"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span class="tech-label text-ink-4">操作类型</span>
          <NSelect
            v-model:value="filters.action"
            :options="actionOptions"
            size="small"
            clearable
            placeholder="全部类型"
            @update:value="applyFilters"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span class="tech-label text-ink-4">结果状态</span>
          <NSelect
            v-model:value="filters.status"
            :options="statusOptions"
            size="small"
            clearable
            placeholder="全部状态"
            @update:value="applyFilters"
          />
        </label>
        <label class="flex flex-col gap-1">
          <span class="tech-label text-ink-4">关键词</span>
          <div class="flex gap-2">
            <NInput
              v-model:value="filters.q"
              size="small"
              clearable
              placeholder="订单号 / 说明 / 操作人"
              @keydown.enter="applyFilters"
            />
            <NButton size="small" type="primary" :loading="loading" @click="applyFilters">
              <template #icon><Search :size="14" /></template>
              查询
            </NButton>
          </div>
        </label>
      </div>
      <div v-if="hasFilters" class="mt-2 flex items-center gap-2 text-xs text-ink-4">
        <NButton size="tiny" quaternary @click="resetFilters">
          <template #icon><X :size="13" /></template>
          清除筛选
        </NButton>
        <span>共 {{ total }} 条记录 · 统计与明细共用同一套筛选条件</span>
      </div>
    </section>

    <!-- 统计 -->
    <section v-if="stats" class="mb-3 grid gap-3 lg:grid-cols-3">
      <div class="panel panel-raised p-3.5 sm:p-4 lg:col-span-2">
        <div class="mb-2 flex items-baseline justify-between gap-2">
          <h2 class="font-heading text-sm font-bold">操作类型分布</h2>
          <span class="tnum text-xs text-ink-4">共 {{ stats.total }} 条</span>
        </div>
        <!-- 十种动作全给（含 0）：少给一种，那种就永远筛不出来，界面上还看不出来少了什么 -->
        <div class="flex flex-wrap gap-1.5">
          <span
            v-for="item in stats.by_action"
            :key="item.action"
            class="flex items-center gap-1.5 px-2 py-1 text-xs"
            :class="item.count === 0 ? 'opacity-45' : ''"
            style="background-color: var(--muted)"
          >
            <span
              class="inline-block size-2"
              :style="{ backgroundColor: LOG_ACTION_COLOR[item.action] ?? 'var(--text-tertiary)' }"
            />
            {{ item.label }}
            <b class="tnum">{{ item.count }}</b>
          </span>
        </div>

        <div class="mt-3">
          <div class="mb-1 flex items-baseline justify-between">
            <h2 class="font-heading text-sm font-bold">按天记录数</h2>
            <span class="text-xs text-ink-4">
              {{ trend.length }} 天有记录 · 最多显示最近 60 天
            </span>
          </div>
          <!-- 计数、柱子和日期共用同一组列，任何宽度下都不会各排各的。
               柱宽封顶，避免只筛出一天时唯一一根柱子撑成整行色块。 -->
          <div v-if="trend.length" class="mt-2 flex gap-2">
            <div
              class="flex h-16 shrink-0 flex-col justify-between text-right text-[10px] leading-none text-ink-3 tnum"
              :class="showTrendCounts ? 'mt-4' : ''"
              aria-hidden="true"
            >
              <span>{{ trendMax }}</span>
              <span>0</span>
            </div>
            <div class="min-w-0 flex-1 overflow-x-auto pb-1">
              <div v-if="showTrendCounts" class="grid h-4 gap-[3px]" :style="trendGridStyle">
                <span
                  v-for="day in trend"
                  :key="day.date"
                  class="text-center text-[10px] leading-none text-ink-3 tnum"
                >{{ day.count }}</span>
              </div>
              <div class="grid h-16 items-end gap-[3px] border-b" :style="trendGridStyle">
                <div
                  v-for="day in trend"
                  :key="day.date"
                  class="flex h-full min-w-0 items-end"
                >
                  <div
                    class="mx-auto w-full max-w-[22px]"
                    role="img"
                    :aria-label="`${day.date}：${day.count} 条`"
                    :style="{
                      height: `max(2px, ${day.percent}%)`,
                      backgroundColor: 'var(--primary)',
                      opacity: 0.75,
                    }"
                    :title="`${day.date}：${day.count} 条`"
                  />
                </div>
              </div>
              <div class="mt-1 grid h-4 gap-[3px] text-[10px] leading-none text-ink-3 tnum" :style="trendGridStyle">
                <span
                  v-for="(day, index) in trend"
                  :key="day.date"
                  class="text-center whitespace-nowrap"
                  :class="showTrendDate(index) ? '' : 'invisible'"
                  :aria-hidden="showTrendDate(index) ? undefined : 'true'"
                >{{ day.date.slice(5) }}</span>
              </div>
            </div>
          </div>
          <p v-else class="text-xs text-ink-4">此范围内无记录</p>
        </div>
      </div>

      <div class="panel panel-raised p-3.5 sm:p-4">
        <h2 class="mb-2 font-heading text-sm font-bold">状态流转</h2>
        <dl v-if="statusFlow.length" class="grid gap-1.5">
          <div
            v-for="item in statusFlow"
            :key="item.status"
            class="flex items-baseline justify-between px-2.5 py-1.5 text-xs"
            style="background-color: var(--muted)"
          >
            <dt><StatusTag :status="item.status" size="sm" /></dt>
            <dd class="tnum m-0 font-semibold">{{ item.count }}</dd>
          </div>
        </dl>
        <p v-else class="text-xs text-ink-4">此范围内无状态变更记录</p>

        <h2 class="mt-3 mb-1.5 font-heading text-sm font-bold">操作人排行</h2>
        <ol v-if="stats.by_actor.length" class="m-0 list-none p-0 text-xs">
          <li
            v-for="(item, index) in stats.by_actor"
            :key="`${item.nickname}-${index}`"
            class="flex items-baseline justify-between border-b py-1 last:border-0"
            style="border-color: var(--border)"
          >
            <span>{{ item.nickname ?? '（无归属）' }}
              <span class="text-ink-4">· {{ item.role_label ?? '—' }}</span>
            </span>
            <b class="tnum">{{ item.count }}</b>
          </li>
        </ol>
        <p v-else class="text-xs text-ink-4">此范围内无记录</p>
      </div>
    </section>

    <!-- 明细 -->
    <section class="panel panel-raised overflow-hidden">
      <NDataTable
        :columns="columns"
        :data="logs"
        :loading="loading"
        :row-key="(row: OrderLogRow) => row.id"
        :scroll-x="SCROLL_X"
        size="small"
        remote
        :pagination="pagination"
      />
    </section>
  </div>
</template>
