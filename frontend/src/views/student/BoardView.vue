<script setup lang="ts">
/** 服务数据：这台打印机上的排队情况、下单榜，以及**我自己的进度**。
 *
 *  界线由后端划（routes/orders.py 的 api_board），页面只画后端给的那几个数：
 *  **响应里没有金额，也没有站点规模**（总单数 / 近 7 天 / 账号数 / 全站单量趋势）——
 *  后端就没查那几列，所以这个页面不是「不画它们」，而是根本拿不到。别为了「卡片好看」在前端补算：
 *  前端能算出来的东西，网络面板里也就看得见；算不出来才是防线。
 *  同样地，别人昵称是服务端打的码（张*三），这里拿到什么画什么，
 *  不在前端再补一层打码：前端能解出来的东西，网络面板里也解得出。
 *
 *  原先这里挂过一张「近 14 天单量」走势图，数据是全站所有人的单量（后端那条 SQL
 *  没有 user_id 条件），属业主的经营数据，已随站点规模一起撤回 —— 所以本页现在
 *  没有图表，也就不需要 ECharts 那一套令牌与配色了，一起删掉，免得留下一段
 *  谁也不调用的死代码。要看自己的趋势得后端另开按 user_id 过滤的口径。
 *
 *  不复用 /api/my-stats：那条只查我自己，而管理端的 /api/admin/stats 又带
 *  账号数、工作量分布和营业额，整条开给学生会一并漏出去。 */
import { computed, nextTick, onMounted, ref, watch, type Ref } from 'vue'
import { Inbox, RefreshCw } from '@lucide/vue'
import { NButton, NSkeleton } from 'naive-ui'
import { ApiError } from '@/api/client'
import { boardApi } from '@/api/endpoints'
import { ORDER_STATUSES, type Board, type OrderStatus, type ServiceBoard } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import StatCell from '@/components/StatCell.vue'
import { notify } from '@/composables/feedback'
import { useRollText, useValueTick, whenRevealed } from '@/composables/motion'
import {
  afterAssembly,
  enter,
  motionMs,
  play,
  revealBlocks,
  stamp,
  staggerDelay,
} from '@/composables/page-motion'
import { STATUS_COLOR_VAR } from '@/utils/format'

const board = ref<ServiceBoard | null>(null)
const loading = ref(true)
/** 读取失败要有页内落点：只弹 toast 的话，骨架撤掉后正文整块空白，
 *  toast 几秒后也不在了 —— 学生看到的是标题下的一片空白，
 *  不知道发生了什么、更不知道能重试（SettingsView 已修过同一课）。 */
const boardError = ref(false)
/** 当前看的是哪张榜。两张榜后端一次响应就都给了（两个查询都很小），
 *  切换只换本地数据 —— 切一下就要转圈的样子更像页面卡住了，不像在切榜单。 */
const tab = ref<Board['key']>('recent')

const mine = computed(() => board.value?.mine)
const queue = computed(() => board.value?.queue)
const current = computed<Board | undefined>(
  () => board.value?.boards.find((item) => item.key === tab.value),
)

/* 下面这三个都用 computed 取出，不在模板里写 board.value.x。
   模板里靠 v-if 把可选类型收窄是可行的，但那要求读代码的人先把 v-if 链对上；
   取值只有一次、又都带默认值，这里顺手做掉比让模板去担这个责任划算。 */
const boardTabs = computed(() => board.value?.boards ?? [])
const topRows = computed(() => current.value?.top ?? [])

/** 排队里摆哪几档、按什么次序摆，**两件事都由后端说了算** ——
 *  后端发的就是一个排好序的数组，这里照着画，前端不另抄一份清单、也不重排。
 *  抄一份的坏处很具体：后端把「已取件」从排队里去掉之后，前端这份清单并不知道，
 *  界面上会稳稳留下一格「已取件 0」—— 不报错，只是那句话是假的。
 *  自己按数字大小重排也不行：那样「哪一档堵住了」就看不出来了，
 *  而排队这一行的意义正是看出哪一档堵住了。 */
const statusRows = computed(() =>
  (queue.value?.statuses ?? []).map((row) => ({
    status: row.status,
    color: STATUS_COLOR_VAR[row.status],
    count: row.count,
  })),
)

/** 条形按本榜第一名归一化。拿绝对单数当宽度的话，小站里前三名会挤成三根
 *  差不多长的短线，看榜的人分不出谁在前面 —— 榜单的形状比绝对长度重要。 */
const topCount = computed(() => current.value?.top[0]?.count ?? 0)

function barWidth(count: number): string {
  if (!topCount.value) return '0%'
  return `${Math.max(8, Math.round((count / topCount.value) * 100))}%`
}

