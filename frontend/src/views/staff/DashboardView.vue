<script setup lang="ts">
/** 数据看板：聚合统计 + 四张图。
 *  图表配色全部从令牌推导（canvas 用不了 CSS 变量，所以取的是 hex）：
 *  改 tokens.css 的配色，图表跟着走，不需要在两处各改一遍。 */
import { computed, onMounted, ref } from 'vue'
import {
  CheckCircle2,
  CircleDollarSign,
  Clock,
  Package,
  RefreshCw,
  TrendingUp,
  Users,
  Wallet,
} from '@lucide/vue'
import { NButton, NSkeleton, useMessage } from 'naive-ui'
import type { EChartsOption } from 'echarts'
import { ApiError } from '@/api/client'
import { adminApi } from '@/api/endpoints'
import type { DashboardStats, OrderStatus } from '@/api/types'
import ChartBox from '@/components/charts/ChartBox.vue'
import PageHeader from '@/components/PageHeader.vue'
import StatCard from '@/components/StatCard.vue'
import { rankOption, splitBarOption, statusOption, trendOption } from '@/charts/options'
import type { ChartPalette } from '@/charts/setup'
import { priceLabel } from '@/utils/format'
import { prefersReducedMotion } from '@/composables/motion'
import { motionTokenMs } from '@/composables/motion-token'
import { RollReadout, staggerClass, useRevealed } from './motion-kit'
import { useThemeStore } from '@/stores/theme'

const message = useMessage()
const theme = useThemeStore()

const stats = ref<DashboardStats | null>(null)
const loading = ref(true)

const palette = computed<ChartPalette>(() => {
  const t = theme.tokens
  return {
    text: t.textPrimary,
    textMuted: t.textTertiary,
    border: t.border,
    /* 图表序列色属于「线」：它画在图表自己的底上（白/近白），
       琥珀 #f5a800 铺上去只有约 1.8:1 会整条消失。走 --accent-text。
       注意 options.ts 会在这串色值后面拼十六进制 alpha（如 `${p.primary}59`），
       所以它必须是 6 位 hex —— --accent-text 本来就是字面 hex，成立。 */
    primary: t.textPrimary,
    secondary: t.accentText,
    ok: t.ok,
    err: t.err,
    warn: t.warn,
    info: t.info,
    // 提示框要实心：半透明的 --card 会让下层内容透上来
    surface: t.surfaceOverlay,
  }
})

const statusColors = computed<Record<string, string>>(() => ({
  // 「待计费」不在 config.ORDER_STATUSES_MANUAL 里（只能由计费动作产生），
  // 但它确实会出现在 by_status 里，少的这一个会让饼图多出一块默认色。
  待计费: theme.tokens.statusUnpriced,
  待打印: theme.tokens.statusPending,
  打印中: theme.tokens.statusPrinting,
  可取件: theme.tokens.statusReady,
  已取件: theme.tokens.statusDone,
  // 「未取件」（可取件超期自动转入，v25）：少映射的后果不是报错，
  // 是这一块掉进下面的 palette.primary 兜底色 —— 语义体系外的颜色，
  // 和当年「待计费」漏配是同一个坑。
  未取件: theme.tokens.statusUnclaimed,
}))

const orderStats = computed(() => stats.value?.orders)
const userStats = computed(() => stats.value?.users)

const trend = computed(() => trendOption(stats.value?.daily ?? [], palette.value))

const byStatus = computed(() =>
  statusOption(
    orderStats.value?.by_status ?? {},
    palette.value,
    (status) => statusColors.value[status as OrderStatus] ?? palette.value.primary,
  ),
)

const splitBar = computed(() =>
  splitBarOption(
    [
      { label: '打印颜色', data: colorRows.value },
      { label: '单双面', data: duplexRows.value },
    ],
    palette.value,
  ),
)

const colorRows = computed(() => [
  { name: '黑白', value: orderStats.value?.by_color?.black ?? 0 },
  { name: '彩色', value: orderStats.value?.by_color?.color ?? 0 },
])

const duplexRows = computed(() => [
  { name: '单面', value: orderStats.value?.by_duplex?.single ?? 0 },
  { name: '双面', value: orderStats.value?.by_duplex?.double ?? 0 },
])

const rank = computed(() => rankOption(stats.value?.top_claimers ?? [], palette.value))

