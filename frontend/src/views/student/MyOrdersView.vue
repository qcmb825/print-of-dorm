<script setup lang="ts">
/** 我的订单：手机优先的卡片列表。
 *  自动刷新用 useIntervalFn，并在页面不可见时暂停 —— 后台标签页不该继续发请求。 */
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useDocumentVisibility, useIntervalFn } from '@vueuse/core'
import { Clock, Eye, Inbox, RefreshCw, Trash2 } from '@lucide/vue'
import { NButton, NSkeleton, NSwitch } from 'naive-ui'
import { ApiError } from '@/api/client'
import { authApi, orderApi } from '@/api/endpoints'
import { DUPLEX_LABELS, type Order, type SitePickup } from '@/api/types'
import StatusTag from '@/components/StatusTag.vue'
import PageHeader from '@/components/PageHeader.vue'
import StatCell from '@/components/StatCell.vue'
import FilePreviewDialog, { type PreviewTarget } from '@/components/FilePreviewDialog.vue'
import {
  COLOR_TYPE_LABEL,
  STATUS_COLOR_VAR,
  copiesLabel,
  fullTime,
  orderFileLabel,
  orderFileNames,
  paperLabel,
  pickupCodeLabel,
  priceLabel,
  shortTime,
  studentOrderStatusLabel,
} from '@/utils/format'
import { statusChanged } from '@/utils/orderList'
import { confirmAction, notify } from '@/composables/feedback'
import { pulseDecor, useValueTick, whenRevealed } from '@/composables/motion'
import {
  afterAssembly,
  clampBrackets,
  enter,
  landUnits,
  leave,
  motionMs,
  play,
  scanRow,
  staggerDelay,
  stepMs,
  takeFreshOrder,
} from '@/composables/page-motion'

const orders = ref<Order[]>([])
/** 当前打开预览的目标文件（null = 弹窗关闭）。 */
const previewTarget = ref<PreviewTarget | null>(null)
// 站点取件信息随列表一起到（后端顶层 `site`）。默认全空：卡片块自己判有没有。
const site = ref<SitePickup>({ pickup_place: null, pickup_hours: null })
const loading = ref(true)

/* ---------- 「隐藏已取件」----------
 *
 *  这是**偏好**（服务端 prefs.py 的 hide_done_orders），不是这一页的临时开关：
 *  在设置页打开、在这里点一下、或者在机器人里发「隐藏已取件 开」，改的都是同一份。
 *  所以这里点完要落库，不能只改本地 ref —— 否则刷新一下它又回来了，
 *  而用户以为自己的设置没保存上。
 *
 *  过滤落在**前端**是有意的：这一页的汇总格子（进行中 / 已取件 / 合计金额）
 *  要的正是全量数据，让服务端把已取件剔掉就没法算了。机器人那边反过来，
 *  它是 SQL 收口（列表要分页，不能先全量拿回来再筛）。
 */
const hideDone = ref(false)
const savingHideDone = ref(false)

const visibleOrders = computed(() =>
  hideDone.value ? orders.value.filter((o) => o.status !== '已取件') : orders.value,
)

/** 切换并落库。失败时**把开关翻回去** —— 界面显示的和库里存的不一致，
 *  是这类「显示偏好」最难受的一种坏法（下次打开就变回去，像抽风）。 */
async function toggleHideDone(value: boolean): Promise<void> {
  if (savingHideDone.value) return
  hideDoneTouched = true
  const previous = hideDone.value
  hideDone.value = value
  savingHideDone.value = true
  try {
    await authApi.savePrefs({ hide_done_orders: value })
  } catch (error) {
    hideDone.value = previous
    notify.error(error instanceof ApiError ? error.message : '偏好未写入 · 稍后重试')
  } finally {
    savingHideDone.value = false
  }
}

/** 一进页面就把偏好读出来（含设置页改过的那份）。读不到就保持默认（不隐藏）——
 *  这一条读失败不该拦住订单列表本身。
 *
 *  ⚠️ 用户在首屏请求还没回来时点了开关的话，**不要**再拿服务端那份把它翻回去：
 *  那一瞬间他刚点亮、界面上是亮的，被慢响应覆盖就成了「开关自己弹回去」。
 *  用一个 touched 标记挡住这种竞态。 */
let hideDoneTouched = false
async function loadPrefs(): Promise<void> {
  try {
    const response = await authApi.prefs()
    if (!hideDoneTouched) hideDone.value = response.prefs.hide_done_orders
  } catch {
    // 静默：订单列表照常显示，隐藏与否只是个显示偏好
  }
}

const refreshMs = 20_000
const visibility = useDocumentVisibility()

/** 请求序号闸门：只接受最后一次发起请求的响应，避免慢响应覆盖新数据
 *  （刚撤回的单「复活」、刚改的状态看似回退）。 */