/** 我在榜上的位置。**没下过单的时候不报名次**：后端为了让「比我多的有几个人 + 1」
 *  这个算法少一个分支，没单时返回的也是 rank: 1，照它显示就成了
 *  「你还没下过单，排第 1」—— 一句自己打自己的话。 */
const myLine = computed(() => {
  const me = current.value?.me
  if (!me) return ''
  if (!me.count) return '尚未下单 · 未上榜'
  return `共 ${me.count} 单 · 第 ${me.rank} 名 · 共 ${me.ranked} 人上榜`
})

/** 「我的名次」那格。**没下过单时不报名次**：后端为了让「比我多的有几个人 + 1」
 *  这个算法少一个分支，没单时返回的也是 rank: 1，照它画就成了「你排第 1 名」，
 *  而榜上根本没有你 —— 跟下面 myLine 是同一个坑，所以两处都先判 total。 */
const mineRankText = computed(() => {
  const me = mine.value
  if (!me || !me.total) return '—'
  return `第 ${me.rank} 名`
})

/** 三格的"变化反馈"：值真的变了才亮一下（这一页靠手动刷新，不是轮询）。
 *  「待我取件」那格的数字本来就是强调色，所以不接 —— 不为一格另发明一种信号。 */
const tickActive = useValueTick(() => mine.value?.active)
const tickTotal = useValueTick(() => mine.value?.total)
const tickRank = useValueTick(() => mineRankText.value)

/* ---------- 读数与入位（走纸）----------
 * 四格读数的滚动与「变了亮一下」由 StatCell 自己负责。这一页另外三处，都走 composables/page-motion：
 *  ① 排队各档的数：与四格同一套滚动（useRollText）。每档各拿一个实例 —— 这个组合函数只能在
 *     组件的 setup 里建，不能等数据到了再按行去建；档位是一个封闭集合（ORDER_STATUSES），
 *     所以按它逐个建好，后端给哪几档就显示哪几档。
 *  ② 榜单整批入位：行逐条落下，随后每一行的尺条从零充到它的单数 —— 先看见名次，再看见「差多少」。
 *  ③ 名次换了人：刷新之后某个名次上的昵称变了，那一行亮一下、名次数落章。榜是按名次排的，
 *     换人不会让行上下移动，不给这一下就看不出「刚才谁超过去了」。 */
const boardEl = ref<HTMLElement | null>(null)

const queueCounts = new Map<OrderStatus, Ref<string>>(
  ORDER_STATUSES.map((status) => {
    const rolled = useRollText(
      () => queue.value?.statuses.find((row) => row.status === status)?.count ?? 0,
      { wait: whenRevealed },
    )
    return [status, rolled]
  }),
)

/** 榜单的一行从下方抬起（与装配里表格的行同一个动作）。 */
const ROW_IN: Keyframe[] = [
  { opacity: 0, transform: 'translate3d(0, 6px, 0)' },
  { opacity: 1, transform: 'none' },
]

/** 榜单整批入位。scope 是装着这些行的那一块（首次是整页，切榜时是那一块换上来的内容）。 */
function stageRanking(scope: ParentNode): void {
  const rows = Array.from(scope.querySelectorAll<HTMLElement>('li[data-rank]'))
  if (!rows.length) return
  // 这一块如果还排在装配序列里，先等它落了大半（理由见 page-motion 的 afterAssembly）。
  const base = afterAssembly(rows[0])
  const slow = motionMs('--motion-dur-slow', 240)
  rows.forEach((row, index) => {
    const delay = base + staggerDelay(index)
    enter(row, ROW_IN, { dur: '--motion-dur-slow', durFallback: 240, delay })
    // 尺条在行落定之后才充：目标宽度就是模板上写好的那个（fill.style.width），这里不另算。
    const fill = row.querySelector<HTMLElement>('.ruler__fill')
    if (fill) {
      play(fill, [{ width: '0%' }, { width: fill.style.width }], {
        dur: '--motion-dur-rack',
        durFallback: 440,
        ease: '--motion-ease-feed',
        delay: delay + slow * 0.6,
      })
    }
  })
}

/** 换场还盖着的时候先不排：面板让开那一刻装配序列才挑块，等露面再问「装着它们的那块面板
 *  排在第几」（afterAssembly）才问得准。没有换场时 whenRevealed 立即兑现，仍在渲染之前。 */
function revealRanking(scope: ParentNode): void {
  void whenRevealed().then(() => {
    void nextTick(() => stageRanking(scope))
  })
}

/** 数据第一次到：整页换上来的时候没有过渡可接，等下一拍直接从根节点上找那些行。 */
watch(
  () => board.value !== null,
  (has) => {
    if (!has || !boardEl.value) return
    void whenRevealed().then(() => {
      void nextTick(() => {
        // 四格读数：排在装配序列里时由装配负责，晚于装配到的时候在这里依次入位。
        revealBlocks(boardEl.value, '[data-cell]')
        stageRanking(boardEl.value as HTMLElement)
      })
    })
  },
)