/* ── 图表等露面再画 ──────────────────────────────────────────────────────
 * ECharts 的入场（柱子长出来、折线描出来、扇区扫出来）发生在它拿到配置的那一刻。
 * 看板的数据多半在换场盖着的时候就到了，那时画完，面板让开时露出来的已经是四张静止的图。
 * 所以配置等页面露面、所在面板落座之后再交给它（useRevealed），让人看见它「长出来」。
 * 减少动效下 ECharts 整段不播（见 charts/setup.ts），配置直接给，不必等。 */
const { revealed, wait } = useRevealed()
const chartsReady = computed(() => revealed.value || prefersReducedMotion.value)

/** 图表挂上来但还没到画的时候：占住高度，不让面板在露面之后忽然变高。 */
const CHART_HOLD: EChartsOption = {}

/** 入场的节拍。图表只认 JS 数字，时长从令牌里读出来再交进去（认单位，见 motion-token.ts）。
 *  seat 是它在读的顺序里排第几，四张图各错开半拍。 */
function withEntrance(option: EChartsOption, seat: number): EChartsOption {
  const series = option.series
  return {
    ...option,
    // baseOption 把入场压在 220ms，是因为它「与页面过场抢同一个窗口」；这里图表已经
    // 等到露面之后才画，不再抢那个窗口，改按整段落座的时长来。
    animationDuration: motionTokenMs('--motion-dur-rack', 440),
    animationDelay: seat * 2 * motionTokenMs('--motion-step', 34),
    series: Array.isArray(series)
      ? series.map((item) =>
          (item as { type?: string }).type === 'pie'
            ? {
                ...item,
                // 订单状态分布读作一枚表盘：扇区从零点扫到位（而不是从圆心胀开），
                // 扫一圈用「画线」那一档时长。
                animationType: 'expansion' as const,
                animationEasing: 'cubicInOut',
                animationDuration: motionTokenMs('--motion-dur-line', 520),
              }
            : item,
        )
      : series,
  }
}

const trendChart = computed(() => withEntrance(trend.value, 0))
const statusChart = computed(() => withEntrance(byStatus.value, 1))
const splitBarChart = computed(() => withEntrance(splitBar.value, 2))
const rankChart = computed(() => withEntrance(rank.value, 3))

const hasStatusData = computed(() => Object.keys(orderStats.value?.by_status ?? {}).length > 0)
const hasTrendData = computed(() => (stats.value?.daily ?? []).some((item) => item.count > 0))
const hasRankData = computed(() => (stats.value?.top_claimers ?? []).length > 0)

const claimRate = computed(() => {
  const orders = orderStats.value
  if (!orders || !orders.total) return '—'
  return `${Math.round((orders.claimed / orders.total) * 100)}%`
})

/** 累计金额。后端已经 COALESCE + round 过，这里只负责补上 ¥ 和两位小数 ——
 *  直接插值会得到「12.5」这种少了小数位的写法。 */
const revenueLabel = computed(() => priceLabel(orderStats.value?.revenue ?? 0))

