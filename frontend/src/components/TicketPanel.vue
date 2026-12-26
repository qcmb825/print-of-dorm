<script setup lang="ts">
/** 工单面板：左侧列表 + 右侧详情（窄屏收进抽屉）。两个角色共用，靠 staff 开关区分行为。 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import { Inbox, MessageSquarePlus, Plus } from '@lucide/vue'
import {
  NBadge,
  NButton,
  NDrawer,
  NDrawerContent,
  NFormItem,
  NInput,
  NModal,
  NSelect,
  NSkeleton,
  useMessage,
} from 'naive-ui'
import { ApiError } from '@/api/client'
import { ticketApi } from '@/api/endpoints'
import type { Ticket, TicketStatus } from '@/api/types'
import PageHeader from '@/components/PageHeader.vue'
import EmptyState from '@/components/EmptyState.vue'
import TicketDetail from '@/components/TicketDetail.vue'
import { afterAssembly, enter, leave, motionMs, scanRow, staggerDelay } from '@/composables/page-motion'
import { whenRevealed } from '@/composables/motion'
import { TICKET_STATUS_LABEL, shortTime } from '@/utils/format'

const props = defineProps<{ staff: boolean; currentUserId: number }>()
const message = useMessage()

const tickets = ref<Ticket[]>([])
const unreadTotal = ref(0)
const loading = ref(true)
const statusFilter = ref<'all' | TicketStatus>('all')
const selectedId = ref<number | null>(null)
const drawerOpen = ref(false)

const createOpen = ref(false)
const creating = ref(false)
const form = reactive({ subject: '', body: '' })

const statusOptions = [
  { label: '全部', value: 'all' },
  { label: '进行中', value: 'open' },
  { label: '已关闭', value: 'closed' },
]

const selected = computed(() => tickets.value.find((item) => item.id === selectedId.value) ?? null)

/** 请求序号闸门。30 秒轮询（silent）与「切筛选」会并发：先发的那一轮若后到，
 *  会把列表盖回旧条件的结果（筛了「已关闭」却看到进行中）；而 loading 由**任意**
 *  一次响应收尾，还会让列表在新数据到达前先亮一下再暗下去。
 *  只接受最后一次发起的那份响应，其余整轮丢掉（口径同 OrdersView.load）。 */
let requestSeq = 0

/** 读取失败要有页内落点：列表是空的时分不清「没有工单」和「没读到」——
 *  把后者渲染成「尚未提交工单」是编造事实，学生会以为工单丢了再提一份。
 *  轮询（silent）哪一轮成功就熄掉，失败会自己恢复。 */
const ticketsError = ref(false)

/** 页面根节点：工单行按标记从这里找（WAAPI 要拿的是真实元素）。 */
const rootEl = ref<HTMLElement | null>(null)

/** 工单行从左侧进纸入位。 */
const ROW_IN: Keyframe[] = [
  { opacity: 0, transform: 'translate3d(-12px, 0, 0)' },
  { opacity: 1, transform: 'none' },
]

function rowOf(ticketId: number): HTMLElement | null {
  return rootEl.value?.querySelector<HTMLElement>(`li[data-ticket="${ticketId}"]`) ?? null
}

/** 一批工单行入位：一批里不止一行才依次落位，单行进来立即入位。
 *  行不是装配序列认的「整块」，它们跟着外层那块面板一起被面板的入位遮着 ——
 *  面板还没显形时先等它落了大半（afterAssembly），否则行的入位全演在看不见的地方。 */
function stageRows(rows: HTMLElement[], done: (row: HTMLElement) => void = () => {}): void {
  const inBatch = rows.length > 1
  rows.forEach((row, index) => {
    const delay = afterAssembly(row) + (inBatch ? staggerDelay(index) : 0)
    enter(
      row,
      ROW_IN,
      { dur: '--motion-dur-slow', durFallback: 240, delay },
      () => done(row),
    )
  })
}

/** 外层换区的入场：进来的是列表时，它肚子里的行就是一整批
 *  （过渡组不给跟着它一起挂上来的那批行播入场，与「我的订单」同一个处理）。 */
function onListEnter(el: Element): void {
  const list = el as HTMLElement
  if (!list.matches('ul')) return
  revealRows(Array.from(list.children, (row) => row as HTMLElement))
}

/** 换场还盖着的时候先不入位：等露面（whenRevealed）再动，看到的才是入位。
 *  这两块的行不是装配序列认的整块（外层面板才是），所以不必再看 asm-block。
 *  没有换场时 whenRevealed 立即兑现，仍在渲染之前，不会先闪一下整行。 */