let requestSeq = 0

const summary = computed(() => ({
  // 「待计费」也算进行中：学生那边这单同样还没结束（正等管理员报价），
  // 不算进任何一格的话，刚提交完订单的学生会看到「进行中 0」而以为没提交上。
  active: orders.value.filter(
    (o) => o.status === '待计费' || o.status === '待打印' || o.status === '打印中',
  ).length,
  ready: orders.value.filter((o) => o.status === '可取件' || o.status === '未取件').length,
  done: orders.value.filter((o) => o.status === '已取件').length,
}))

/** 花费合计：只算已经定过价的单。未计费的单金额是 null，当成 0 加进去没错，
 *  但不应该把它显示成「￥0.00」让用户以为这单免费。 */
const spent = computed(() =>
  orders.value.reduce((sum, o) => (typeof o.price === 'number' ? sum + o.price : sum), 0),
)

/** 四格的"变化反馈"：这一页每 20 秒自己刷一次，值真的变了才亮一下。
 *  四格各拿一个 tick 而不是共用一个 —— 共用会把"只变了一格"演成"四格都动了"。
 *  首次变化（数据到达）由 useValueTick 内部跳过，理由见那个函数的注释。 */
const tickActive = useValueTick(() => summary.value.active)
const tickDone = useValueTick(() => summary.value.done)
const tickSpent = useValueTick(() => spent.value)

/** 连续失败次数：≥2 次才认定通道出问题。
 *  一次失败可能只是网络抖了一下，为它把指示器改成双闪是误报；
 *  两次以上还没恢复，说明这一屏的数据已经不是"刚刚的"了。 */
const loadFailures = ref(0)

async function load(silent = false): Promise<void> {
  if (!silent) loading.value = true
  const mySeq = ++requestSeq
  // 记下每一单此刻的状态：响应回来后拿它认出「哪几单刚刚变了」（下面的 rescan 要用）。
  // 只认状态、不认整单 —— 与 statusChanged 同一个口径。
  const statusBefore = new Map(orders.value.map((order) => [order.id, order.status]))
  try {
    const data = await orderApi.mine()
    // 只接受最后一次请求的响应：防止旧响应覆盖新数据
    if (mySeq !== requestSeq) return
    // 数据回响：某一单的状态变了，让页面上的装饰动一次（比 status，不比整单）。
    if (statusChanged(orders.value, data.orders)) pulseDecor()
    orders.value = data.orders
    site.value = data.site ?? site.value
    loadFailures.value = 0
    // 状态变了的那几单：等 DOM 换成新状态之后，整行复核一遍（见 rescan）。
    const changed = data.orders.filter((order) => {
      const previous = statusBefore.get(order.id)
      return previous !== undefined && previous !== order.status
    })
    if (changed.length) void nextTick(() => changed.forEach(rescan))
  } catch (error) {
    // 报错也只在「自己仍是最新请求」时提示：旧请求的失败盖在新数据之上，
    // 会让用户以为刚刷出来的列表是坏的。
    if (mySeq === requestSeq) loadFailures.value += 1
    if (!silent && mySeq === requestSeq)
      notify.error(error instanceof ApiError ? error.message : '订单读取失败')
  } finally {
    if (mySeq === requestSeq) loading.value = false
  }
}

const { pause, resume } = useIntervalFn(() => void load(true), refreshMs, { immediate: false })

watch(visibility, (state) => {
  if (state === 'visible') {
    resume()
    void load(true)
  } else {
    pause()
  }
})

onMounted(async () => {
  await Promise.all([load(), loadPrefs()])
  // 挂载时页面可能藏在后台标签页（中键/Ctrl+点开、会话恢复）：
  // 可见性没确认就 resume，轮询会在后台一直空转 ——
  // 上面那条 visibility watch 只在「变化」时接管，挂载这一刻得自己判。
  if (visibility.value === 'visible') resume()
})

/** 整单的总份数。有几份文件时是**各份份数之和**（一张单里每一份可以不一样，
 *  这里要的是「一共出多少份纸」）；老单没有逐份记录（order_files 的 copies
 *  是 null）时用订单级那个数 —— 两边都没有才显示「未记录」（copiesLabel 的口径，
 *  不写 `?? 1`：那等于替这一单编一个没人记得的份数）。 */
function orderTotalCopies(order: Order): string {
  const files = order.files ?? []
  const sum = files.reduce((total, file) => total + (file.copies ?? 0), 0)
  if (files.length && sum > 0) return `${sum} 份`
  return copiesLabel(order.copies)
}