/** 切榜：换上来的那一块内容带着一整批新行。 */
function onRankingEnter(el: Element): void {
  revealRanking(el)
}

/** 某个名次换了人：那一行亮一下，名次数自己落章。 */
function flashRank(rank: number): void {
  const row = boardEl.value?.querySelector<HTMLElement>(`li[data-rank="${rank}"]`)
  if (!row) return
  play(
    row,
    [
      { backgroundColor: 'var(--accent-tint-solid)', offset: 0 },
      { backgroundColor: 'var(--accent-tint-solid)', offset: 0.55 },
    ],
    { dur: '--motion-dur-line', durFallback: 520 },
  )
  stamp(row.querySelector('[data-rank-no]'))
}

/** 这个页面刻意不自动刷新（订单列表那种轮询不适合它）：
 *  排队情况和榜单一天也变不了几次，而它每次访问都要算两遍榜单，
 *  后台开着标签页一直轮询只是在白烧数据库。 */
async function load(): Promise<void> {
  loading.value = true
  boardError.value = false
  // 记下此刻榜上每个名次是谁：刷新回来之后拿它认出「哪个名次换了人」（见 flashRank）。
  const rankBefore = new Map(current.value?.top.map((entry) => [entry.rank, entry.nickname]))
  try {
    board.value = await boardApi.load()
    const takenOver = (current.value?.top ?? []).filter((entry) => {
      const previous = rankBefore.get(entry.rank)
      return previous !== undefined && previous !== entry.nickname
    })
    if (takenOver.length) {
      void nextTick(() => takenOver.forEach((entry) => flashRank(entry.rank)))
    }
  } catch (error) {
    notify.error(error instanceof ApiError ? error.message : '服务数据读取失败')
    boardError.value = true
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <!-- 不套自己的居中容器：栏宽由外壳给（.shell-column），页头、读数格与两块看板
       的左右缘才和公告条、顶栏落在同一条线上。 -->
  <div ref="boardEl">
    <PageHeader heading="md" title="服务数据" subtitle="排队情况 · 下单榜 · 我的进度">
      <template #actions>
        <NButton size="small" quaternary :loading="loading" @click="load()">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <div v-if="loading && !board" class="flex flex-col gap-3">
      <NSkeleton v-for="index in 3" :key="index" height="96px" :sharp="false" />
    </div>

    <!-- 读取失败：一块带重试的页内面板，与下面空态共用同一形状 ——
         空着等轮询自愈和「页面坏了」看起来不一样，这里明说是前者。 -->
    <div v-else-if="boardError && !board" class="grid place-items-center py-6">
      <div class="bracket-lg w-full max-w-sm px-5 py-6 text-center" style="--bracket-arm: 20px">
        <span class="readout">ERR / BOARD</span>
        <p class="mt-3 text-sm font-semibold">服务数据没读到</p>
        <p class="mt-1 text-xs text-ink-3">多半是网络没跟上</p>
        <NButton class="mt-3.5" size="small" @click="load()">
          <template #icon><RefreshCw :size="14" /></template>
          重试
        </NButton>
      </div>
    </div>

    <template v-else-if="board">
      <!-- 四格读数：统一走 StatCell（刻度轨小读数格）。「待我取件」hot+accent。
           入位：排在装配序列里时由装配负责，晚于装配到的时候由 revealBlocks 依次入位
           （不挂 .motion-stagger，理由见 page-motion 的 revealBlocks）。 -->
      <div class="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatCell label="待我取件" :value="mine?.ready ?? 0" accent hot data-cell />
        <StatCell label="进行中" :value="mine?.active ?? 0" :ticking="tickActive" data-cell />
        <StatCell label="我的单数" :value="mine?.total ?? 0" :ticking="tickTotal" data-cell />
        <StatCell label="我的名次" :value="mineRankText" :ticking="tickRank" data-cell />
      </div>

      <section class="panel panel-raised mb-3 p-3.5 sm:p-4">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 class="font-heading text-base font-bold">排队情况</h2>
          <!-- 这里原先还有一句「N 单还没人接」，那个数是**全站**未接单数、属站点规模，
               已随 /api/board 一起撤回（后端不再发 unclaimed，类型里也没有了）。
               不改成「前端数各档之和」替补：那仍然是在汇报站点总量。 -->
        </div>
        <ul class="mt-3 grid list-none grid-cols-2 gap-2 p-0 sm:grid-cols-4">
          <li
            v-for="row in statusRows"
            :key="row.status"
            class="px-2.5 py-2"
            style="background-color: var(--muted)"
          >
            <div class="tech-label tech-label--cn text-xs" :style="{ color: row.color }">{{ row.status }}</div>
            <!-- 读数滚动（见 queueCounts）：拆不出「量」的值原样显示。 -->
            <div class="tnum font-heading text-lg leading-tight font-bold">
              {{ queueCounts.get(row.status)?.value ?? row.count }}
            </div>
          </li>
        </ul>
      </section>

      <section class="panel panel-raised mb-3 p-3.5 sm:p-4">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-heading text-base font-bold">下单排行 · 前 10</h2>
          <!-- 分段切换用原生 button：这里只是换个本地 ref，套一层 NRadioGroup
               反而要处理它的 string | number 值类型，得不偿失。
               按下去压一下、松开咬合着弹回（与 Naive 按钮同一套手势，曲线取 clamp）；
               减少动效下不压。 -->
          <div class="flex items-center gap-0.5 p-0.5" style="background-color: var(--muted)">
            <button
              v-for="item in boardTabs"
              :key="item.key"
              type="button"
              class="px-2.5 py-1 text-xs font-semibold transition-transform duration-[var(--motion-dur-lock)] ease-[var(--motion-ease-clamp)] active:scale-[0.96] motion-reduce:active:scale-100"
              :style="
                tab === item.key
                  ? { backgroundColor: 'var(--card)', color: 'var(--foreground)' }
                  : { color: 'var(--text-tertiary)' }
              "
              @click="tab = item.key"
            >
              {{ item.label }}
            </button>
          </div>
        </div>

        <Transition
          mode="out-in"
          enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          enter-from-class="opacity-0 translate-y-1"
          leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          leave-to-class="opacity-0"
          @enter="onRankingEnter"
        >
          <div :key="tab">
        <ul v-if="topRows.length" class="mt-3 flex list-none flex-col gap-1 p-0">
          <li
            v-for="entry in topRows"
            :key="entry.rank"
            class="flex items-center gap-2.5 px-2.5 py-2"
            :data-rank="entry.rank"
            :style="
              entry.is_me
                ? { backgroundColor: 'var(--accent-tint-solid)', outline: '2px solid var(--poster-ink)' }
                : undefined
            "
          >
            <!-- 前三名用纯黑墨色，其余名次用三级墨，贴合海报高对比层级。 -->
            <span
              class="tnum font-heading w-5 shrink-0 text-center text-sm font-bold"
              data-rank-no
              :style="{ color: entry.rank <= 3 ? 'var(--poster-ink)' : 'var(--text-tertiary)' }"
            >
              {{ entry.rank }}
            </span>
            <div class="min-w-0 flex-1">
              <div class="truncate text-sm font-semibold">
                {{ entry.nickname }}
                <span
                  v-if="entry.is_me"
                  class="tech-label ml-1.5 inline-block px-1.5 py-0.5 tech-label--cn text-2xs font-bold"
                  style="background-color: var(--primary); color: var(--poster-ink)"
                >你</span>
              </div>
              <!-- 尺条：填充与轨道各画一层同相位的刻度，所以看到的是"同一把尺子
                   被填满了多少"。纯色彩条只会让人读成"某个比例"，带刻度才读得出"多少单"。 -->
              <div class="ruler mt-1 w-full">
                <div
                  class="ruler__fill"
                  :style="{
                    width: barWidth(entry.count),
                    transition: 'width var(--motion-dur-base) var(--motion-ease-out)',
                  }"
                />
              </div>
            </div>
            <span class="tnum font-heading shrink-0 text-sm font-bold">{{ entry.count }} 单</span>
          </li>
        </ul>

        <!-- 空态与「我的订单」同一件东西：一块被括角框住的空格 + 一行编号读数。
             空榜不是"出错了"，是"还没有数据" —— 形状该说明的是后一件事。 -->
        <div v-else class="grid place-items-center py-6">
          <div class="bracket-lg w-full max-w-sm px-5 py-6 text-center" style="--bracket-arm: 20px">
            <span class="readout">00 / NO RECORD</span>
            <div class="mt-3 flex justify-center text-ink-3">
              <Inbox :size="28" />
            </div>
            <p class="mt-3 text-sm font-semibold">榜单为空</p>
            <p class="mt-1 text-xs text-ink-3">下单后即可上榜</p>
            <span class="ticks mx-auto mt-3.5 block w-28" aria-hidden="true" />
          </div>
        </div>
          </div>
        </Transition>

        <p
          v-if="myLine"
          class="mt-3 px-2.5 py-2 text-xs text-ink-2"
          style="background-color: var(--muted)"
        >
          {{ myLine }}
        </p>
      </section>
    </template>
  </div>
</template>