function revealRows(rows: HTMLElement[], done: (row: HTMLElement) => void = () => {}): void {
  void whenRevealed().then(() => {
    void nextTick(() => stageRows(rows, done))
  })
}

let entering: { el: HTMLElement; done: () => void }[] = []
let enterQueued = false

/** 列表已有内容时新进来的行（新提交的工单、切筛选后补进来的）。同一拍里进来的算一批。 */
function onRowEnter(el: Element, done: () => void): void {
  entering.push({ el: el as HTMLElement, done })
  if (enterQueued) return
  enterQueued = true
  queueMicrotask(() => {
    enterQueued = false
    const batch = entering
    entering = []
    revealRows(
      batch.map((item) => item.el),
      (row) => batch.find((item) => item.el === row)?.done(),
    )
  })
}

/** 收走：淡出，同时高度收拢，下面的行跟着连续上移。 */
function onRowLeave(el: Element, done: () => void): void {
  const row = el as HTMLElement
  row.style.overflow = 'hidden'
  const height = getComputedStyle(row).height
  leave(
    row,
    [
      { opacity: 1, transform: 'none', height },
      { opacity: 0, transform: 'translate3d(-8px, 0, 0)', height: '0px' },
    ],
    { dur: '--motion-dur-slow', durFallback: 240, ease: '--motion-ease-in-out' },
    done,
  )
}

/** 这一行的未读变多了（管理员回复了）：整行扫一遍，把视线带过去。
 *  状态与徽标自己会亮，这一下只是指路。 */
function rescan(ticketId: number): void {
  const row = rowOf(ticketId)
  if (!row) return
  scanRow(row, motionMs('--motion-dur-slow', 240))
}

async function load(silent = false): Promise<void> {
  const mySeq = ++requestSeq
  if (!silent) loading.value = true
  // 记下此刻每一单的未读数：响应回来之后拿它认出「哪几单刚来了新回复」。
  const unreadBefore = new Map(tickets.value.map((item) => [item.id, item.unread ?? 0]))
  try {
    const data = await ticketApi.list(statusFilter.value === 'all' ? undefined : statusFilter.value)
    if (mySeq !== requestSeq) return
    tickets.value = data.tickets
    unreadTotal.value = data.unread_total
    ticketsError.value = false
    // 选中的工单被筛掉时清掉选中态，避免详情和列表不一致
    if (selectedId.value && !tickets.value.some((item) => item.id === selectedId.value)) {
      selectedId.value = null
    }
    // 桌面端宽屏默认选中第一条工单，避免右侧 65% 主区域大片空白（窄屏保持抽屉关闭）
    if (
      selectedId.value === null &&
      tickets.value.length > 0 &&
      typeof window !== 'undefined' &&
      window.matchMedia('(min-width: 1024px)').matches
    ) {
      selectedId.value = tickets.value[0].id
    }
    const answered = data.tickets.filter((item) => (item.unread ?? 0) > (unreadBefore.get(item.id) ?? 0))
    if (answered.length) void nextTick(() => answered.forEach((item) => rescan(item.id)))
  } catch (error) {
    if (!silent && mySeq === requestSeq)
      message.error(error instanceof ApiError ? error.message : '工单读取失败')
    ticketsError.value = true
  } finally {
    if (mySeq === requestSeq) loading.value = false
  }
}

function open(ticket: Ticket): void {
  selectedId.value = ticket.id
  // 窄屏用抽屉看详情，宽屏直接右栏渲染
  if (window.matchMedia('(max-width: 1023px)').matches) drawerOpen.value = true
}

async function createTicket(): Promise<void> {
  if (!form.subject.trim() || !form.body.trim()) {
    message.warning('标题与描述为必填')
    return
  }
  creating.value = true
  try {
    const data = await ticketApi.create(form.subject.trim(), form.body.trim())
    message.success('工单已提交 · 待回复')
    createOpen.value = false
    form.subject = ''
    form.body = ''
    await load()
    selectedId.value = data.id
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '提交未完成 · 稍后重试')
  } finally {
    creating.value = false
  }
}

const visibility = useDocumentVisibility()
const { pause, resume } = useIntervalFn(() => void load(true), 30_000, { immediate: false })

watch(visibility, (state) => (state === 'visible' ? (resume(), void load(true)) : pause()))
watch(statusFilter, () => void load())