/* ---------- 撤回 ----------
 *  传错文件、参数选错，在「还没人接单」之前都是无害的，让本人自己收起
 *  比找管理员删更省事。一旦有人接了，这单就在别人的工作里了（可能已经下载、
 *  已经在打印），单子凭空消失最轻的结果也是白打一份纸 —— 那种情况该走「释放」，
 *  把单退回答待接单池，而不是让整条记录不存在。
 *  下面这个判定跟后端 `api_withdraw_order` 的两道闸门一一对应。 */

/** 撤回按钮点不动的原因；null 表示可以点。
 *  两句话分别对应后端的 400「订单已经被接取，无法撤回」和 400「订单已完成，不能撤回」。 */
function withdrawBlockReason(order: Order): string | null {
  if (order.status === '已取件') return '已取件 · 不可撤回'
  if (order.claimed_by !== null) return '已接单 · 撤回走工单'
  return null
}

/** 正在撤回的订单 id。撤回是删数据、又没有可供对照的进度，
 *  点了必须立刻有反馈，否则用户会连点，第二次就撞 404 了。 */
const withdrawingId = ref<number | null>(null)

async function withdraw(order: Order): Promise<void> {
  // 按钮已经置灰，这里再挡一道：提示直接用上面算好的原因，
  // 两处文案分叉的话，以后改一处就会对不上。
  const blocked = withdrawBlockReason(order)
  if (blocked) {
    notify.warning(blocked)
    return
  }
  // 二次确认，并且把文件名和单号摆在里面：一屏订单长得都差不多，
  // 确认框只写「确定要撤回吗」等于没问。文件和记录都会没，先把后果说清楚。
  // 预设单没有文件，「上传的文件也会一并删掉」在那时候是假的 ——
  // 后果说错比少说更糟，所以两种说法分开写。
  // 号一律写**单号**（`pickup_code`），不写数据库主键：那是两套编号，
  // 确认框里印一个用户在页面上找不到的号，只会让人以为撤错了单。
  const code = pickupCodeLabel(order.pickup_code)
  const ok = await confirmAction({
    title: '撤回订单',
    content: order.preset_content
      ? `「${orderFileLabel(order)}」单号 ${code} 将被删除，不可撤销。本单没有上传文件，不会动到任何文件。`
      : `「${orderFileLabel(order)}」单号 ${code} 将被删除，上传文件一并移除，不可撤销。`,
    positiveText: '撤回',
    negativeText: '取消',
  })
  if (!ok) return

  withdrawingId.value = order.id
  try {
    await orderApi.withdraw(order.id)
    notify.success('订单已撤回')
    // 用静默刷新：列表里少一项，但整页转圈会让人以为跳页了
    await load(true)
  } catch (error) {
    // 409 是这期间刚好被人接走了，照原样把后端那句中文透出来，
    // 再补一次刷新，界面就回到真实状态了。
    notify.error(error instanceof ApiError ? error.message : '撤回未生效')
    await load(true)
  } finally {
    withdrawingId.value = null
  }
}

/* ---------- 走纸入位 ----------
 * 订单行逐张入位、状态变了整行复核一遍、单号逐位读出、撤回时收走。四处都走 WAAPI
 * （composables/page-motion.ts 的文件头讲了为什么不能靠模板上的过渡类：.wo 自带的
 * transition 简写会把它们盖掉）。
 *
 * 入位分两条路，因为过渡组不给「跟着它一起挂上来」的那批行播入场（要 appear 才播）：
 *  · 列表从空到有（数据到达、关掉「隐藏已取件」后整列回来）：行是和列表一起插进来的，
 *    过渡组没有钩子可接 —— 改接外层那次换区的入场，直接把列表的子行整批送进来；
 *  · 列表已有内容时又进来几行（轮询刷出新单）：这一条才是过渡组自己的 enter。
 *  两条路最后都交给 stageRows：一批里不止一行才依次落位，单行进来立即入位。
 *  轮询每 20 秒整体换一次数组，但 key 没变、行没有被重新插入，所以不会定时重播。 */
const rootEl = ref<HTMLElement | null>(null)

/** 刚下的那一单的单号：下单页交过来的（见 page-motion.ts 文件末尾），取过即清。 */
let freshCode: string | null = takeFreshOrder()

/** 这两种状态下，单号才是「要背下来去取件的那个数」。 */
const PICKUP_STATES: ReadonlySet<string> = new Set(['可取件', '未取件'])

/** 行顺着走纸的方向从左侧进纸入位（与换场时内容接入的方向同一侧）。 */
const ROW_IN: Keyframe[] = [
  { opacity: 0, transform: 'translate3d(-14px, 0, 0)' },
  { opacity: 1, transform: 'none' },
]

/** 左缘的状态条从上往下压出来。原点写在两帧里而不是改行内样式：演完之后元素上不留残余。 */
const BAR_DRAW: Keyframe[] = [
  { transformOrigin: 'center top', transform: 'scaleY(0)' },
  { transformOrigin: 'center top', transform: 'none' },
]