async function load(): Promise<void> {
  loading.value = true
  try {
    stats.value = await adminApi.stats()
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '统计数据读取失败')
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <PageHeader title="数据看板" subtitle="订单 / 账号实时汇总 · 近 14 天趋势">
      <template #actions>
        <NButton size="small" quaternary :loading="loading" @click="load">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <div v-if="loading && !stats" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <NSkeleton v-for="index in 10" :key="index" height="104px" :sharp="false" />
    </div>

    <template v-else>
      <!-- 十张卡片一起出现会像「整块糊上来」，这里给 40ms 的错峰（.motion-stagger）。
           错峰挂在一层包裹上、不挂在卡片自己身上：卡片是 .panel-raised，本来就在装配序列里
           （面板让开后按块逐个落位）。两套入位挂在同一个元素上会打架 —— 装配窗口到点摘类的
           那一刻，元素上的 animation-name 从装配那一支换回错峰那一支，浏览器会新建一段动画，
           卡片落座之后整排再闪一次。分开之后：包裹管「挂上来就错峰」（数据晚于装配到的
           那一批），卡片管装配里的落位。
           数值刷新（点「刷新」）时元素是原地打补丁的，不会重放动画。 -->
      <!-- 强调格（琥珀）只给「等这台控制台前的人去处理」的数：待接单、待计费。
           琥珀是「要动手」的信号，同屏超过两格它就只是配色；已接单、新增账号这些是结果、不是待办，
           留中性 —— 真有单积压时，待办的那两格要一眼从一排格里跳出来。 -->
      <div class="motion-stagger mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div>
          <StatCard label="订单总数" :value="orderStats?.total ?? 0" :icon="Package" class="h-full" />
        </div>
        <div>
          <StatCard label="已接单" :value="orderStats?.claimed ?? 0" :icon="CheckCircle2" class="h-full" />
        </div>
        <!-- 待计费的单也算「待接单」：它确实还没人认领 —— 而且这时候正该有人去接，
             接单之后才能下载看过文件、算出金额。不写清楚的话，
             「待接单」和「待计费」两个数字一起变大时会看起来像统计错了。 -->
        <div>
          <StatCard
            label="待接单"
            :value="orderStats?.unclaimed ?? 0"
            :icon="Clock"
            accent
            hint="含待计费的单"
            class="h-full"
          />
        </div>
        <div>
          <StatCard
            label="接单率"
            :value="claimRate"
            :icon="TrendingUp"
            hint="已接单 / 订单总数"
            class="h-full"
          />
        </div>
        <div>
          <StatCard
            label="待计费"
            :value="orderStats?.unpriced ?? 0"
            :icon="CircleDollarSign"
            accent
            hint="接单后填金额"
            class="h-full"
          />
        </div>
        <div>
          <StatCard
            label="累计计费"
            :value="revenueLabel"
            :icon="Wallet"
            hint="已定价订单合计"
            class="h-full"
          />
        </div>
        <div>
          <StatCard label="账号总数" :value="userStats?.total ?? 0" :icon="Users" class="h-full" />
        </div>
        <div>
          <StatCard label="启用中" :value="userStats?.active ?? 0" class="h-full" />
        </div>
        <div>
          <StatCard label="已禁用" :value="userStats?.disabled ?? 0" class="h-full" />
        </div>
        <div>
          <StatCard label="近 7 天新增" :value="userStats?.new_7d ?? 0" class="h-full" />
        </div>
      </div>

      <!-- fr 轨道的默认下限是内容最小宽度。ECharts 会把上一次量到的像素宽度写进内部画布，
           窗口拉宽后这个旧宽度又反过来撑住轨道；把下限归零，列宽才始终由当前可用空间决定。 -->
      <div class="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section class="panel p-4">
          <h3 class="mb-1 font-heading text-base font-bold">近 14 天订单量</h3>
          <p class="tech-label mb-3 text-ink-3 text-2xs">Orders / day</p>
          <!-- 配置等露面之后再交（见脚本「图表等露面再画」）；露面前先挂一张空图占住高度。 -->
          <ChartBox :option="chartsReady ? trendChart : CHART_HOLD" :height="248" :empty="!hasTrendData" />
        </section>

        <section class="panel p-4">
          <h3 class="mb-1 font-heading text-base font-bold">订单状态分布</h3>
          <p class="tech-label mb-3 text-ink-3 text-2xs">By status</p>
          <ChartBox :option="chartsReady ? statusChart : CHART_HOLD" :height="248" :empty="!hasStatusData" />
        </section>

        <section class="panel p-4">
          <h3 class="mb-1 font-heading text-base font-bold">打印规格分布</h3>
          <p class="tech-label mb-3 text-ink-3 text-2xs">Color / duplex</p>
          <ChartBox :option="chartsReady ? splitBarChart : CHART_HOLD" :height="248" />
        </section>

        <section class="panel p-4">
          <h3 class="mb-1 font-heading text-base font-bold">接单排行</h3>
          <p class="tech-label mb-3 text-ink-3 text-2xs">Top 5 claimers</p>
          <ChartBox
            :option="chartsReady ? rankChart : CHART_HOLD"
            :height="248"
            :empty="!hasRankData"
            empty-text="暂无接单记录"
          />
        </section>
      </div>

      <section class="panel mt-4 p-4">
        <h3 class="mb-3 font-heading text-base font-bold">账号角色分布</h3>
        <!-- 角色读数逐项入场、数字滚动：与上面的图表同一拍（面板落座之后）。 -->
        <div
          class="flex flex-wrap gap-6"
          :class="staggerClass(revealed)"
        >
          <div v-for="(count, role) in userStats?.by_role ?? {}" :key="role">
            <div class="tech-label mb-1 text-ink-3 tech-label--cn text-xs">{{ role }}</div>
            <div class="tnum font-heading text-2xl font-bold">
              <RollReadout :value="count" :wait="wait" />
            </div>
          </div>
          <p v-if="!Object.keys(userStats?.by_role ?? {}).length" class="text-sm text-ink-3">
            暂无账号数据
          </p>
        </div>
      </section>
    </template>
  </div>
</template>