onMounted(async () => {
  await load()
  // 挂载时页面可能藏在后台标签页（中键/Ctrl+点开、会话恢复）：
  // 可见性没确认就 resume，30 秒轮询会在后台一直空转 ——
  // 与下面那条 watch 的约定（不可见即 pause）保持同一口径。
  if (visibility.value === 'visible') resume()
})
</script>

<template>
  <!-- 不套自己的居中容器：栏宽由外壳给（.shell-column），学生端与工单页、
       管理端的工单页与订单台的页头左缘因此落在同一条线上。 -->
  <div ref="rootEl">
    <!-- 走公共的 PageHeader：这一页原先手写了一个标题（理由是"h1 里要嵌未读角标"），
         代价是它少了铭牌行、字段行（PATH/CODE/SYNC）与扇区读数 —— 全站 13 个页面里
         只有这一页没有"文件头"。现在给 PageHeader 补了 title-append 槽，
         编号仍取自 route.meta.code（学生端 04 / 管理端 07 各自不同），角标进槽。 -->
    <PageHeader
      heading="md"
      :title="staff ? '工单处理' : '问题反馈'"
      :subtitle="
        staff
          ? '学生提交的问题与需求 · 回复后对方收到未读提示'
          : '打印相关问题 · 在此留言给管理员'
      "
    >
      <template #title-append>
        <!-- 挂 page-head__actions：换场装配时角标随操作区那一拍淡入，而不是先于标题待在行尾。 -->
        <NBadge v-if="unreadTotal" :value="unreadTotal" type="warning" class="page-head__actions" />
      </template>
      <template #actions>
        <NSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          size="small"
          class="!w-[112px]"
          :consistent-menu-width="false"
        />
        <!-- 学生端这一屏的主按钮留给详情里的「发送」（回复是看工单时唯一的推进动作，
             而且那一颗管理端也在用，是管理端工单页唯一的主按钮）。所以这一颗入口
             用默认按钮：白面 + 墨框照样看得出可以按，同屏不再有第二块琥珀面。
             新建弹窗里的「提交工单」在遮罩之上，是另一层，照旧是主按钮。 -->
        <NButton v-if="!staff" size="small" class="!font-bold" @click="createOpen = true">
          <template #icon><Plus :size="15" /></template>
          新建工单
        </NButton>
      </template>
    </PageHeader>

    <div class="grid gap-4 lg:grid-cols-[minmax(260px,340px)_1fr]">
      <!-- 列表 -->
      <div class="panel overflow-hidden">
        <!-- 换区进来的是列表时，它肚子里的行在这一拍整批入位（onListEnter）。 -->
        <Transition
          mode="out-in"
          enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          enter-from-class="opacity-0 translate-y-1"
          leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          leave-to-class="opacity-0"
          @enter="onListEnter"
        >
          <div v-if="loading && !tickets.length" key="loading" class="flex flex-col gap-2 p-3">
            <NSkeleton v-for="index in 4" :key="index" height="58px" :sharp="false" />
          </div>
          <div
            v-else-if="ticketsError && !tickets.length"
            key="error"
            class="grid place-items-center gap-3 py-12"
          >
            <!-- 假空态比空白更糟：明明可能有工单，页面却说「尚未提交工单」。
                 明说没读到，并给重试（30 秒轮询也会自己补上）。 -->
            <EmptyState
              code="ERR / NO LOAD"
              title="工单没读到"
              hint="多半是网络没跟上"
            >
              <template #icon><Inbox :size="28" /></template>
            </EmptyState>
            <NButton size="small" @click="load()">重试</NButton>
          </div>
          <div v-else-if="!tickets.length" key="empty" class="grid place-items-center py-12">
            <EmptyState
              code="00 / NO TICKET"
              :title="staff ? '无工单' : '尚未提交工单'"
              :hint="staff ? '学生提交后在此列示' : '打印相关问题 · 新建工单提交'"
            >
              <template #icon><Inbox :size="28" /></template>
            </EmptyState>
          </div>
          <!-- 工单按 update_time 倒序：新工单从上方落下，有人回复的旧工单会移回顶部。
               那段「让位 / 回到顶部」的位移由 move-class 负责 —— 30 秒轮询下这是唯一能看出
               「哪条动过」的线索；轮询还带回「哪几单来了新回复」，那一行整行扫一遍（rescan）。
               入场与退场走 onRowEnter / onRowLeave（WAAPI，减少动效下退成淡入淡出）。
               enter-from-class 只管钩子调用之前的那几拍：enter 钩子要到下一帧才调，
               这几拍里行得先是看不见的，否则会先以终态闪一下。 -->
          <TransitionGroup
            v-else
            key="populated"
            tag="ul"
            class="flex max-h-[62vh] list-none flex-col overflow-y-auto p-0"
            move-class="transition duration-[var(--motion-dur-base)] ease-out"
            enter-from-class="opacity-0"
            @enter="onRowEnter"
            @leave="onRowLeave"
          >
            <li v-for="ticket in tickets" :key="ticket.id" class="relative" :data-ticket="ticket.id">
              <button
                type="button"
                class="w-full border-b px-3.5 py-3 text-left transition-colors"
                :style="{
                  borderColor: 'var(--border)',
                  backgroundColor: selectedId === ticket.id ? 'var(--muted)' : 'transparent',
                }"
                :aria-current="selectedId === ticket.id ? 'true' : undefined"
                @click="open(ticket)"
              >
                <div class="flex items-start justify-between gap-2">
                  <span class="min-w-0 flex-1 truncate text-sm font-semibold">
                    {{ ticket.subject }}
                  </span>
                  <NBadge v-if="ticket.unread" :value="ticket.unread" type="warning" />
                  <span
                    v-else
                    class="tech-label shrink-0 tech-label--cn text-xs"
                    :style="{ color: ticket.status === 'open' ? 'var(--status-printing)' : 'var(--text-tertiary)' }"
                  >
                    {{ TICKET_STATUS_LABEL[ticket.status] }}
                  </span>
                </div>
                <p class="mt-1 line-clamp-2 text-xs text-ink-3">{{ ticket.last_body }}</p>
                <p class="tech-label mt-1.5 text-ink-3 tech-label--cn text-xs">
                  工单 {{ ticket.id }}
                  <template v-if="staff && ticket.owner_nickname"> · {{ ticket.owner_nickname }}</template>
                  · {{ shortTime(ticket.update_time) }} · {{ ticket.msg_count }} 条
                </p>
              </button>
            </li>
          </TransitionGroup>
        </Transition>
      </div>

      <!-- 详情：宽屏常驻。列表与详情各是一块带框的白面（.panel），靠栅格的间距分开 ——
           不再另画一条分栏线：面板自己已经有四面框，再画一条只是同一条线；
           而为了给那条线让位加的左内边距，会让详情里的分隔线离左框差一截。 -->
      <div class="panel hidden min-h-[420px] overflow-hidden lg:block">
        <Transition
          mode="out-in"
          enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          enter-from-class="opacity-0 translate-y-1"
          leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          leave-to-class="opacity-0"
        >
          <TicketDetail
            v-if="selected"
            :key="selected.id"
            :ticket-id="selected.id"
            :staff="staff"
            :current-user-id="currentUserId"
            @changed="load(true)"
          />
          <div v-else key="empty" class="grid h-full place-items-center py-16">
            <EmptyState code="00 / NO TICKET" title="从左侧选择工单" hint="窄屏以抽屉打开">
              <template #icon><MessageSquarePlus :size="28" /></template>
            </EmptyState>
          </div>
        </Transition>
      </div>
    </div>

    <!-- 窄屏详情抽屉 -->
    <NDrawer v-model:show="drawerOpen" :width="'min(92vw, 440px)'" placement="right">
      <NDrawerContent :native-scrollbar="false" body-content-style="padding: 0">
        <div class="h-[82vh]">
          <Transition
            mode="out-in"
            enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
            enter-from-class="opacity-0 translate-y-1"
            leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
            leave-to-class="opacity-0"
          >
            <TicketDetail
              v-if="selected"
              :key="selected.id"
              :ticket-id="selected.id"
              :staff="staff"
              :current-user-id="currentUserId"
              @changed="load(true)"
            />
          </Transition>
        </div>
      </NDrawerContent>
    </NDrawer>

    <!-- 新建工单 -->
    <NModal
      v-model:show="createOpen"
      preset="card"
      title="新建工单"
      class="max-w-[520px]"
      :bordered="false"
    >
      <NFormItem label="标题" :show-feedback="false">
        <NInput v-model:value="form.subject" :maxlength="60" show-count placeholder="一句话说明问题" />
      </NFormItem>
      <NFormItem label="详细描述" :show-feedback="false">
        <NInput
          v-model:value="form.body"
          type="textarea"
          :maxlength="1000"
          show-count
          :autosize="{ minRows: 4, maxRows: 8 }"
          placeholder="写清单号、遇到的问题与期望的处理方式"
        />
      </NFormItem>
      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton quaternary @click="createOpen = false">取消</NButton>
          <NButton type="primary" class="!font-bold" :loading="creating" @click="createTicket">
            提交工单
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