interface StagedRow {
  el: HTMLElement
  done: () => void
}

/** 单号读出来：每一位依次落进字模，外面那副括角跟着咬合一次 ——
 *  这一单从「在打」变成了「来取」，要背下来的正是这一串。
 *  reread：单号本来就在屏上（状态刚变成可取件），轮到哪一位哪一位才重新落下。 */
function readPickupCode(row: HTMLElement, delay: number, reread = false): void {
  const code = row.querySelector<HTMLElement>('[data-code]')
  if (!code) return
  landUnits(code, code.children, delay, { reread })
  clampBrackets(code.parentElement, delay)
}

function stageRows(batch: StagedRow[]): void {
  const inBatch = batch.length > 1
  const rise = motionMs('--motion-dur-rise', 420)
  const line = motionMs('--motion-dur-line', 520)
  batch.forEach((item, index) => {
    // 这一行自己就是装配序列里的整块（数据在面板让开之前就到了）：入位由装配那一套负责，
    // 这里不再演一遍 —— 两套各排各的，行会落两次。
    const assembled = item.el.classList.contains('asm-block')
    const delay = afterAssembly(item.el) + (inBatch && !assembled ? staggerDelay(index) : 0)
    if (assembled) {
      item.done()
    } else {
      enter(
        item.el,
        ROW_IN,
        { dur: '--motion-dur-rise', durFallback: 420, delay },
        item.done,
      )
      // 状态条在行落定到一半时压出来：先有这张单，再有它「在哪一步」。
      const bar = item.el.querySelector('.wo__bar')
      if (bar) {
        play(bar, BAR_DRAW, {
          dur: '--motion-dur-clamp',
          durFallback: 320,
          ease: '--motion-ease-clamp',
          delay: delay + rise * 0.55,
        })
      }
    }
    // 刚下的那一单（下单页交过来的单号）：落定之后整行扫一遍 —— 这张是刚从机器里出来的，
    // 它的单号就是学生此刻要背下来的那一串，不论这一单现在走到哪一步。
    if (!freshCode || item.el.dataset.pickup !== freshCode) return
    freshCode = null
    const landed = assembled
      ? afterAssembly(item.el) + motionMs('--motion-dur-rack', 440) * 0.4
      : delay + rise
    scanRow(item.el, landed + stepMs('step'))
    readPickupCode(item.el, landed + line * 0.5)
  })
}

/** 外层换区的入场：进来的如果是列表，它肚子里的行就是一整批。 */
function onListEnter(el: Element): void {
  const list = el as HTMLElement
  if (!list.matches('ul')) return
  revealRows(Array.from(list.children, (row) => ({ el: row as HTMLElement, done: () => {} })))
}

/** 换场还盖着的时候先不入位：面板让开那一刻装配序列才挑块（RouteTransition），
 *  这批行要是被挑中，入位归装配那一套（见 stageRows 开头的 asm-block）。
 *  盖着的时候行本来就在，只是被闸板挡着；等露面再动，看到的才是入位。
 *  没有换场时 whenRevealed 立即兑现，这两拍仍在渲染之前，不会先闪一下整行。 */
function revealRows(batch: StagedRow[]): void {
  void whenRevealed().then(() => {
    void nextTick(() => stageRows(batch))
  })
}

let entering: StagedRow[] = []
let enterQueued = false

/** 列表已有内容时新进来的行。同一拍里进来的算一批 —— 这个微任务在渲染之前跑完，
 *  所以每一行的第一帧就是它自己的起点，不会先整行闪一下再入位。 */
function onRowEnter(el: Element, done: () => void): void {
  entering.push({ el: el as HTMLElement, done })
  if (enterQueued) return
  enterQueued = true
  queueMicrotask(() => {
    enterQueued = false
    const batch = entering
    entering = []
    revealRows(batch)
  })
}

/** 收走：顺着进来的方向退回去，同时高度收拢 —— 下面的行跟着连续地上移，
 *  而不是等它消失后整列跳一下。 */
function onRowLeave(el: Element, done: () => void): void {
  const row = el as HTMLElement
  // 高度在变的那几百毫秒里，行里的字不能溢到相邻的行上。
  row.style.overflow = 'hidden'
  const box = getComputedStyle(row)
  leave(
    row,
    [
      {
        opacity: 1,
        transform: 'none',
        height: box.height,
        paddingTop: box.paddingTop,
        paddingBottom: box.paddingBottom,
        borderTopWidth: box.borderTopWidth,
        borderBottomWidth: box.borderBottomWidth,
      },
      {
        opacity: 0,
        transform: 'translate3d(-8px, 0, 0)',
        height: '0px',
        paddingTop: '0px',
        paddingBottom: '0px',
        borderTopWidth: '0px',
        borderBottomWidth: '0px',
      },
    ],
    { dur: '--motion-dur-slow', durFallback: 240, ease: '--motion-ease-in-out' },
    done,
  )
}

/** 某一单的状态变了（轮询带回来的）：整行扫一遍，状态条按新的颜色重新压出来；
 *  变成可取件的那一单再把单号读一遍。状态标签自己的落章由 StatusTag 负责，这里只管行。 */
function rescan(order: Order): void {
  const row = rootEl.value?.querySelector<HTMLElement>(`li.wo[data-oid="${order.id}"]`)
  if (!row) return
  const line = motionMs('--motion-dur-line', 520)
  scanRow(row)
  const bar = row.querySelector('.wo__bar')
  if (bar) {
    play(bar, BAR_DRAW, {
      dur: '--motion-dur-clamp',
      durFallback: 320,
      ease: '--motion-ease-clamp',
      delay: line * 0.4,
    })
  }
  if (PICKUP_STATES.has(order.status)) readPickupCode(row, line * 0.5, true)
}
</script>

<template>
  <!-- 不套自己的居中容器：栏宽由外壳给（.shell-column），页头、读数格与订单列表
       的左右缘才和公告条、顶栏落在同一条线上。 -->
  <div ref="rootEl">
    <PageHeader
      heading="md"
      title="我的订单"
      subtitle="自动刷新 20 秒 · 离开页面暂停"
      :channel="loadFailures >= 2 ? 'alarm' : 'live'"
    >
      <template #actions>
        <!-- 「隐藏已取件」是个**偏好**（存在服务端），所以这里是个开关而不是页内筛选：
             点完就落库，下次进来还是这个状态，机器人「订单」也跟着变。 -->
        <!-- 点击处理挂在**文字**上，不挂这一圈 div。
             挂外层的话点开关会走两遍：NSwitch 先发 update:value、紧接着 click 冒泡
             到外层再调一次 —— 现在只是靠 savingHideDone 的重入锁挡掉第二次，
             锁一旦被撤（或改成不 await 的写法）立刻变成双重请求。
             口径与 OrdersView 筛选栏那颗「隐藏已取件」一致。 -->
        <div class="mr-1 flex items-center gap-1.5 text-xs text-ink-3">
          <NSwitch
            :value="hideDone"
            :round="false"
            size="small"
            :loading="savingHideDone"
            aria-label="隐藏已取件"
            @update:value="toggleHideDone"
          />
          <span class="cursor-pointer" @click="toggleHideDone(!hideDone)">隐藏已取件</span>
        </div>
        <NButton size="small" quaternary :loading="loading" @click="load()">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <!-- 四格汇总：与「服务数据」的指标格同一件东西 —— 左缘立一条竖刻度（.gauge），
         读起来像仪表读数窗。pl-4 不能省：刻度占的是内边距，压到标签上就成了脏东西。 -->
    <Transition
      enter-active-class="transition duration-[var(--motion-dur-base)] ease-out"
      enter-from-class="opacity-0"
      leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
      leave-to-class="opacity-0"
    >
      <div v-if="orders.length" class="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatCell label="进行中" :value="summary.active" :ticking="tickActive" />
        <!-- 「可取件」那格不接 value-tick：数字本来就是强调色，那一跳在它身上看不见 ——
             不给它另发明第二种信号（同一页里两种变化反馈比少一种更容易误读）。 -->
        <StatCell label="可取件" :value="summary.ready" accent hot />
        <StatCell label="已取件" :value="summary.done" :ticking="tickDone" />
        <!-- 合计只统计当前这一页拉到的订单（此接口不带分页，学生自己能看到全部） -->
        <StatCell label="已计费合计" :value="`¥${spent.toFixed(2)}`" :ticking="tickSpent" />
      </div>
    </Transition>

    <!-- 载入、两种空态与列表是互斥的整区状态；列表内部的新增/撤回仍由下面的
         TransitionGroup 自己处理。换区进来的是列表时，它肚子里的行在这一拍整批入位
         （onListEnter —— 过渡组不给跟着它一起挂上来的那批行播入场）。 -->
    <Transition
      mode="out-in"
      enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
      enter-from-class="opacity-0 translate-y-1"
      leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
      leave-to-class="opacity-0"
      @enter="onListEnter"
    >
    <!-- 空态之一：真的没有订单 -->
    <div v-if="loading && !orders.length" key="loading" class="flex flex-col gap-3">
      <NSkeleton v-for="index in 3" :key="index" height="96px" :sharp="false" />
    </div>

    <!-- 空态：一块被括角框住的空格 + 一行编号读数。
         空队列在这个系统里不是"出错了"，而是"队列是空的" —— 所以它长得像一份待填的
         表格，而不是一个失败的画面（NEmpty 那种居中图标 + 一句话是通用后台的形状，
         这里换成"空的工单格"，与列表同源）。 -->
    <div v-else-if="!orders.length" key="true-empty" class="grid place-items-center py-8">
      <div
        class="bracket-lg w-full max-w-md px-6 py-8 text-center"
        style="--bracket-arm: 22px"
      >
        <span class="readout">00 / QUEUE EMPTY</span>
        <div class="mt-3 flex justify-center text-ink-3">
          <Inbox :size="30" />
        </div>
        <p class="mt-3 text-sm font-semibold">队列为空</p>
        <p class="mt-1 text-xs text-ink-3">
          从「下单打印」提交文件 · 自动生成单号
        </p>
        <span class="ticks mx-auto mt-4 block w-32" aria-hidden="true" />
      </div>
    </div>

    <!-- 空态之二：有订单，但都被「隐藏已取件」筛掉了。
         **不能**复用上面那个「还没有订单」—— 那是在说谎：单子就在库里斯，
         只是被自己的一个开关挡住了。这里给的是「把开关关掉」的出口。 -->
    <div v-else-if="!visibleOrders.length" key="filtered-empty" class="grid place-items-center py-8">
      <div class="bracket-lg w-full max-w-md px-6 py-8 text-center" style="--bracket-arm: 22px">
        <span class="readout">FILTERED / {{ orders.length }} HIDDEN</span>
        <div class="mt-3 flex justify-center text-ink-3">
          <Inbox :size="30" />
        </div>
        <p class="mt-3 text-sm font-semibold">已取件订单已折叠</p>
        <p class="mt-1 text-xs text-ink-3">
          共 {{ orders.length }} 单 · 关闭「隐藏已取件」可查看
        </p>
        <NButton class="mt-3" size="small" @click="toggleHideDone(false)">显示全部订单</NButton>
      </div>
    </div>

    <!-- 列表用 TransitionGroup 而不是 Transition：接口每 20 秒轮询一次，数组是整体替换的，
         按 key 打补丁时只有「真正新进来」的订单会跑入场动画 —— 每次轮询都重放一遍的话
         就是一屏东西在定时乱动。新订单从左侧进纸入位，后面的项目只做让位移动。
         入场与退场走的是上面的 onRowEnter / onRowLeave（WAAPI），不写过渡类：
         .wo 自带的 transition 简写会把模板上的过渡类盖掉，写了也不生效。
         enter-from-class 只负责一件事：Vue 的 enter 钩子要等到下一帧才调，这几拍里
         行得先是看不见的，否则会先以终态闪一下、再跳回去入位。
         move-class 管的是「新单插进来、后面的项往下让位」这一段位移（FLIP）——
         同样是因为那条简写，这里的三个过渡类要带 ! 才压得过它。
         列表本体没有 gap：一条条的间距由 .wo 自己的 1px 上边线给，整列读成一张表。

         leave 只属于**用户自己按下的那个撤回**：这一页有两条会让条目消失的路径 ——
         轮询发现管理员那边删了单，和自己点撤回。前者补离场动画就变成了"定时闪烁"，
         而这里写的是同一个钩子，它管不到"是谁删的"。
         好在两者不会同时发生：撤回走的是 withdraw() → 立刻 load(true)，
         那一轮响应到达时数组已经少了一项，跑的就是这次 leave。
         轮询删单极少见（管理员侧没有删单入口，只有撤回），出现时也只是多收走一行而已。 -->
    <TransitionGroup
      v-else
      key="list"
      tag="ul"
      class="m-0 flex list-none flex-col p-0"
      move-class="!transition-[transform] !duration-[var(--motion-dur-base)] !ease-out"
      enter-from-class="opacity-0"
      @enter="onRowEnter"
      @leave="onRowLeave"
    >
      <li
        v-for="order in visibleOrders"
        :key="order.id"
        class="wo"
        :style="{ '--wo-accent': STATUS_COLOR_VAR[order.status] }"
        :data-oid="order.id"
        :data-pickup="order.pickup_code"
      >
        <!-- 左缘状态色条：把「这一单在哪一步」从"读标签"降到"扫一眼"。 -->
        <span class="wo__bar" aria-hidden="true" />

        <!-- ① 读数行：提交时刻与状态。这里**不再印订单的内部编号** ——
             用户面前只有一个标识：右边那串单号（取件、查单、撤回都用它）。
             早先这里写着 `#12`，是数据库主键，学生照着念叨给打印员听，
             两边都找不到那张纸。 -->
        <div class="flex items-center justify-between gap-3">
          <span class="readout">
            SUBMIT {{ shortTime(order.create_time) }}
          </span>
          <StatusTag :status="order.status" :label="studentOrderStatusLabel(order)" />
        </div>

        <div class="mt-1.5 flex flex-wrap items-end gap-x-5 gap-y-3">
          <!-- basis-[60%] 是给窄屏用的：这一块收缩到 0 也不会换行（flex-wrap 只在**基准宽度**
               放不下时才折行），于是 390px 上文件名被右侧那对读数挤成 95px —— 实测
               「VRChat_2026-09…」只剩自然宽度的 24%。给它 60% 的基准，右侧那对读数就整体换到
               下一行，第一行整行留给文件名。 -->
          <div class="min-w-0 flex-1 basis-[60%] sm:basis-0">
            <!-- 预设单没有文件名（后端存的是空串哨兵值），直接插值会得到一片空白，
                 学生会以为自己的订单没记录上。 -->
            <p class="truncate text-base font-bold" :title="orderFileLabel(order)">
              {{ orderFileLabel(order) }}
            </p>

            <!-- 一单多文件（批量打印）：学生端列表要**紧凑**，所以只给一行「N 份」，
                 名字都在 title 里（悬停 / 手机上长按可看全）。
                 逐份各占一行的话，一条订单会吃掉三四行，一屏看不到几单 ——
                 而学生进这一页是为了看单号与状态，核对每份文件去详情里更合适。 -->
            <p
              v-if="(order.file_count ?? 0) > 1"
              class="mt-1 truncate text-xs text-ink-3"
              :title="orderFileNames(order).join(' / ')"
            >
              {{ order.file_count }} 份 · {{ orderFileNames(order).join(' / ') }}
            </p>

            <!-- 文件预览入口：每份文件一个小按钮（一单多文件逐份预览）。
                 只对真有文件（非预设单）的订单显示。 -->
            <div
              v-if="order.files?.length && !order.preset_content"
              class="mt-1.5 flex flex-wrap items-center gap-1.5"
            >
              <NButton
                v-for="(file, index) in order.files"
                :key="file.id"
                size="tiny"
                quaternary
                :title="`预览「${file.filename}」`"
                @click="previewTarget = { kind: 'order', orderId: order.id, fileId: file.id, title: file.filename }"
              >
                <template #icon><Eye :size="12" /></template>
                {{ order.files.length > 1 ? `预览 ${index + 1}` : '预览' }}
              </NButton>
            </div>

            <!-- ② 规格标签：左强调边的小条，不是药丸。它们说的是"这份文件怎么打"，
                 所以紧跟在文件名下面。 -->
            <div class="mt-2 flex flex-wrap gap-1.5">
              <span class="spec tech-label tech-label--cn text-xs">
                {{ order.color_type ? COLOR_TYPE_LABEL[order.color_type] : '黑白' }}
              </span>
              <span class="spec tech-label tech-label--cn text-xs">
                {{ order.duplex ? DUPLEX_LABELS[order.duplex] : '单面' }}
              </span>
              <!-- 份数一定要显示：它直接决定交多少钱，学生看不出来就会反复问管理员。
                   多份的单显示**整单总份数**（各份之和），不是第一份的份数 ——
                   null 是「未记录」（本次升级前的老订单）而不是 1 份，走 copiesLabel。 -->
              <span class="spec tech-label tech-label--cn tnum text-xs">
                {{ orderTotalCopies(order) }}
              </span>
              <!-- 纸张那一枚的左强调边取古铜：它压在订单行的白面上，淡琥珀描边在白面上
                   看不见，等于这一枚没有边。 -->
              <span
                v-if="order.paper_name"
                class="spec tech-label tech-label--cn text-xs"
                :style="{ '--spec-edge': 'var(--accent-text)' }"
              >
                {{ paperLabel(order.paper_name) }}
              </span>
            </div>
          </div>

          <!-- ③ 右侧两块读数并排：费用与单号。它们都是"查得到的数"，
                 所以用同一个形状（等宽大字 + 上方小标签），只是单号多一层角标框 ——
                 它和回执上那个是同一件东西的两个尺度，框住是为了让"这是凭证"
                 在列表里也读得出来。 -->
          <div class="flex shrink-0 items-end gap-x-5">
            <div>
              <div class="tech-label mb-0.5 text-ink-3 tech-label--cn text-xs">费用</div>
              <!-- 未计费显示「未计费」而不是「￥0.00」：刚提交的订单本来就是 null，
                   写成 0 元会让学生以为这单不要钱。 -->
              <div
                v-if="typeof order.price === 'number'"
                class="tnum font-heading text-2xl leading-none font-bold"
              >
                ¥{{ order.price.toFixed(2) }}
              </div>
              <!-- 未计费时：先给**预估**价（系统按提交的文件页数算的），
                   再说明它还不是最终价。两个信息缺一不可 ——
                   只说「待管理员确认」，学生不知道大概要花多少钱，
                   而这恰恰是他下单时就想知道的；只写数字不说「预估」，
                   他掏钱时会以为这就是账单。 -->
              <div v-else class="text-sm leading-[23px] text-ink-3">
                <template v-if="order.est_price !== null && order.est_price !== undefined">
                  <span class="tnum text-base font-semibold text-ink-2">
                    预估 ¥{{ order.est_price.toFixed(2) }}
                  </span>
                  <span class="text-xs">· 以管理员核定为准</span>
                </template>
                <template v-else>
                  {{ priceLabel(order.price) }}
                  <span class="text-xs">· 待管理员确认</span>
                </template>
              </div>
            </div>
            <div class="bracket-lg px-2.5 py-1.5" style="--bracket-arm: 16px">
              <div class="tech-label mb-0.5 text-ink-3 tech-label--cn text-xs">单号</div>
              <!-- 单号按位拆开：读到它的时候每一位各自落进字模（readPickupCode）。
                   平时与不拆没有差别 —— 字距仍由这一行统一管，每一位只是一个行内块。 -->
              <div
                class="tnum font-heading text-2xl leading-none font-bold tracking-[0.1em]"
                data-code
                :style="order.status === '可取件' || order.status === '未取件'
                  ? { color: 'var(--accent-text)' } : undefined"
              >
                <span
                  v-for="(digit, index) in pickupCodeLabel(order.pickup_code)"
                  :key="index"
                  class="inline-block whitespace-pre"
                >{{ digit }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 可取件：把「去哪取、几点能取」放在单号下面 —— 学生到了楼下才想起来
             问地点，这一屏就该替他省掉那趟来回。站点没配时整块不出现（不显示空字）。
             超期归档的「未取件」同样在店里等他去拿，所以这条提示照给。 -->
        <p
          v-if="['可取件', '未取件'].includes(order.status)
            && (site.pickup_place || site.pickup_hours)"
          class="spec mt-2.5 px-2.5 py-1.5 text-xs text-ink-2"
        >
          <span class="tech-label tech-label--cn text-ink-3">取件</span>
          <span v-if="site.pickup_place" class="ml-1.5">{{ site.pickup_place }}</span>
          <span v-if="site.pickup_hours"> · {{ site.pickup_hours }}</span>
        </p>

        <!-- 待计费的单还没进打印队列：把「现在不能取」与「什么时候能取」写在卡片上，
             免得学生到了取件点才扑空。语气照文案口径 —— 不写「请」。 -->
        <p
          v-if="order.status === '待计费'"
          class="spec mt-2.5 px-2.5 py-1.5 text-xs text-ink-2"
        >
          尚未开始打印，等状态变为「可取件」后再来取件。
        </p>

        <!-- 预设服务那句话：学生看不到「自己下单时选了什么」会很没安全感，
             而他们甚至没有文件名可以对照。 -->
        <p
          v-if="order.preset_content"
          class="spec mt-2.5 px-2.5 py-1.5 text-xs text-ink-2"
        >
          预设服务：{{ order.preset_content }}
        </p>

        <p v-if="order.remark" class="spec mt-2 px-2.5 py-1.5 text-xs text-ink-2">
          备注：{{ order.remark }}
        </p>

        <div class="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
          <span class="flex items-center gap-1">
            <Clock :size="12" />
            提交 {{ fullTime(order.create_time) }}
          </span>
          <span v-if="order.claimer_nickname">接单：{{ order.claimer_nickname }}</span>
          <!-- 已取件的单不显示这个入口：终态没什么可撤回的，摆一个永远灰着的按钮只是噪音。
               其余情况一律显示，不能点的时候用 title 说明原因 —— 按钮直接消失的话，
               学生会以为功能没了，而不是「这一单现在不能撤」。 -->
          <NButton
            v-if="order.status !== '已取件'"
            class="ml-auto"
            size="tiny"
            quaternary
            type="error"
            :disabled="withdrawBlockReason(order) !== null"
            :loading="withdrawingId === order.id"
            @click="withdraw(order)"
          >
            <template #icon><Trash2 :size="12" /></template>
            撤回
          </NButton>
          <!-- 不能撤的原因印成**可见的**文字，不放进 title：触摸端没有 hover，
               禁用的按钮连 click 都不派发，只给 title 的话学生看到的就是
               一颗按不动的按钮和一句永远读不到的解释（按钮为什么还在而不是
               消失，见上一条注释）。 -->
          <span
            v-if="order.status !== '已取件' && withdrawBlockReason(order)"
            class="text-xs text-ink-3"
          >{{ withdrawBlockReason(order) }}</span>
        </div>
      </li>
    </TransitionGroup>
    </Transition>
    <FilePreviewDialog
      :target="previewTarget"
      @close="previewTarget = null"
    />
  </div>
</template>
