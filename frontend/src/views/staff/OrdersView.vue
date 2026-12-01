<script setup lang="ts">
/** 订单台：待接单池 / 我接的单 / 全部，支持状态筛选、分页、接单释放改状态、计费、下载文件。
 *  窄屏切换成卡片列表 —— 表格在手机上没法用，但管理员确实会拿手机接单。 */
import { computed, h, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useDocumentVisibility, useIntervalFn, useMediaQuery } from '@vueuse/core'
import {
  ChevronDown,
  CircleDollarSign,
  Download,
  FolderPlus,
  Info,
  Inbox,
  Lock,
  Package,
  Printer,
  RefreshCw,
  ScanLine,
  Search,
  Unlock,
} from '@lucide/vue'
import {
  NAlert,
  NButton,
  NDataTable,
  NDropdown,
  NInput,
  NInputNumber,
  NModal,
  NPagination,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NSkeleton,
  NSwitch,
  useMessage,
  type DataTableColumns,
  type DropdownOption,
} from 'naive-ui'
import { ApiError } from '@/api/client'
import { priceTableApi, staffOrderApi, staffPrintOptionsApi } from '@/api/endpoints'
import {
  DUPLEX_LABELS,
  ORDER_PRESET_FILTER_NONE,
  ORDER_SOURCE_BOT,
  ORDER_SOURCE_LABELS,
  ORDER_STATUSES,
  ORDER_STATUSES_MANUAL,
  type Order,
  type OrderFile,
  type OrderStatus,
  type PriceItem,
  type PrintPreset,
  type PrinterStatus,
} from '@/api/types'
import EmptyState from '@/components/EmptyState.vue'
import PageHeader from '@/components/PageHeader.vue'
import PickupCheckDialog from '@/components/PickupCheckDialog.vue'
import PrintDispatchDialog from '@/components/PrintDispatchDialog.vue'
import StatCard from '@/components/StatCard.vue'
import StatusTag from '@/components/StatusTag.vue'
import { useAuthStore } from '@/stores/auth'
import {
  COLOR_TYPE_LABEL,
  contactLabel,
  copiesLabel,
  formatBytes,
  normalizePrice,
  orderFileLabel,
  orderFileNames,
  paperLabel,
  pickupCodeLabel,
  priceLabel,
  shortTime,
} from '@/utils/format'
import { statusChanged } from '@/utils/orderList'
import { pulseDecor } from '@/composables/motion'

/** 待计费。单独提成常量是因为它在这个文件里到处要判：计费按钮能不能点、
 *  改状态要不要置灰、计费按钮是「计费」还是「改价」。 */
const WAIT_PRICE: OrderStatus = '待计费'

/** 已取件。取件时钱是当面结清的，所以这个是金额的终点，改价一路挡到这里为止。 */
const DONE: OrderStatus = '已取件'

/** 可取件。它同时是「学生到底收没收到提醒」这件事唯一有意义的位置 ——
 *  取件邮件只在进入这个状态时发一次。 */
const READY: OrderStatus = '可取件'

/** 需人工通知：已经可取件了，但这位学生推不出邮箱，邮件那一路发不出去。
 *
 *  判定用的是后端给的 owner_mailbox_missing，**不在这里重写一遍 QQ_RE** ——
 *  那套规则改一个字，本地这份不会跟着改，界面就会开始说谎，而且不报错。
 *  条件里的「可取件」不能省：别的状态还没走到发通知那一步，
 *  提前挂个标签等于催管理员去做一件现在还不该做的事。 */
function needsManualNotify(order: Order): boolean {
  return order.status === READY && order.owner_mailbox_missing === true
}

/** 「需人工通知」标签的样式。用 --warn 系列而不是借某个状态色：
 *  状态色跟着订单状态走，哪天有人调了「待计费」的颜色，这个标签会莫名其妙跟着变。 */
const NOTIFY_BADGE_STYLE =
  'color: var(--warn); background-color: var(--warn-tint); border-color: var(--warn-tint-border)'

/** 这一单是不是机器人下的（认不出的值一律当网页单，与后端同一个兜底口径）。 */
function isBotOrder(order: Order): boolean {
  return order.source === ORDER_SOURCE_BOT
}

/** 一单里**某一份**的打印参数摘要（「第2份 A4 70g · 黑白 · 双面 · 2 份」）。
 *
 *  读法是「**本行为空就回落到订单级**」：v24 之前的老单，`order_files` 里那几列
 *  全是 null，那时它们表达的就是**订单级参数** —— 所以回落不是兜底猜测，
 *  而是那些行的真实含义。宽屏与窄屏共用这一个函数：各判一次的话，同一单在
 *  两个屏上迟早显示成两样，而且不报错。
 *
 *  档位名（price_item_name）本身已经含纸张与类型（「A4 70g · 黑白」），
 *  有它就不再重复拼纸张和颜色 —— 否则一行里会出现两遍同一个纸名。 */
function fileParamLabel(order: Order, file: OrderFile, index: number): string {
  const bits: string[] = [`第${index + 1}份`]
  const itemName = file.price_item_name ?? order.price_item_name ?? null
  const paper = file.paper_name ?? order.paper_name ?? null
  const color = file.color_type ?? order.color_type ?? null
  const duplex = file.duplex ?? order.duplex ?? null
  const copies = file.copies ?? order.copies ?? null
  if (itemName) {
    bits.push(itemName)
  } else {
    if (paper) bits.push(paper)
    // 没有档位名时才单独念颜色：档位名里已经带了（「A4 70g · 黑白」）
    if (color) bits.push(COLOR_TYPE_LABEL[color])
  }
  // 订单级可能是 'mixed'（各份不同）—— 单份的 duplex 只会是 single / double，
  // 这里只作展示，不拿它去查价格。
  if (duplex) bits.push(DUPLEX_LABELS[duplex])
  if (copies !== null) bits.push(copiesLabel(copies))
  return bits.join(' ')
}

/** 整单的逐份参数摘要（一行，份与份之间用「 / 」隔开）。
 *  窄屏卡片那一行、以及宽屏的悬停提示都用它。 */
function orderFileParamSummary(order: Order): string {
  const files = order.files ?? []
  if (!files.length) return ''
  return files.map((file, index) => fileParamLabel(order, file, index)).join(' / ')
}

/** 这一份自己的单双面：**本行为空才回落到订单级**，而订单级若是 mixed
 *  （各份不同）就不能拿它当某一份的值 —— 那是替这一份瞎猜。 */
function fileDuplexOf(order: Order, file: OrderFile): string | null {
  if (file.duplex) return DUPLEX_LABELS[file.duplex]
  if (order.duplex && order.duplex !== 'mixed') return DUPLEX_LABELS[order.duplex]
  return null
}

/** 一份自己的档位名（本行为空回落订单级；都没有就说「未选档」）。 */
function fileGradeOf(order: Order, file: OrderFile): string {
  return file.price_item_name ?? order.price_item_name
    ?? file.paper_name ?? order.paper_name ?? '未选档'
}

/** 这一单里几份文件的参数是不是**不一致**。
 *
 *  只比三个会改变实物的维度（档位 / 份数 / 单双面），不比文件名。
 *  老单（v24 之前 order_files 的那几列是 NULL）全部回落到订单级，
 *  比出来是「一致」—— 那正是它们的真实含义。 */
function orderFilesMixed(order: Order): boolean {
  const files = order.files ?? []
  if (files.length < 2) return false
  const keys = new Set(files.map((file) => [
    fileGradeOf(order, file),
    String(file.copies ?? order.copies ?? ''),
    fileDuplexOf(order, file) ?? '',
  ].join('|')))
  return keys.size > 1
}

// 展开行：key 用订单 id，翻页/筛选变化时清空（见 load 里那段注释）。
// 10 秒轮询**不清**：行数据换了 key 不变，展开状态要留住 —— 打印员正对着
// 一单逐份下载，刷新一下把表收起来，等于把他手上的活打断。
const expandedKeys = ref<Array<string | number>>([])

function toggleExpand(order: Order): void {
  const key = order.id
  expandedKeys.value = expandedKeys.value.includes(key)
    ? expandedKeys.value.filter((item) => item !== key)
    : [...expandedKeys.value, key]
}

function onExpandedKeysChange(keys: Array<string | number>): void {
  expandedKeys.value = keys
}

/** 一单多文件时的**逐份明细表**（宽屏展开行）。
 *
 *  为什么是行内展开，而不是浮层或跳详情：
 *  打印员的动作是「扫一屏 → 对某单点开 → 逐份下载」。展开后其他行还在原地，
 *  可以同时开几单对着看；浮层会盖住相邻行，跳详情则要来回。
 *  这也是「一单多文件」在表格里最省认知的形态：展开区与行共用同一套列语义。
 *
 *  字段顺序按**核对实物**的顺序排：第几份 → 叫什么 → 多少页 → 什么档 →
 *  打几份 → 单双面 → 多大 → 下载。参数一律「本行为空回落到订单级」，
 *  老单（v24 之前那七列是 NULL）才不会显示成一片空白。
 */
function renderOrderFiles(order: Order) {
  const files = order.files ?? []
  if (files.length <= 1) return null
  const mixed = orderFilesMixed(order)
  // 合计页数：打印员数纸时先看这个数，比逐份加一遍快。
  // 有一份页数读不出来就不显示（算一半的合计比没有更坑）。
  const pages = files.every((file) => file.pages != null)
    ? files.reduce((sum, file) => sum + (file.pages ?? 0), 0)
    : null
  const head = mixed
    ? `${files.length} 份文件 · 各份参数不同`
    : `${files.length} 份文件 · ${order.price_item_name ?? '未选档'} · ${order.duplex ? DUPLEX_LABELS[order.duplex] : '单面'}`
  const cell = 'py-1.5'
  return h(
    'div',
    {
      //    左缘只留 2px 青线、内容缩进 12px：**不再自己加 px** ——
      //    单元格本身已经有 8px 内边距（size="small" 的 tdPaddingSmall），
      //    再加 12px 会让竖条落在 20px，而上面所有列的内容左缘在 8px，
      //    展开区看起来像「错位了一格」。
      //    横向滚动交给 `sticky-expanded-rows`：Naive 会把内容包进
      //    .n-data-table-expand（sticky left:0 并抵消内边距），
      //    不加那一项的话，1366 的屏幕上往右滚时「下载」会先跑出视野。
      class: 'border-l-2 bg-[var(--surface-table-head)] py-0.5 pl-3',
      style: 'border-color: var(--secondary)',
    },
    [
      h('div', { class: 'mb-1.5 flex flex-wrap items-center gap-2' }, [
        h('span', { class: 'text-2xs font-semibold tracking-wide text-ink-2' },
          pages != null && pages > 0 ? `${head} · 合计 ${pages} 页` : head),
        mixed
          ? h('span', {
            class: 'border px-1 text-2xs',
            //    混合用 warn（与「需人工通知」同一支）：它表达的是「这一单要你多看一眼」，
            //    不是错误（--err 留给撤回/越权那类）。
            style: 'color: var(--warn); border-color: var(--warn-tint-border);'
              + ' background: var(--warn-tint)',
          }, '混合')
          : null,
      ]),
      //    表宽封在 760px：展开区是整行宽（跨所有列），不封顶的话「页数」
      //    会被推到离文件名 700px 外，读一行要横跳两次。
      //    760 是照着「文件名还能显示 20 来个汉字 + 右侧六列不挤」量的。
      h('table', { class: 'w-full max-w-[760px] table-fixed border-collapse text-xs' }, [
        h('thead', {}, [
          h('tr', {
            class: 'border-b text-2xs text-ink-3',
            //    表头与数据行之间要有线：主表就是靠 1px 线读成一张表的，
            //    子表只靠留白会显得像几行散字（而它恰恰是要被逐格核对的）。
            style: 'border-color: var(--border-subtle)',
          }, [
            h('th', { class: 'w-7 pb-1 text-left font-normal' }, '#'),
            h('th', { class: 'pb-1 text-left font-normal' }, '文件'),
            h('th', { class: 'w-12 pb-1 text-right font-normal' }, '页数'),
            h('th', { class: 'w-36 pb-1 pl-2 text-left font-normal' }, '档位'),
            h('th', { class: 'w-12 pb-1 text-right font-normal' }, '份数'),
            h('th', { class: 'w-16 pb-1 pl-2 text-left font-normal' }, '单双面'),
            h('th', { class: 'w-16 pb-1 text-right font-normal' }, '大小'),
            h('th', { class: 'w-12 pb-1 text-right font-normal' }, ''),
          ]),
        ]),
        h('tbody', {}, files.map((file, index) => h(
          'tr',
          { class: 'border-t', style: 'border-color: var(--border)' },
          [
            h('td', { class: `${cell} tnum text-ink-3` }, `${index + 1}`),
            h('td', {
              class: `${cell} truncate pr-2`,
              title: file.filename,
            }, file.filename),
            h('td', { class: `${cell} tnum text-right text-ink-2` },
              file.pages != null ? `${file.pages}` : '—'),
            h('td', {
              class: `${cell} truncate pl-2 pr-2 text-ink-2`,
              title: fileGradeOf(order, file),
            }, fileGradeOf(order, file)),
            h('td', { class: `${cell} tnum text-right` },
              file.copies ?? order.copies ?? '—'),
            h('td', { class: `${cell} pl-2 text-ink-2` },
              fileDuplexOf(order, file) ?? '—'),
            h('td', { class: `${cell} tnum text-right text-ink-3` },
              formatBytes(file.size)),
            h('td', { class: `${cell} text-right` },
              h(
                NButton,
                {
                  size: 'tiny',
                  quaternary: true,
                  disabled: !canDownload(order),
                  onClick: () => void downloadFile(order, file.id, file.filename, file.size ?? undefined),
                },
                { default: () => '下载' },
              )),
          ],
        ))),
      ]),
    ],
  )
}

/** 订单台那一列里给机器人单用的**短**标签。
 *
 *  为什么不用 ORDER_SOURCE_LABELS 里的「QQ 机器人」全称：那一格只有 156px，
 *  而全文在 title 里（悬停即见）。短标签只负责让人「一眼看出这不是网页单」。
 *  文案仍然从这里出，不散落到模板里 —— 哪天加了第二个来源，改一处就够。 */
const ORDER_SOURCE_BOT_LABEL_SHORT = 'QQ'

const auth = useAuthStore()
const message = useMessage()
const router = useRouter()

/** 进详情页。用 router.push 而不是把按钮包进 RouterLink：
 *  这只是「换个页面」，没有中键新开标签的需求，而 a 标签包按钮
 *  在窄屏上会带来一整套焦点和嵌套交互元素的麻烦。 */
function openDetail(order: Order): void {
  void router.push(`/staff/orders/${order.id}`)
}

/** 权限判定依据当前登录账号，直接从 store 取，避免布局再往下传一层 props。
 *
 *  看的是 advancedAllowed（默认管理员），**不是** role === 'super'：
 *  对外角色已经收敛成 admin / user 两种，那个字符串永远不会出现，
 *  写出来的分支只会静默失效（界面上就是「别人接的单碰不得」）。
 *  这里不用 advanced（高级视图开关）：开关只决定界面多显示什么，
 *  而这里判的是权限 —— 关掉高级视图的人仍然是默认管理员，照样能代别人计费。 */
const isDefaultAdmin = computed(() => auth.advancedAllowed)
const currentUserId = computed(() => auth.user?.id ?? 0)

const AUTO_REFRESH_MS = 10_000

/** 宽屏表格的横向契约：**从列定义直接算出来**，不再手写一个常数。
 *
 *  为什么不手写（这里栽过）：原先写死 1474，而容器是 max-w-[1400px] ——
 *  1474 永远比容器宽 74px，于是**不管屏幕多宽**，表格底部都挂着一条横向滚动条
 *  （用户实测报上来的「订单台下面有左右滑动条」）。两个数字分居两处、
 *  谁都不会提醒谁，`改列宽时记得改这个数` 只是一句注释。
 *
 *  现在 `scroll-x` 等于各列宽之和，改列宽自动跟随；整页的预算就是「≤ 1040」：
 *  预算 1040px 是照 **1366 的笔记本**定的（那是最常见的小屏办公机：1366 − 236 侧栏
 *  − 52 内边距 ≈ 1078 可用，留一点余量），再窄的屏走卡片列表（断点 1024）。
 *  收窄**不影响大屏**：Naive 会让列按比例分掉多出来的宽度，表格始终填满容器。
 *  **加列之前先看这个和有没有超。**
 *
 *  `:scroll-x` 依旧必须显式给：删掉它 Naive 会把内容最小宽退回 100%，
 *  而 table-layout: fixed 下表格会用「列宽之和」当实际宽度，
 *  结果是末尾几列被外层 overflow-hidden 裁掉（连滚动都够不着），比横滚更糟。 */
const ORDER_TABLE_MIN_WIDTH = computed(() =>
  columns.value.reduce((sum, column) => sum + (Number(column.width) || 0), 0),
)

const orders = ref<Order[]>([])
const total = ref(0)
const page = ref(1)
const size = ref(20)
const status = ref<string>('')
const scope = ref<'pool' | 'mine' | 'all'>('pool')
const loading = ref(true)
/** 连续读取失败次数：≥2 次把页头的通道光标切成双闪（见 PageHeader 的 channel prop）。
 *  只统计**最新的那次请求**的失败，旧请求的失败不参与 —— 它代表的是一次已经被
 *  丢弃的尝试，拿它去点亮告警会让指示器比数据还旧。 */
const loadFailures = ref(0)
const autoRefresh = ref(true)
/** 正在行内动作中的订单 id（接单/释放/改状态/归类共用）。
 *  **按行记账（Set），不设单槽**：柜台连点两行时，先完成的动作若把槽位清成 null，
 *  还在途的那一行的 loading/disabled 就被提前解除，第二下点得出重复请求 ——
 *  后端有原子闸兜底，但界面上会莫名弹一句「接单未完成」。 */
const busyIds = ref(new Set<number>())

/** 请求序号闸门：只接受最后一次发起请求的响应，避免慢响应覆盖新数据
 *  （刚撤回的单「复活」、刚改的状态看似回退）。 */
let requestSeq = 0

/* ---------- 检索与筛选 ----------
 *  关键词、打印服务分组、隐藏已取件这三个都交给服务端去筛。
 *  页面上一共才 20 条，在前端再筛一道看着很便宜，但它会跟分页打架：
 *  筛选掉半页之后剩下的条数对不上 total，翻到第二页会出现「怎么又有了」
 *  ——而正确答案全在库里，不在手上这一页里。 */
const keyword = ref('')
const presetFilter = ref<string>('')
/** 默认隐藏已取件。打印员看的是「还有哪些活没干完」，而已取件是终态、
 *  还是个累计数，混在里面只会把真正待办的几单顶到下一页去。
 *  要看历史时把它关掉就行，开关就在筛选栏里，不用去改默认值。 */
const excludeDone = ref(true)

/** 搜索框防抖。每敲一个字发一次请求的话，输「20220101」要打 8 个包，
 *  而列表本身还有 10 秒一轮的自动刷新在发包；柜台那台机子未必快。 */
const KEYWORD_DEBOUNCE_MS = 300
const keywordPending = ref(false)
let keywordTimer: ReturnType<typeof setTimeout> | null = null

/** 打印服务下拉的候选项。特地取**管理端**那份名单（含已停用项）：
 *  一条预设停用之后，早就归在它下面的老单不会跟着消失，
 *  而这份下拉恰恰是拿来找这些老单的。只给启用项就会把它们变成搜不到的单。 */
const presets = ref<PrintPreset[]>([])

/* ---------- 改打印参数（2026-10-25）----------
 *  学生会下错单（该双面写成单面、份数填成 1），而在此之前只有「撤回重下」
 *  一条路 —— 单号会变，学生得重新来取。这里让管理员直接改对，并留痕。
 *  已取件的单不给改：纸已经交出去了，改参数只会让账单和实物对不上。
 */
interface ParamRow {
  file_id: number
  filename: string
  pages: number | null
  copies: number
  duplex: 'single' | 'double'
  price_item_id: number | null
}

const paramsOrder = ref<Order | null>(null)
const paramsRows = ref<ParamRow[]>([])
const paramItems = ref<PriceItem[]>([])
const paramSaving = ref(false)

const paramItemOptions = computed(() =>
  paramItems.value.map((item) => ({ label: item.label, value: item.id })),
)

/** 这一档支不支持双面 —— 不支持时把「双面」那颗禁掉，而不是让人选了再被服务端拒。 */
function duplexAllowed(itemId: number | null): boolean {
  if (itemId === null) return true
  const item = paramItems.value.find((entry) => entry.id === itemId)
  return item ? item.price_double !== null : true
}

async function openParams(order: Order): Promise<void> {
  paramsOrder.value = order
  const fallbackDuplex = order.duplex === 'mixed' ? 'single' : (order.duplex ?? 'single')
  paramsRows.value = (order.files ?? []).map((file) => ({
    file_id: file.id,
    filename: file.filename,
    pages: file.pages ?? null,
    copies: file.copies ?? order.copies ?? 1,
    duplex: (file.duplex ?? fallbackDuplex) === 'double' ? 'double' : 'single',
    price_item_id: file.price_item_id ?? order.price_item_id ?? null,
  }))
  // 价目项拉一次就缓存：改参数是高频动作，别每开一次弹窗都打一趟接口。
  if (!paramItems.value.length) {
    try {
      const data = await priceTableApi.load()
      paramItems.value = data.items ?? []
    } catch {
      // 拉不到就只让改份数 / 单双面 —— 档位那格留空，服务端会保留原档。
    }
  }
}

async function submitParams(): Promise<void> {
  const order = paramsOrder.value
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
    paramsOrder.value = null
    await load(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '改参数失败 · 稍后重试')
  } finally {
    paramSaving.value = false
  }
}

/** 取件核对弹窗。它是个二级窗口、不是路由页：柜台交件时手不能离开这一屏，
 *  跳走再跳回来会把后面的列表翻页和筛选全重置掉。 */
const pickupOpen = ref(false)

const isNarrow = useMediaQuery('(max-width: 1024px)')

const scopeOptions = [
  { label: '待接单池', value: 'pool' },
  { label: '我接的单', value: 'mine' },
  { label: '全部订单', value: 'all' },
]

const statusOptions = [
  { label: '全部状态', value: '' },
  ...ORDER_STATUSES.map((item) => ({ label: item, value: item })),
]

// 改状态下拉里**没有**「待计费」：那个状态只能由计费动作产生（后端
// config.ORDER_STATUSES_MANUAL 也是同一份名单）。让它出现在这里，管理员点了
// 就会造出「已经标过价、又退回待计费」的单，金额和状态互相矛盾。
const statusDropdownOptions: DropdownOption[] = ORDER_STATUSES_MANUAL.map((item) => ({
  label: item,
  key: item,
}))

/** 预设内容是一整句话，塞进下拉框必须截断；但截断之后好几条会长得一模一样
 *  （都是「打印学生证复印件……」），所以悬停要看得到全文。
 *
 *  已停用的要加个尾巴：它们照样能选（老单归在下面），但得让人知道自己选的
 *  是一条已经下线的服务，而不是它又被启用了。 */
function presetOptionLabel(preset: PrintPreset, max = 16): string {
  const text = preset.content.replace(/\s+/g, ' ').trim()
  const short = text.length > max ? `${text.slice(0, max)}…` : text
  return preset.is_active === 0 ? `${short}（已停用）` : short
}

/** 筛选栏的打印服务下拉。前两项是「不过滤」和「什么都没归」，都不是某条预设的 id，
 *  所以值一律当字符串传 —— 'none' 这个哨兵值两边各写一份字面量，
 *  改一处漏一处不会报错，只会让「未归类」静默变成「全部订单」。 */
const presetOptions = computed(() => [
  { label: '全部打印服务', value: '' },
  { label: '未归类', value: ORDER_PRESET_FILTER_NONE },
  ...presets.value.map((preset) => ({
    label: presetOptionLabel(preset),
    value: String(preset.id),
  })),
])

/** 这一单被归到了哪条服务（下单选预设的也算，服务端用 COALESCE 合成同一个键）。
 *  null = 真没归。模板里判「要不要显示分组名」就看它。 */
function hasGroup(order: Order): boolean {
  return order.preset_group_id !== null && order.preset_group_id !== undefined
}

/** 「改分组」下拉里的选项。已经归过的那一条才给「取消归类」：
 *  没归过的单上显示这个，等于邀请人去取消一个不存在的东西。 */
function groupDropdownOptions(order: Order): DropdownOption[] {
  const options: DropdownOption[] = presets.value.map((preset) => ({
    label: presetOptionLabel(preset, 20),
    key: String(preset.id),
  }))
  if (hasGroup(order)) {
    options.push({ type: 'divider', key: 'group-divider' })
    options.push({ label: '取消归类', key: ORDER_PRESET_FILTER_NONE })
  }
  return options
}

const pageCount = computed(() => Math.max(1, Math.ceil(total.value / size.value)))

const poolSummary = computed(() => ({
  pool: orders.value.filter((order) => order.claimed_by === null).length,
  mine: orders.value.filter((order) => order.claimed_by === currentUserId.value).length,
  ready: orders.value.filter((order) => order.status === '可取件').length,
  // 未取件单独一格：超期归档那批纸还在店里。混进「可取件」会让柜台以为
  // 今天要交的件多了一堆；分开放才知道「该催几张、存货几张」。
  unclaimed: orders.value.filter((order) => order.status === '未取件').length,
  unpriced: orders.value.filter((order) => order.status === WAIT_PRICE).length,
}))

async function load(silent = false): Promise<void> {
  // 设备徽标搭这趟车刷新（后端带 30 秒缓存，多问不构成对打印机的压力）；
  // 内部吞错，联动相关的一切失败都不会影响订单列表本身。
  void loadPrinterStatus()
  if (!silent) loading.value = true
  // 本次请求的序号：回来时若已有更新的请求发出，就丢弃这份响应。
  // 轮询（10s）与用户操作触发的刷新会并发，先发的慢响应后到会覆盖新数据
  // （刚撤回的单"复活"、刚改的状态看似回退）。
  const mySeq = ++requestSeq
  try {
    const data = await staffOrderApi.list({
      page: page.value,
      size: size.value,
      status: status.value || undefined,
      scope: scope.value,
      // 空串一律转 undefined：服务端对空关键词会跳过那一段 WHERE，
      // 但把 '' 明明白白发过去，就是在说「我在按一个空模式搜」。
      q: keyword.value.trim() || undefined,
      preset: presetFilter.value || undefined,
      exclude_done: excludeDone.value ? '1' : undefined,
    })
    if (mySeq !== requestSeq) return
    total.value = data.total
    // 页码夹紧：筛选/删单之后 total 可能缩到当前页之外（第 3 页只剩 1 页的量），
    // 那时后端按 page=3 查出的是空列表，而分页器仍停在第 3 页 ——
    // 屏幕上会同时出现「空列表」「停在第 3 页」「空态写着没有订单」三件互相矛盾的事。
    // 退回最后一页重取一次（pageCount 已按新的 total 算过，所以只会再取一次）。
    if (page.value > pageCount.value) {
      page.value = pageCount.value
      void load(silent)
      return
    }
    // 数据回响：有单子的**状态**变了，就让页面上那几件装饰动一次。
    // 只比 status，不比整单 —— 改备注/改金额不是"有货进来了"。
    if (statusChanged(orders.value, data.orders)) pulseDecor()
    orders.value = data.orders
    loadFailures.value = 0
  } catch (error) {
    // 报错也只在「自己仍是最新请求」时提示：旧请求的失败盖在新数据之上，
    // 会让管理员以为刚刷出来的列表是坏的。
    if (mySeq === requestSeq) loadFailures.value += 1
    if (!silent && mySeq === requestSeq)
      message.error(error instanceof ApiError ? error.message : '订单读取失败')
  } finally {
    // loading / 转圈状态也只由最后一次请求收尾：被丢弃的旧响应提前灭掉它，
    // 会让列表在真正的新数据到达前先「亮一下」。
    if (mySeq === requestSeq) {
      loading.value = false
      // 搜索框的转圈跟着请求走：防抖等待期间转，请求一回来就停。
      keywordPending.value = false
    }
  }
}

/** 接单人本人（或默认管理员）可以释放、下载 —— 与后端判定保持一致。 */
function canRelease(order: Order): boolean {
  return (
    order.claimed_by !== null &&
    (isDefaultAdmin.value || order.claimed_by === currentUserId.value)
  )
}

function canDownload(order: Order): boolean {
  // 预设单没有文件，后端会回 400「这一单用的是预设服务，没有文件可下载」。
  // 按钮得跟着一起消失：它本来就和「释放」一个条件，天生会跟着亮起来，
  // 而一颗点了就弹错的按钮比没有按钮更糟（管理员会以为文件丢了）。
  return (
    !!order.filename &&
    order.claimed_by !== null &&
    (isDefaultAdmin.value || order.claimed_by === currentUserId.value)
  )
}

/** 改状态按钮点不动的原因；null 表示可以点。分支与后端 `api_update_status` 一一对应。 */
function statusBlockReason(order: Order): string | null {
  if (order.status === WAIT_PRICE) return '待计费 · 先填金额'
  if (!canReachOrder(order)) {
    // 未接单和「别人接的」是两回事：一个是还没轮到自己，一个是轮不到自己
    return order.claimed_by === null ? '尚未接单 · 接单后可改状态' : '已由他人接单 · 仅接单人可改'
  }
  return null
}

function canChangeStatus(order: Order): boolean {
  return statusBlockReason(order) === null
}

/** 这一单归不归自己管（是自己接的，或者自己是默认管理员）—— 管的是「按不按得动」。
 *  未接单时 `claimed_by` 是 null，而 `currentUserId` 是个数字，自然对不上。 */
function canReachOrder(order: Order): boolean {
  return isDefaultAdmin.value || order.claimed_by === currentUserId.value
}

/** 计费按钮点不动的原因；null 表示可以点。
 *  分三种而不是一句笼统的「不能计费」：按钮灰在那儿的时候，
 *  管理员得知道下一步该干什么 —— 是去接单，还是去找揽下这单的人。 */
function priceBlockReason(order: Order): string | null {
  if (order.status === DONE) return '已取件 · 金额不可修改'
  if (order.claimed_by === null) return '尚未接单 · 接单后可填金额'
  if (!canReachOrder(order)) return '已由他人接单 · 仅接单人可计费'
  return null
}

function canPrice(order: Order): boolean {
  return priceBlockReason(order) === null
}

/* ---------- 计费 ----------
 *  顺序是**先接单、后计费**：金额是按文件本身算出来的（几页、黑白还是彩色、
 *  单面还是双面），没接过单就没人打开过那份文件，只能对着文件名猜价钱。
 *  接单人就是看过文件的人，所以计费权限也只给接单人（默认管理员不受限）。
 *  这里的每一条都跟后端 `api_price_order` 的分支一一对应。 */

const priceOrder = ref<Order | null>(null)
const priceInput = ref('')
const pricing = ref(false)

/** 空输入不算错（用户刚开始输），填了东西才给格式提示 */
const priceError = computed(() =>
  priceInput.value.trim() === '' ? null : normalizePrice(priceInput.value) === null
    ? '金额格式无效 · 上限 99999.99 / 最多两位小数'
    : null,
)

function openPrice(order: Order): void {
  // 按钮已经置灰了，这里再挡一道：入口不止一处，少写一个就漏一个。
  // 提示直接用那边算好的原因，两句文案分叉的话，以后改一处就会对不上。
  const blocked = priceBlockReason(order)
  if (blocked) {
    message.warning(blocked)
    return
  }
  priceOrder.value = order
  if (order.price === null || order.price === undefined) {
    //    还没计过费：拿**预估价**当起点。
    //    这就是自动估价这件事唯一的落地点 —— 管理员仍然要自己看文件、
    //    自己按保存（改不改都行），但不用从空白框开始想「这单该收多少」。
    //    没有预估价（页数读不出、规则没开、预设单）就还是空的，让管理员自己填。
    priceInput.value = order.est_price === null || order.est_price === undefined
      ? ''
      : order.est_price.toFixed(2)
  } else {
    // 已有金额就带出来，方便微调（**不拿预估价覆盖它**：钱已经收过了）
    priceInput.value = order.price.toFixed(2)
  }
}

async function submitPrice(): Promise<void> {
  const order = priceOrder.value
  if (!order) return
  const amount = normalizePrice(priceInput.value)
  if (amount === null) {
    message.error('金额格式无效 · 例 3.50')
    return
  }
  pricing.value = true
  try {
    // 后端要的就是一个字符串（PRICE_RE 按十进制文本校验），
    // 不在前端转 Number —— 转一道就会出现 0.1+0.2 这种二进制浮点尾巴。
    await staffOrderApi.price(order.id, amount)
    message.success(
      order.price === null || order.price === undefined
        ? `单号 ${pickupCodeLabel(order.pickup_code)} · 已计费 ¥${Number(amount).toFixed(2)}`
        : `单号 ${pickupCodeLabel(order.pickup_code)} · 金额已改为 ¥${Number(amount).toFixed(2)}`,
    )
    priceOrder.value = null
    await load(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '计费未完成 · 稍后重试')
    // 409「刚被别人计过费了」这类要刷一下才看得到新金额
    await load(true)
  } finally {
    pricing.value = false
  }
}
async function claim(order: Order): Promise<void> {
  busyIds.value.add(order.id)
  try {
    await staffOrderApi.claim(order.id)
    message.success(`单号 ${pickupCodeLabel(order.pickup_code)} 已接单`)
    await load(true)
  } catch (error) {
    // 抢单失败（409）是正常竞争，如实把后端的话转给用户
    message.error(error instanceof ApiError ? error.message : '接单未完成 · 稍后重试')
    await load(true)
  } finally {
    busyIds.value.delete(order.id)
  }
}

async function release(order: Order): Promise<void> {
  busyIds.value.add(order.id)
  try {
    await staffOrderApi.release(order.id)
    message.success(`单号 ${pickupCodeLabel(order.pickup_code)} 已释放`)
    await load(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '释放未完成 · 稍后重试')
  } finally {
    busyIds.value.delete(order.id)
  }
}

async function changeStatus(order: Order, next: OrderStatus): Promise<void> {
  if (next === order.status) return
  busyIds.value.add(order.id)
  try {
    await staffOrderApi.setStatus(order.id, next)
    message.success(`单号 ${pickupCodeLabel(order.pickup_code)} · 状态更新为「${next}」`)
    await load(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '状态更新未完成 · 稍后重试')
  } finally {
    busyIds.value.delete(order.id)
  }
}

async function download(order: Order): Promise<void> {
  try {
    // 这里不传文件大小：列表接口的 Order 类型里没有 file_size（只有详情接口才回），
    // 所以走 client 里那条兜底超时；详情页那边才是按真实大小估的。
    // 也不传 fileId —— 不带它时后端给的是**第一份**（老链接的兼容口径），
    // 而这一颗按钮只出现在单文件单上（多文件那一种是下拉，见上面的列定义）。
    await staffOrderApi.download(order.id, orderFileLabel(order))
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '下载未完成 · 稍后重试')
  }
}

/** 下载某一单里的**指定那一份**（一单多文件时的下拉走这条路）。 */
async function downloadFile(
  order: Order,
  fileId: number,
  filename: string,
  sizeBytes?: number,
): Promise<void> {
  try {
    await staffOrderApi.download(order.id, filename, sizeBytes, fileId)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '下载未完成 · 稍后重试')
  }
}

/* ---------- 打印机下发 ----------
 *  「送文件」这一步交给系统：入队后后台线程串行发往打印机，
 *  真正送达由轮询看到的「打印中」状态戳表达。「可取件」仍然留给人工 ——
 *  卡纸、印坏都要人来看一眼。这里每条分支都跟后端 api_dispatch_print 对应。 */

/** 联动开了没有 = 启用中的打印机 ≥ 1 台（打印机是数据库实体，「打印选项」页管理）。
 *  查询失败就当没开 —— 静默而不是喊错：订单台不是设备管理页，
 *  为一颗按钮的缺席弹一个全局报错，比按钮本身还吵。 */
const printerStatuses = ref<PrinterStatus[]>([])
const printerEnabled = computed(() => printerStatuses.value.length > 0)

const printTarget = ref<Order | null>(null)

async function loadPrinterStatus(): Promise<void> {
  try {
    const resp = await staffOrderApi.printerStatus()
    printerStatuses.value = resp.printers
  } catch {
    printerStatuses.value = []
  }
}

/** 设备徽标：**每台一枚**（有两台就两枚并排）。三种面貌 ——
 *  在线 → 接单中（ok）；打印机自报不接受任务 → 暂停接单（warn）；
 *  问不到 → 未连接（warn）。printer-state-reasons 是打印机自己的行话
 *  （media-empty 之类），进 tooltip 不进徽标。 */
const printerBadges = computed(() => {
  const first = (value: string | string[] | undefined): string | undefined =>
    Array.isArray(value) ? value[0] : value
  return printerStatuses.value.map((status) => {
    const state = status.state
    if (!state) {
      return { id: status.id, tone: 'warn' as const, label: `${status.name} · 未连接`, title: status.error ?? undefined }
    }
    const model = first(state['printer-make-and-model']) ?? first(state['printer-name'])
    const reasons = state['printer-state-reasons']
    const reasonText = Array.isArray(reasons)
      ? reasons.filter((r) => r !== 'none').join(' / ')
      : reasons && reasons !== 'none' ? reasons : undefined
    if (state['printer-is-accepting-jobs'] === false) {
      return {
        id: status.id,
        tone: 'warn' as const,
        label: `${status.name} · 暂停接单`,
        title: [model, reasonText && `原因：${reasonText}`].filter(Boolean).join(' · ') || undefined,
      }
    }
    return {
      id: status.id,
      tone: 'ok' as const,
      label: `${status.name} · 接单中`,
      title: [model, reasonText && `提示：${reasonText}`].filter(Boolean).join(' · ') || undefined,
    }
  })
})

/** 下发按钮出现的条件。与后端一致：待打印/打印中、归自己管。
 *  预设单没有文件可发，按钮缺席（后端那条 400 是给脚本和缓存页面的兜底）；
 *  v24 前的老单 files 为空但 file_path 还在，照样能发 —— 用「不是预设单」判，
 *  而不是只看 file_count。 */
function canPrint(order: Order): boolean {
  const isPreset = !!order.preset_content
  const hasFiles = (order.file_count ?? 0) > 0
  return (
    printerEnabled.value &&
    canReachOrder(order) &&
    (order.status === '待打印' || order.status === '打印中') &&
    (hasFiles || (!isPreset && !!order.filename))
  )
}

/** 「下发打印」的主推态：还没发过、且正停在待打印 —— 这是柜台下一步最该点的按钮。
 *  宽屏表格、窄屏卡片的 type 与 .btn-accent-ink 挂载读同一个判定，
 *  两套渲染必须给同一个答案（宽屏黄、窄屏黑的那种分叉看着像抽风）。 */
function printIsPrimary(order: Order): boolean {
  return order.status === '待打印' && !order.print_sent_time
}

function openPrint(order: Order): void {
  // 与 openPrice 同一个挡法：入口不止一处，条件在这里再判一道。
  if (!printerEnabled.value) return
  printTarget.value = order
}

/** 弹窗派发完（成功入队或被后端拒绝后刷新事实）——列表总要拉一次新的。 */
async function onPrintDispatched(): Promise<void> {
  printTarget.value = null
  await load(true)
}

function statusButton(order: Order) {
  return h(
    NDropdown,
    {
      options: statusDropdownOptions,
      trigger: 'click',
      disabled: !canChangeStatus(order),
      onSelect: (key: string) => void changeStatus(order, key as OrderStatus),
    },
    {
      default: () =>
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            disabled: !canChangeStatus(order),
            // 灰着的时候也要说清差在哪一步：待计费的单也能走到岔路上来
            // （自己刚接、还没填金额）
            title: statusBlockReason(order) ?? undefined,
          },
          { default: () => '改状态' },
        ),
    },
  )
}

const columns = computed<DataTableColumns<Order>>(() => [
  {
    // 展开列：只有**多份文件**的行才有箭头。
    //   为什么单独一列而不是把展开塞进订单列：Naive 的展开内容要挂在
    //   `type: 'expand'` 这一列上，而且这一列会把内容渲染成整行宽（跨所有列）——
    //   放在最前，展开区才是「这一行的续」，而不是被挤在 156px 的订单格里。
    //   单份的行 `expandable` 返回 false，连箭头都不出现，不占视觉。
    type: 'expand',
    width: 26,
    expandable: (row) => (row.file_count ?? 0) > 1,
    renderExpand: (row) => renderOrderFiles(row),
  },
  {
    // 订单：文件名（详情入口）+ 单号 + 内部编号 + 时间，三行压成两行。
    //
    // 单号原本单独占一列（78px）。合并进来是因为那一列除了 5 个数字什么也没有，
    // 而**横向预算最紧的就是这几列** —— 合并之后整表窄了 76px，
    // 1440 的笔记本上不用再左右拖。信息一个字都没少：
    // 单号挪到第二行行首、加粗提色（它现在是用户面前唯一的标识，仍是这一格里
    // 最该被读到的东西），内部编号和时间跟在同一行后面。
    title: '订单',
    key: 'id',
    // 156 → 146：九列在 1440 视口里总宽要 ≤ 可用宽，多出来的 10px 给的是
    // 「拿错就会出事」的规格列（见 spec 列注释）。文件名本来就是 truncate + title。
    width: 146,
    render: (row) => {
      const names = orderFileNames(row)
      //    一单多文件（2026-09-28 起的批量打印）：**逐份列出来**，让这一行自己变高。
      //    只显示「第一份 等 3 份文件」的话，管理员核对实物时永远不知道另外两份
      //    叫什么 —— 而那正是他要找的东西。超过 3 份时后两行折成一句「另有 N 份」，
      //    再多的去详情页看（列表一行撑太高会把整页的节奏毁掉）。
      const shown = names.slice(0, 3)
      return h('div', { class: 'min-w-0' }, [
        // 第一行：文件名（详情入口）+ 来源标记。
        //
        // 文件名本来就要 truncate（长中文文件名放进 156px 必然要截），所以让它
        // `min-w-0 flex-1` 去占剩下的位置，来源标记 `shrink-0` 钉在右边 ——
        // 反过来的话，文件名会把它挤出可视区，而「这单是从 QQ 来的」正是这一行
        // 最需要一眼看到的东西。
        // 标签走 orderFileLabel：预设单的 filename 是空串，直接渲染就是一列点不动的空气。
        h('div', { class: 'flex min-w-0 items-center gap-1.5' }, [
          h(
            RouterLink,
            {
              to: `/staff/orders/${row.id}`,
              class: 'min-w-0 flex-1 truncate text-sm font-semibold hover:underline',
              title: row.preset_content
                ? `${row.preset_content} · 查看详情`
                // 多份的单：详情入口的悬停提示里带上**逐份参数**（「2 份 ·
                // 第1份 A4 70g · 黑白 · 2 份 / 第2份 相纸 · 彩色 · 1 份」）——
                // 打印员先从这一行判断该不该点进去，参数就写在他要看的地方。
                : [
                    names.join('\n') || orderFileLabel(row),
                    (row.file_count ?? 0) > 1 ? orderFileParamSummary(row) : '',
                    '查看详情',
                  ].filter(Boolean).join('\n'),
            },
            { default: () => shown[0] ?? orderFileLabel(row) },
          ),
          //    来源只对**机器人下的单**标一个短标签：网页端是这个系统的默认入口，
          //    每行都挂一个「网页端」等于给所有人加噪音 —— 这里要的是
          //    「扫一眼发现哪几单不是学生自己在网页上下的」。
          //    标签用「QQ」两个字而不是「QQ 机器人」：156px 的一格里，多两个字
          //    就意味着文件名少显示两个字。
          //    **判据与窄屏卡片同一口径**（isBotOrder）：这里曾经无条件渲染，
          //    于是宽屏上每一单都被标成「QQ」—— 而它正是用来区分来源的那一格。
          isBotOrder(row)
            ? (h(
              'span',
              {
                class: 'shrink-0 border px-1 text-2xs whitespace-nowrap',
                style: 'color: var(--secondary); border-color: var(--accent-tint-border)',
                title: `来源 · ${ORDER_SOURCE_LABELS[ORDER_SOURCE_BOT]}`,
              },
              [ORDER_SOURCE_BOT_LABEL_SHORT],
            ) as never)
            : null,
        ]),
        // 第二行起：同一单里**其余**的文件（一单就一份时这一块是空的）。
        // title 里带上这一份自己的参数：这一列只有 156px，参数写进正文会把文件名
        // 挤没；但「这一单有几份、每份什么参数」正是打印员对着实物核对时要的答案，
        // 所以走悬停 —— 一行文字既不撑破列宽，也不丢信息。
        ...shown.slice(1).map((name, offset) => {
          const file = (row.files ?? [])[offset + 1]
          return h('div', {
            class: 'truncate pl-0.5 text-xs text-ink-2',
            title: file ? fileParamLabel(row, file, offset + 1) : name,
          }, name)
        }),
        // 多份的单：一颗「N 份明细」按钮，点开就是这一行的逐份参数与下载。
        //   以前这里写的是「另有 N 份 · 详见订单」，等于告诉人「去别处看」——
        //   而管理员此刻要的就是**在这儿**看。按钮与左侧箭头同一个开关
        //   （expandedKeys），两个入口、一份状态。
        (row.file_count ?? 0) > 1
          ? h(
            'button',
            {
              type: 'button',
              class: 'mt-0.5 inline-flex w-fit items-center gap-0.5 text-2xs text-ink-3 hover:text-ink-1',
              'aria-expanded': expandedKeys.value.includes(row.id) ? 'true' : 'false',
              'aria-label': expandedKeys.value.includes(row.id)
                ? '收起这一单的文件明细'
                : `展开 ${row.file_count} 个文件的参数与下载`,
              title: '展开逐份参数与下载',
              onClick: () => toggleExpand(row),
            },
            [
              //    「个文件」而不是「份明细」：右边「规格」列里的「份」是**打印份数**，
              //    两个量在相邻两格里都叫「份」，打印员会拿错纸。
              expandedKeys.value.includes(row.id) ? '收起明细' : `${row.file_count} 个文件`,
              h(ChevronDown as never, {
                size: 12,
                class: expandedKeys.value.includes(row.id)
                  ? 'rotate-180 transition-transform duration-[var(--motion-dur-fast)]'
                  : 'transition-transform duration-[var(--motion-dur-fast)]',
              }),
            ],
          )
          : null,
        // 单号（用户面前唯一的标识）+ 内部编号与时间。
        //    ⚠️ 单号必须 `shrink-0`：它是这一格里唯一**不能**折行的东西 ——
        //    放在 flex 里不锁住的话，末尾那个 truncate 的兄弟会把它挤到换行，
        //    屏幕上就成了「362 换行 7」这种被劈开的号（本机实测过一次，
        //    而柜台照着念的正是这串数字）。宽度不够时该截断的是右边那句。
        h('div', { class: 'flex min-w-0 items-center gap-1.5' }, [
          h('span', { class: 'tnum shrink-0 text-xs font-bold tracking-wider text-ink-2' },
            pickupCodeLabel(row.pickup_code)),
          h('span', { class: 'truncate text-2xs text-ink-3' },
            `#${row.id} · ${shortTime(row.create_time)}`),
        ]),
      ])
    },
  },
  {
    title: '下单人',
    key: 'owner_nickname',
    // 从 150 收到 124：昵称 / 宿舍 / 联系方式三层本来都是 truncate + title，
    // 少掉的宽度只影响同时能看几个字，不影响「看不看得到」——全文悬停仍有。
    width: 110,
    render: (row) =>
      h('div', { class: 'min-w-0' }, [
        h('div', { class: 'truncate text-sm' }, row.owner_nickname ?? '（账号已注销）'),
        h('div', { class: 'truncate text-xs text-ink-3' }, row.owner_dorm ?? '—'),
        // 联系方式：名字和宿舍都定位不到人（宿舍楼里几十号人，
        // 而昵称本来就是自填的），出事了得有个能直接喊到人的号码。
        h(
          'div',
          {
            class: 'truncate text-2xs text-ink-3',
            title: contactLabel(row.owner_contact_type, row.owner_contact),
          },
          contactLabel(row.owner_contact_type, row.owner_contact),
        ),
        // 「需人工通知」只在取件那一步有意义，所以它和联系方式同列。
        needsManualNotify(row)
          ? h(
              'span',
              {
                class:
                  'mt-1 inline-flex items-center border px-1.5 py-[1px] text-xs font-bold whitespace-nowrap',
                style: NOTIFY_BADGE_STYLE,
                title: '无可用邮箱（填的是微信或未填）· 取件邮件发不出去，需手动联系',
              },
              '需人工通知',
            )
          : null,
      ]),
  },
  {
    // 规格两行，但两行不再等价：第一行是「拿错就会出事」的两项（几份、单双面），
    // 第二行才是颜色和纸张。
    //
    // 原来的写法把份数塞在第二行末尾、11px 小字，扫视一整屏订单时整行略过去
    // 是常事 —— 而拿错份数比拿错文件更难收拾，纸已经过机了。所以份数做成
    // .spec-chip 的牌子，单双面提到加粗 13px。
    // 份数用 copiesLabel 而不是 `copies ?? 1`：本次升级前的老订单是 null，
    // 显示成「1 份」等于替它们编了一个没人记得的数字。
    title: '规格',
    key: 'spec',
    // 116：这一格里最长的一线组合是「未记录」牌 + 「双面」（42+16 牌子内边距 + 6 间距 + 28 字）
    // = 92 内容宽，加上单元格左右 12×2 内边距刚好放下。
    // 之前是 102，于是「单面/双面」被裁成「单…」「双…」—— 而这一格是拿错就会出事的字段，
    // 不该靠悬停补救。第二行（颜色·纸名）超了仍然 truncate + title。
    width: 116,
    render: (row) =>
      h('div', { class: 'min-w-0' }, [
        h('div', { class: 'flex min-w-0 items-center gap-1.5' }, [
          h('span', { class: 'spec-chip tnum shrink-0' }, copiesLabel(row.copies)),
          h(
            'span',
            // truncate + title：宽度给够了才留 truncate 当兜底（更长的档位名、更窄的屏幕），
            // 但兜底必须能读回来 —— 备注列与打印服务列都是这个写法，这一格之前漏了 title。
            { class: 'truncate text-sm font-semibold', title: row.duplex ? DUPLEX_LABELS[row.duplex] : '单面' },
            // DUPLEX_LABELS 认 'mixed'（各份不同）：混合单不能用「双面」替它顶上
            // （那是在替这一单瞎猜）。
            row.duplex ? DUPLEX_LABELS[row.duplex] : '单面',
          ),
        ]),
        h(
          'div',
          {
            class: 'mt-0.5 truncate text-xs text-ink-3',
            // 多份的单：悬停给出**逐份参数**（列宽放不下，正文只留颜色与纸张）。
            // 单份的单仍然只悬停纸张备注，保持原来的读法。
            title: [
              (row.file_count ?? 0) > 1
                ? `${row.file_count} 份 · ${orderFileParamSummary(row)}`
                : '',
              row.paper_remark ?? '',
            ].filter(Boolean).join('\n') || undefined,
          },
          `${row.color_type ? COLOR_TYPE_LABEL[row.color_type] : '黑白'} · ${paperLabel(row.paper_name)}`,
        ),
      ]),
  },
  {
    // 打印服务。两种单在这一列碰头，显示的文案却不一样：
    //  · 下单时就选了预设的单（preset_id 有值）显示 preset_content ——
    //    那是**下单那一刻的快照**，学生当初选的就是这句话；
    //  · 事后被管理员归进来的单（没选预设、自己传了同一份表）显示
    //    preset_group_content —— 那是这条预设的**现值**。
    // 两者混用会让预设改名后这一列的显示来回跳，所以按 preset_id 分流。
    //
    // 右边那颗图标按钮就是「把自传文件的单归进某个预设集合」的入口，
    // 对所有管理员开放（后端同一个口径：它只改一个展示用的分组，
    // 不碰金额、不碰状态）。
    title: '打印服务',
    key: 'preset',
    // 104：正文本来就是 truncate + title（预设是一整句话，再宽也放不下），
    // 少掉的宽度只影响同时能看几个字，不影响「看不看得到」。
    width: 104,
    render: (row) => {
      const label =
        row.preset_id !== null && row.preset_id !== undefined
          ? (row.preset_content ?? row.preset_group_content ?? null)
          : (row.preset_group_content ?? null)
      const noPresets = presets.value.length === 0
      // 名单是空的（或没读到）就**不出这颗归类按钮**：没有可归的目标，
      // 而一行一个禁用按钮还会把「这里没东西」念成「这里出错了」。
      // 已归类过的单例外 —— 它需要这颗按钮来取消归类。
      const showGroupButton = !noPresets || hasGroup(row)
      return h('div', { class: 'flex min-w-0 items-center gap-1' }, [
        label
          ? h('span', { class: 'truncate text-xs opacity-80', title: label }, label)
          : h('span', { class: 'text-xs opacity-40' }, '—'),
        ...(showGroupButton
          ? [h(
              NDropdown,
              {
                options: groupDropdownOptions(row),
                trigger: 'click',
                disabled: busyIds.value.has(row.id) || noPresets,
                onSelect: (key: string) => void setGroup(row, key),
              },
              {
                // #trigger（这里是 default 插槽）**必须恰好一个子节点** ——
                // 把 v-if 塞进来，条件不成立时插槽为空，Naive UI 会当面抛
                // slot[trigger] should have exactly one child。要条件渲染就把
                // v-if 提到 NDropdown 本身上。
                default: () =>
                  h(
                    NButton,
                    {
                      size: 'tiny',
                      quaternary: true,
                      // primary 态的黄图标修正，见 base.css 的 .btn-accent-ink。
                      class: hasGroup(row) ? 'btn-accent-ink !h-7 !w-7 !p-0' : '!h-7 !w-7 !p-0',
                      type: hasGroup(row) ? 'primary' : 'default',
                      disabled: busyIds.value.has(row.id) || noPresets,
                      // 「打印服务」这一页在导航里叫「打印选项」，指错了地方就找不到。
                      title: noPresets
                        ? '还没有可归入的打印服务 · 到「打印选项」页添加'
                        : hasGroup(row)
                          ? '改分组 / 取消归类'
                          : '归入某条打印服务后 · 可按服务筛选查看',
                    },
                    { icon: () => h(FolderPlus, { size: 13 }) },
                  ),
              },
            )]
          : []),
      ])
    },
  },
  {
    title: '备注',
    key: 'remark',
    // 从 100 收到 92：备注里有价值的是「只打第 3 页」这类短要求，
    // 长句子本来就靠 title 看全文。**这一列只显示学生自己写的话** ——
    // 系统曾经往里面塞过「通过 QQ 机器人下单」，那已经被搬到 source 字段了。
    width: 92,
    // 备注是学生写的要求（「只打第 3 页」「A4 双面」）。之前这一列压根不存在，
    // 于是管理员只能挨个点开文件才发现要求写在了备注里。
    // 空备注显示一个淡淡的「—」而不是空白：空白会让人怀疑是没渲染出来。
    render: (row) =>
      row.remark
        ? h('span', { class: 'block truncate text-xs opacity-80', title: row.remark }, row.remark)
        : h('span', { class: 'text-xs opacity-40' }, '—'),
  },
  {
    title: '状态',
    key: 'status',
    // 「待计费」是最长的状态名（3 个字 + 标签内边距），88 够；从 92 收 4px。
    width: 84,
    render: (row) => {
      const tag = h(StatusTag, { status: row.status, size: 'sm' })
      if (!row.print_error) return tag
      // 下发失败必须**看得见**，不能只藏在按钮的 title 里（触摸端连 hover 都没有，
      // 撤回按钮那次的教训）。行上给一句短的，完整原因在下发弹窗里展开。
      return h('div', { class: 'min-w-0' }, [
        tag,
        h(
          'span',
          {
            class: 'mt-0.5 block truncate text-2xs',
            style: 'color: var(--warn)',
            title: row.print_error,
          },
          '下发失败',
        ),
      ])
    },
  },
  {
    title: '费用',
    key: 'price',
    // 108 → 102：金额这一格最宽的也就是「¥6.00 + 一行预估价」，102 − 24 内边距够。
    width: 102,
    // 未计费时金额是 null 而不是 0（老库遗留订单也走这条路）——
    // 显示成「￥0.00」会让人以为这单免费。
    render: (row) => {
      const unpriced = row.price === null || row.price === undefined
      if (!unpriced) return h('span', { class: 'tnum text-sm font-bold' }, priceLabel(row.price))
      // 未计费：旁边挂一小段危险斜纹。
      // 斜纹是「这块有约束 / 待处理」的记号，**不铺在文字下面** ——
      // 纹理压在文字上会让笔画与纹理混同（WCAG F83 型失败），所以只作为独立的色标。
      // 文字色从原来的 opacity-50（等效对比度约 2.6:1）提到三级文字色（4.86:1）：
      // 「未计费」是要读的状态，不是装饰。
      const lines = [
        h('span', { class: 'flex items-center gap-1.5' }, [
          h('span', { class: 'hazard h-3 w-2 shrink-0', 'aria-hidden': 'true' }),
          h('span', { class: 'text-xs text-ink-3' }, priceLabel(row.price)),
        ]),
      ]
      //    预估价：**只是给学生看的参考**，最终金额由接单人自己确认。
      //    所以它挂在一个很轻的第三行上，而且必须带「预估」两个字 ——
      //    不带的话，管理员会把一个还没被任何人看过的数字当成已经定好的价，
      //    而这一列里两者长得一模一样（用户实测那个 bug 就是这么来的）。
      //    「计费」那颗按钮点开时会拿它预填，这才是它的用处：给个起点。
      if (row.est_price !== null && row.est_price !== undefined) {
        lines.push(h('span', {
          class: 'tnum text-2xs text-ink-3',
          title: row.est_pages ? `按下单时的 ${row.est_pages} 页估算 · 以接单人确认金额为准` : '下单时的估算 · 以接单人确认金额为准',
        }, `预估 ${priceLabel(row.est_price)}`))
      }
      return h('div', { class: 'min-w-0' }, lines)
    },
  },
  {
    title: '接单人',
    key: 'claimer_nickname',
    // 96：这一格最长的是拉丁昵称（superadmin 这类），72 时整列会**在词中间断行**
    // （看成 superad / min）。注释里写着「truncate + title」但代码没有 —— 补上，
    // 短名照常看得见，长名一行截断且悬停读得回全名。
    width: 96,
    render: (row) =>
      h(
        'span',
        {
          class: 'block truncate text-xs',
          title: row.claimer_nickname ?? undefined,
        },
        row.claimer_nickname ?? h('span', { class: 'text-ink-3' }, '未接单'),
      ),
  },
  {
    title: '操作',
    key: 'actions',
    // 从 264 收到 208，并把原来的「详情」列（34px）并了进来：
    // 那一列只有一个图标按钮，单独占一列花的是全表的横向预算。
    // 详情排在这排按钮的**最后**（它是「看」，前面几个是「改」）：
    // 原先分开列的理由是「怕管理员急着点接单时点进详情」，
    // 现在它离接单最远、又带着 title，误点风险比省下的 34px 更值得。
    // `fixed: 'right'`：1366 这类窄屏上表格仍会内层横滚，
    // 固定住这一列，接单/计费/改状态永远贴在右边够得着。
    width: 196,
    fixed: 'right',
    render: (row) =>
      h('div', { class: 'flex flex-wrap items-center gap-1' }, [
        row.claimed_by === null
          ? h(
              NButton,
              {
                size: 'tiny',
                type: 'primary',
                loading: busyIds.value.has(row.id),
                onClick: () => void claim(row),
              },
              { default: () => '接单' },
            )
          : null,
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            type: row.price === null || row.price === undefined ? 'primary' : 'default',
            // primary 态没有黄底可铺，Naive 会把文字染成荧光黄（浅底 ~1.1:1），
            // 类修正见 base.css 的 .btn-accent-ink（三处 quaternary primary 共用）。
            class: row.price === null || row.price === undefined ? 'btn-accent-ink' : undefined,
            loading: busyIds.value.has(row.id) && !priceOrder.value,
            disabled: !canPrice(row),
            // 灰着的原因直接写在按钮上：否则管理员只看到一颗按不动的按钮，
            // 不知道是得先接单、还是该去找揽下这单的人。
            title: priceBlockReason(row) ?? undefined,
            onClick: () => openPrice(row),
          },
          { default: () => (row.price === null || row.price === undefined ? '计费' : '改价') },
        ),
        canChangeStatus(row) ? statusButton(row) : null,
        // 改参数：已取件的单没有「改对」的余地（纸在对方手上），不出现这颗按钮。
        row.status === '已取件'
          ? null
          : h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                title: '改打印参数（会重算预估价并留痕）',
                onClick: () => void openParams(row),
              },
              { default: () => '改参数' },
            ),
        // 下发打印：文件直接送进内网打印机（联动未配置时不出现这颗按钮）。
        // 打印中且已发过的单是「重新下发」——文案先打一次预防针，
        // 点开后的弹窗会把「会整单重打」再说一遍。
        canPrint(row)
          ? h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                type: printIsPrimary(row) ? 'primary' : 'default',
                // primary 态的文字色修正，见 base.css 的 .btn-accent-ink。
                class: printIsPrimary(row) ? 'btn-accent-ink' : undefined,
                title: row.print_sent_time
                  ? '重新下发到打印机（整单会重打一遍）'
                  : '发送到打印机（逐份带参数）',
                onClick: () => openPrint(row),
              },
              {
                default: () =>
                  row.print_sent_time && !(row.print_error ?? '').trim() ? '重新下发' : '下发打印',
              },
            )
          : null,
        canRelease(row)
          ? h(
              NButton,
              {
                size: 'tiny',
                quaternary: true,
                disabled: busyIds.value.has(row.id),
                onClick: () => void release(row),
              },
              { default: () => '释放' },
            )
          : null,
        //    一单多文件时把「下载」做成一个下拉：**一份一条**。
        //    只给一颗按钮的话，管理员点了拿到的是第一份，而他要的可能是第三份 ——
        //    而文件名的清单在详情页里，为了下一份文件专门跳一趟不值当。
        //    单文件（绝大多数单）仍然是一颗直点的按钮，不多一次点击。
        canDownload(row)
          ? (row.file_count ?? 0) > 1
            ? h(
                NDropdown,
                {
                  options: (row.files ?? []).map((file, index) => ({
                    label: `第 ${index + 1} 份 · ${file.filename}`,
                    key: String(file.id),
                  })),
                  trigger: 'click',
                  onSelect: (key: string) => {
                    const file = (row.files ?? []).find((item) => String(item.id) === key)
                    if (file) void downloadFile(row, file.id, file.filename, file.size ?? undefined)
                  },
                },
                {
                  default: () =>
                    h(
                      NButton,
                      {
                        size: 'tiny',
                        quaternary: true,
                        class: '!h-7 !w-7 !p-0',
                        title: `下载文件（共 ${row.file_count} 份，点开选一份）`,
                      },
                      { icon: () => h(Download, { size: 13 }) },
                    ),
                },
              )
            : h(
                NButton,
                {
                  size: 'tiny',
                  quaternary: true,
                  class: '!h-7 !w-7 !p-0',
                  title: '下载文件',
                  onClick: () => void download(row),
                },
                { icon: () => h(Download, { size: 13 }) },
              )
          : null,
        // 详情入口。文件名也是入口（见「订单」那一列），这里再给一颗图标按钮，
        // 别指望所有人都会去点标题。放在最后：它是「看」，前面几个是「改」。
        h(
          NButton,
          {
            size: 'tiny',
            quaternary: true,
            class: '!h-7 !w-7 !p-0',
            title: '详情与操作记录',
            onClick: () => openDetail(row),
          },
          { icon: () => h(Info, { size: 13 }) },
        ),
      ]),
  },
])

/* 分页与筛选：不用 watcher 串联，一律由交互事件显式触发，
 * 保证一次点击只发一次请求（watch 链很容易在"重置页码"时双发）。 */
function onPageChange(next: number): void {
  page.value = next
  // 换页时把展开状态收起来：上一页那几行的 key 已经不在这张表里了，
  // 留着只会在回来时「随机有几行是开的」，而管理员并不记得自己开过。
  expandedKeys.value = []
  void load()
}

function onPageSizeChange(next: number): void {
  size.value = next
  page.value = 1
  expandedKeys.value = []
  void load()
}

function onFilterChange(): void {
  page.value = 1
  expandedKeys.value = []
  void load()
}

/** 关键词框的输入回调。只负责重新计时，真正的请求在防抖到点后发出。 */
function onKeywordInput(): void {
  keywordPending.value = true
  if (keywordTimer !== null) clearTimeout(keywordTimer)
  keywordTimer = setTimeout(() => {
    keywordTimer = null
    onFilterChange()
  }, KEYWORD_DEBOUNCE_MS)
}

/** 回车立即搜，不等防抖那 300ms：敲完一串学号再按回车就是一个「现在就查」的
 *  动作，再等一瞬反而像卡了一下。 */
function onKeywordEnter(): void {
  if (keywordTimer !== null) {
    clearTimeout(keywordTimer)
    keywordTimer = null
  }
  onFilterChange()
}

/** 状态筛选。多一道把手：选了「已取件」而「隐藏已取件」还开着时列表必然为空，
 *  后端把两条条件按交集处理是对的（隐藏不该反过来盖掉状态筛选），
 *  但那会让界面看上去像数据丢了。替用户把开关关掉 —— 开关就摆在旁边，
 *  他看得见它动了，比时着列表发懵强。 */
function onStatusChange(value: string): void {
  status.value = value
  if (value === DONE) excludeDone.value = false
  onFilterChange()
}

function onExcludeDoneChange(value: boolean): void {
  excludeDone.value = value
  onFilterChange()
}

/** 这一屏上到底有几个筛子开着？决定空列表要不要给「清除筛选」。
 *
 *  跟各自的**默认值**比，不是跟「空」比 —— 这几个控件的默认值本身就不是空
 *  （scope 是 pool、隐藏已取件是开），只有跟默认值比才知道用户到底动没动过。 */
const hasFilter = computed(
  () =>
    keyword.value.trim() !== '' ||
    presetFilter.value !== '' ||
    status.value !== '' ||
    scope.value !== 'pool' ||
    !excludeDone.value,
)

const emptyText = computed(() =>
  hasFilter.value
    ? '无匹配结果 · 调整筛选条件'
    : scope.value === 'pool'
      ? '待接单池为空 · 新单提交后在此列示'
      : '无订单记录',
)

/** 空态第二行。只在**真的开着筛子**时才给「去调筛选」这个动作 ——
 *  没筛子的时候指着一个不存在的条件说「调整筛选」是假话。 */
const emptyHint = computed(() => (hasFilter.value ? '清除筛选条件可恢复默认视角' : undefined))

/** 清掉这一屏所有筛子，回到「待接单池 + 隐藏已取件」的默认视角。 */
function resetFilters(): void {
  if (keywordTimer !== null) {
    clearTimeout(keywordTimer)
    keywordTimer = null
  }
  keyword.value = ''
  presetFilter.value = ''
  status.value = ''
  scope.value = 'pool'
  excludeDone.value = true
  onFilterChange()
}

/** 拿打印服务名单。它只服务两个下拉框（筛选、归类），拿不到时这两个框空着
 *  就是全部影响 —— 接单、计费、改状态、下载都不依赖它，所以这里不弹错误、
 *  也不把整页拦下来。真拿不到的话管理器打开下拉时会看到空名单，
 *  比一进页面就被一个红条拦住好。 */
async function loadPresets(): Promise<void> {
  try {
    const data = await staffPrintOptionsApi.presets()
    presets.value = data.presets
  } catch {
    presets.value = []
  }
}

/** 把这一单归入某条打印服务，或者（传 'none'）取消归类。
 *
 *  key 是下拉框给的字符串：预设 id 是数字，'none' 是个哨兵 —— 不在前端
 *  自己转一遍再发，因为「取消归类」到底用什么值表示是后端的约定。 */
async function setGroup(order: Order, key: string): Promise<void> {
  const target = key === ORDER_PRESET_FILTER_NONE ? null : Number(key)
  busyIds.value.add(order.id)
  try {
    // 后端已经把三种结果（已归入 / 已取消 / 本来就在这一组里）各自写好了一句话，
    // 直接用它的 —— 在前端再编一句就可能跟服务端的口径对不上。
    const res = await staffOrderApi.setPresetGroup(order.id, target)
    message.success(res.msg)
    await load(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '归类未生效 · 稍后重试')
    // 404「这条打印服务不存在（可能刚被删掉）」这类要重新拿一份名单，
    // 否则那个已消失的选项会一直赖在下拉框里。
    await loadPresets()
  } finally {
    busyIds.value.delete(order.id)
  }
}

/** 取件核对窗口交了一单。不用等下一次轮询：柜台这边刚把纸递出去，
 *  屏幕上那一行还写着「可取件」的话，下一个人来取件时很容易看错行。 */
function onPickupDone(): void {
  void load(true)
}

/* 自动刷新：页面不可见时暂停，避免后台标签页空转 */
const visibility = useDocumentVisibility()
const { pause, resume } = useIntervalFn(() => void load(true), AUTO_REFRESH_MS, { immediate: false })

watch(visibility, (state) => {
  if (state === 'visible' && autoRefresh.value) {
    resume()
    void load(true)
  } else {
    pause()
  }
})

watch(autoRefresh, (enabled) => {
  if (enabled && visibility.value === 'visible') {
    resume()
    void load(true)
  } else {
    pause()
  }
})

onMounted(async () => {
  // 两份清单并行取：打印服务名单不是首屏必要数据，串行等它只会
  // 把订单列表的出来时间往后拖。打印机联动开关与设备徽标搭 load()
  // 那趟车（见 load 开头），这里不再单独发一次。
  await Promise.all([load(), loadPresets()])
  // 挂载时页面可能藏在后台标签页（中键/Ctrl+点开、会话恢复）：
  // 可见性没确认就 resume，10 秒轮询会在后台一直空转 ——
  // 上面那条 visibility watch 只在「变化」时接管，挂载这一刻得自己判。
  if (autoRefresh.value && visibility.value === 'visible') resume()
})

// 防抖计时器必须随组件一起收掉：否则离开这一页之后它到点还会发一次
// 请求，而那些请求属于一个已经不存在的页面（自动刷新用的是 useIntervalFn，
// 它自己会随作用域停，这个裸 setTimeout 不会）。
onBeforeUnmount(() => {
  if (keywordTimer !== null) clearTimeout(keywordTimer)
})
</script>

<template>
  <div class="mx-auto max-w-[1400px]">
    <PageHeader
      title="订单台"
      subtitle="接单后即可改状态、下载文件"
      :channel="loadFailures >= 2 ? 'alarm' : 'live'"
    >
      <template #actions>
        <!-- 设备徽标：**每台一枚**（有两台就两枚并排），联动一台都没配时整组不存在。
             读数语言与旁边的「自动刷新 10s」同款；色只分两档 —— ok 接单中、
             warn 未连接/暂停接单，出错的原因进 tooltip，不占这排宽度。 -->
        <span
          v-for="badge in printerBadges"
          :key="badge.id"
          class="flex items-center gap-1.5"
          :title="badge.title"
        >
          <Printer :size="14" :style="{ color: badge.tone === 'ok' ? 'var(--ok)' : 'var(--warn)' }" />
          <span
            class="tech-label tech-label--cn text-xs"
            :style="{ color: badge.tone === 'ok' ? 'var(--ok)' : 'var(--warn)' }"
          >
            {{ badge.label }}
          </span>
        </span>
        <!-- 取件核对是柜台最常用的那个动作，所以它是主按钮（这一排里唯一的实心按钮）。
             它是个弹窗而不是路由页：交件时手不能离开这一屏，跳走再跳回来会把
             后面的列表翻页和筛选全部重置掉。 -->
        <NButton size="small" type="primary" class="!font-bold" @click="pickupOpen = true">
          <template #icon><ScanLine :size="15" /></template>
          取件核对
        </NButton>
        <span class="flex items-center gap-2">
          <NSwitch :round="false" v-model:value="autoRefresh" size="small" aria-label="自动刷新" />
          <span class="tech-label text-ink-3 tech-label--cn text-xs">自动刷新 10s</span>
        </span>
        <NButton size="small" quaternary :loading="loading" @click="load()">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <div class="motion-stagger mb-4 grid grid-cols-2 gap-3 sm:grid-cols-6">
      <StatCard label="本页订单" :value="orders.length" :icon="Package" />
      <StatCard label="本页待接单" :value="poolSummary.pool" accent />
      <StatCard label="本页待计费" :value="poolSummary.unpriced" />
      <StatCard label="本页我接的" :value="poolSummary.mine" />
      <StatCard label="本页可取件" :value="poolSummary.ready" />
      <StatCard label="本页未取件" :value="poolSummary.unclaimed" />
    </div>

    <div class="panel mb-3 flex flex-wrap items-center gap-2 p-2.5">
      <NSelect
        :value="scope"
        :options="scopeOptions"
        size="small"
        class="!w-[132px]"
        :consistent-menu-width="false"
        aria-label="范围筛选"
        @update:value="
          (value: 'pool' | 'mine' | 'all') => {
            scope = value
            onFilterChange()
          }
        "
      />
      <NSelect
        :value="status"
        :options="statusOptions"
        size="small"
        class="!w-[128px]"
        :consistent-menu-width="false"
        aria-label="状态筛选"
        @update:value="onStatusChange"
      />
      <NSelect
        :value="presetFilter"
        :options="presetOptions"
        size="small"
        class="!w-[180px]"
        :consistent-menu-width="false"
        aria-label="打印服务筛选"
        @update:value="
          (value: string) => {
            presetFilter = value
            onFilterChange()
          }
        "
      />
      <NInput
        v-model:value="keyword"
        size="small"
        class="!w-[280px]"
        placeholder="检索单号 / 文件名 / 订单号 / 昵称 / 姓名 / 学号 / 宿舍 / 联系方式"
        clearable
        :loading="keywordPending"
        @update:value="onKeywordInput"
        @keydown.enter="onKeywordEnter"
      >
        <template #prefix><Search :size="14" /></template>
      </NInput>
      <!-- 开关的点击处理挂在**文字**上，不是挂在这一圈包裹元素上。
           挂外层的话：点开关本身会先后触发两次 —— 开关自己发 update:value，
           紧接着 click 冒泡到外层又翻一次，两次抵消，结果就是「点了没反应」。
           分开写之后，点文字翻 ref、点开关走它自己的事件，各自只生效一次。 -->
      <span class="flex items-center gap-1.5">
        <NSwitch :round="false" :value="excludeDone" size="small" @update:value="onExcludeDoneChange" />
        <span
          class="tech-label cursor-pointer text-ink-3 tech-label--cn text-xs"
          title="已取件是终态与累计数 · 查看待办时会把活单顶到下一页"
          @click="onExcludeDoneChange(!excludeDone)"
        >
          隐藏已取件
        </span>
      </span>
      <span class="tech-label ml-auto text-ink-3 tech-label--cn text-xs">共 {{ total }} 条</span>
    </div>

    <div class="bracket panel overflow-hidden">
      <div v-if="loading && !orders.length" class="flex flex-col gap-2 p-3">
        <NSkeleton v-for="index in 5" :key="index" height="52px" :sharp="false" />
      </div>

      <div v-else-if="!orders.length" class="grid place-items-center py-14">
        <EmptyState code="00 / NO ORDER" :title="emptyText" :hint="emptyHint">
          <template #icon><Inbox :size="28" /></template>
          <!-- 筛出一片空的时候得给条退路：这一屏上同时开着五个筛子
               （范围、状态、打印服务、关键词、隐藏已取件），挨个去关
               很容易漏掉一个，而漏掉的那个恰恰就是把单子藏起来的那个。 -->
          <template v-if="hasFilter" #action>
            <NButton size="small" quaternary @click="resetFilters">清除筛选条件</NButton>
          </template>
        </EmptyState>
      </div>

      <!-- 宽屏：表格。
           ⚠️ `table-layout="fixed"` **不能省**（Naive 默认是 auto）。
           表格是 auto 布局时，列的 width 只是「建议值」：单元格里那些
           `truncate` 的文本（white-space: nowrap）会以**整串文字的宽度**
           参与最小宽度计算，于是「订单」列声明 168、实际被一个长文件名撑到 194，
           「备注」列声明 112、被一句长备注撑到 147 —— 整表凭空宽出 60px，
           底部又冒出那条横向滚动条（本机实测：1440 下 scrollWidth 1207 > 容器 1142）。
           改成 fixed 之后列宽就是列宽，超长文本老实省略号，总宽 = 各列之和。 -->
      <NDataTable
        v-else-if="!isNarrow"
        :columns="columns"
        :data="orders"
        :bordered="false"
        :single-line="false"
        table-layout="fixed"
        :scroll-x="ORDER_TABLE_MIN_WIDTH"
        size="small"
        :row-key="(row: Order) => row.id"
        :expanded-row-keys="expandedKeys"
        @update:expanded-row-keys="onExpandedKeysChange"
        sticky-expanded-rows
      />

      <!-- 窄屏：卡片。入场规则与学生端订单列表一致：10 秒轮询下只有新单会动。
           宽屏那张 NDataTable 是组件内部渲染的行，套不上 TransitionGroup，所以桌面端没有这项。 -->
      <TransitionGroup
        v-else
        tag="ul"
        class="flex list-none flex-col p-0"
        enter-active-class="transition duration-[var(--motion-dur-base)] ease-out"
        enter-from-class="opacity-0 translate-x-1"
        leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
        leave-to-class="opacity-0"
        move-class="transition duration-[var(--motion-dur-base)] ease-out"
      >
        <li
          v-for="order in orders"
          :key="order.id"
          class="border-b p-3.5 last:border-b-0"
          style="border-color: var(--border)"
        >
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <RouterLink
                :to="`/staff/orders/${order.id}`"
                class="block truncate text-sm font-bold hover:underline"
                :title="`${orderFileNames(order).join(' / ') || orderFileLabel(order)} · 查看详情`"
              >
                {{ orderFileLabel(order) }}
              </RouterLink>
              <!-- 一单多份：**一行紧凑的参数摘要**（「2 份 · 第1份 A4 70g · 黑白 · 2 份 /
                   第2份 相纸 · 彩色 · 1 份」）。窄屏卡片是打印员拿手机接单的那一屏，
                   他要先知道「这一单里有几份、各是什么参数」，再决定怎么过纸。
                   truncate + title：正文只留一行，全文在悬停里（手机上长按也一样）。 -->
              <p
                v-if="(order.files?.length ?? 0) > 1"
                class="mt-1 truncate text-xs text-ink-2"
                :title="orderFileParamSummary(order)"
              >
                {{ order.files?.length }} 份 · {{ orderFileParamSummary(order) }}
              </p>
              <!-- 一单多文件：一颗开关 + 展开后的**逐份明细**（文件名 / 参数 /
                   页数 / 大小 / 下载）。与宽屏展开行共用同一份状态（expandedKeys），
                   两个屏上的行为一致 —— 在手机上接单的人也要能逐份核对。 -->
              <div v-if="(order.file_count ?? 0) > 1" class="mt-1">
                <button
                  type="button"
                  class="inline-flex items-center gap-0.5 text-2xs text-ink-3 hover:text-ink-1"
                  :aria-expanded="expandedKeys.includes(order.id) ? 'true' : 'false'"
                  @click="toggleExpand(order)"
                >
                  {{ expandedKeys.includes(order.id) ? '收起明细' : `${order.file_count} 个文件` }}
                  <ChevronDown
                    :size="12"
                    :class="expandedKeys.includes(order.id)
                      ? 'rotate-180 transition-transform duration-[var(--motion-dur-fast)]'
                      : 'transition-transform duration-[var(--motion-dur-fast)]'"
                  />
                </button>
                <Transition
                  enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
                  enter-from-class="opacity-0 -translate-y-1"
                  leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
                  leave-to-class="opacity-0 -translate-y-1"
                >
                  <ul
                    v-if="expandedKeys.includes(order.id)"
                    class="mt-1.5 space-y-1.5 border-l-2 pl-2"
                    style="border-color: var(--secondary)"
                  >
                    <li v-for="(file, index) in (order.files ?? [])" :key="file.id" class="text-xs">
                      <div class="flex min-w-0 items-center gap-1.5">
                        <span class="tnum shrink-0 text-ink-3">{{ index + 1 }}</span>
                        <span class="min-w-0 flex-1 truncate" :title="file.filename">
                          {{ file.filename }}
                        </span>
                        <NButton
                          size="tiny"
                          quaternary
                          :disabled="!canDownload(order)"
                          @click="downloadFile(order, file.id, file.filename, file.size ?? undefined)"
                        >
                          下载
                        </NButton>
                      </div>
                      <div class="truncate pl-5 text-2xs text-ink-3">
                        {{ fileGradeOf(order, file) }}
                        · {{ file.copies ?? order.copies ?? 1 }} 份
                        <template v-if="fileDuplexOf(order, file)"> · {{ fileDuplexOf(order, file) }}</template>
                        <template v-if="file.pages != null"> · {{ file.pages }} 页</template>
                        <template v-if="file.size != null"> · {{ formatBytes(file.size) }}</template>
                      </div>
                    </li>
                  </ul>
                </Transition>
              </div>
              <!-- 单号在窄屏也从上面那行独立出来过（表格里是并进去的），
                   口径与宽屏一致：单号在前、加粗，编号与时间退到后面 -->
              <p class="mt-0.5 flex min-w-0 items-center gap-1.5">
                <!-- 单号不许被挤到换行（口径同宽屏那一列）：它是柜台照着念的号 -->
                <span class="tnum shrink-0 text-xs font-bold tracking-wider text-ink-2">
                  {{ pickupCodeLabel(order.pickup_code) }}
                </span>
                <span
                  v-if="isBotOrder(order)"
                  class="shrink-0 border px-1 text-2xs whitespace-nowrap"
                  style="color: var(--secondary); border-color: var(--accent-tint-border)"
                  :title="`来源 · ${ORDER_SOURCE_LABELS[ORDER_SOURCE_BOT]}`"
                >{{ ORDER_SOURCE_BOT_LABEL_SHORT }}</span>
                <span class="truncate text-2xs text-ink-3">
                  #{{ order.id }} · {{ shortTime(order.create_time) }}
                </span>
              </p>
            </div>
            <StatusTag :status="order.status" size="sm" />
          </div>

          <div class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3">
            <span>{{ order.owner_nickname ?? '（已注销）' }} · {{ order.owner_dorm ?? '—' }}</span>
            <!-- 联系方式单独一格而不是拼到上面那句里：拼在一起，窄屏上先被挤掉的
                 恰恰是它，而这行里最要紧的就是它（找不到人时昵称和宿舍都白搭）。 -->
            <span class="min-w-0 max-w-full truncate">{{ contactLabel(order.owner_contact_type, order.owner_contact) }}</span>
            <span v-if="order.claimer_nickname">接单 {{ order.claimer_nickname }}</span>
          </div>

          <!-- 邮件发不出去的那一档。宽屏在表格里是个小标签，窄屏得把原因一并写出来：
               手机上只看到「需人工通知」四个字，没人知道是要自己去通知什么。 -->
          <p v-if="needsManualNotify(order)" class="mt-2 flex flex-wrap items-center gap-1.5 text-xs leading-5">
            <span
              class="inline-flex items-center border px-1.5 py-[1px] text-xs font-bold whitespace-nowrap"
              :style="NOTIFY_BADGE_STYLE"
            >
              需人工通知
            </span>
            <span class="text-ink-3">没有可用邮箱 · 取件邮件发不出去，需手动联系</span>
          </p>

          <!-- 下发失败。口径同宽屏状态列：行上必须看得见（触摸端连 hover 都没有），
               窄屏空间宽裕，把完整原因直接写出来，不靠 title。 -->
          <p v-if="order.print_error" class="mt-2 flex flex-wrap items-center gap-1.5 text-xs leading-5">
            <span
              class="inline-flex items-center border px-1.5 py-[1px] text-xs font-bold whitespace-nowrap"
              :style="'color: var(--warn); border-color: var(--warn)'"
            >
              下发失败
            </span>
            <span class="min-w-0 flex-1 break-words">{{ order.print_error }}</span>
          </p>

          <!-- 规格。本来是宽屏表格里才有的一列，窄屏哪都没有 —— 于是管理员拿手机接单时
               完全看不到「几份、什么纸」，这两样恰恰是他最需要知道的。
               口径与宽屏那两行完全一致：份数是牌子、单双面加粗，颜色和纸张退到后面。 -->
          <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-ink-3">
            <span class="spec-chip tnum">{{ copiesLabel(order.copies) }}</span>
            <span class="text-sm font-semibold text-ink">
              {{ order.duplex ? DUPLEX_LABELS[order.duplex] : '单面' }}
            </span>
            <span>{{ order.color_type ? COLOR_TYPE_LABEL[order.color_type] : '黑白' }}</span>
            <span :title="order.paper_remark ?? undefined">{{ paperLabel(order.paper_name) }}</span>
          </p>

          <!-- 预设服务那一句话。没有文件名可看，这句话就是这一单的全部内容 -->
          <p v-if="order.preset_content" class="mt-2 text-xs leading-5">
            <span class="text-ink-3">预设</span>
            <span class="ml-1.5 text-ink-3">{{ order.preset_content }}</span>
          </p>

          <!-- 事后被归入的服务分组。下单选了预设的单不显示这一行：它上面「预设」
               那一句就是它的服务，同一件事写两遍会让人以为是两回事。 -->
          <p v-if="!order.preset_id && order.preset_group_content" class="mt-2 text-xs leading-5">
            <span class="text-ink-3">服务分组</span>
            <span class="ml-1.5 text-ink-3">{{ order.preset_group_content }}</span>
          </p>

          <!-- 备注：学生的打印要求（「只打第 3 页」这类）。宽屏在表格里有单独一列，
               窄屏之前哪都没有 —— 管理员拿手机接单时完全看不到。
               没有备注就不占位：一排卡片每张都多一行「无备注」，扫视时全是噪声。 -->
          <p v-if="order.remark" class="mt-2 text-xs leading-5">
            <span class="text-ink-3">备注</span>
            <span class="ml-1.5 text-ink-3">{{ order.remark }}</span>
          </p>

          <!-- 金额单独一行：它是这一屏上唯一跟钱有关的数字，跟规格、单号挤在一行会被略过 -->
          <p class="mt-2 flex flex-wrap items-center gap-x-3 text-xs">
            <span
              :class="
                order.price === null || order.price === undefined
                  ? 'text-ink-3'
                  : 'tnum font-bold'
              "
            >
              费用 {{ priceLabel(order.price) }}
            </span>
            <!-- 预估价：只是给学生看的参考，必须带「预估」两个字（口径同宽屏那一列） -->
            <span
              v-if="(order.price === null || order.price === undefined)
                && order.est_price !== null && order.est_price !== undefined"
              class="tnum text-ink-3"
              :title="order.est_pages ? `按下单时的 ${order.est_pages} 页估算 · 以接单人确认金额为准` : '下单时的估算 · 以接单人确认金额为准'"
            >
              预估 {{ priceLabel(order.est_price) }}
            </span>
            <span v-if="order.pricer_nickname" class="text-ink-3">
              由 {{ order.pricer_nickname }} 定价 {{ order.price_time ? shortTime(order.price_time) : '' }}
            </span>
          </p>

          <div class="mt-3 flex flex-wrap items-center gap-1.5">
            <!-- 接单不再需要额外条件：待计费的单正是要人接过来看文件的，
                 所以这颗按钮就是「我来处理这一单」，不带 Tooltip。
                 （这里原本套着一层 NTooltip，v-if 曾经放进 #trigger 里，
                 订单被接单后插槽变空，Naive UI 抛 slot[trigger] should have
                 exactly one child。现在整个 Tooltip 都没了，坑跟着消失 ——
                 但别再把 v-if 往 #trigger 里面塞。） -->
            <NButton
              v-if="order.claimed_by === null"
              size="tiny"
              type="primary"
              :loading="busyIds.has(order.id)"
              @click="claim(order)"
            >
              <template #icon><Lock :size="12" /></template>
              接单
            </NButton>

            <NButton
              size="tiny"
              :quaternary="order.price !== null && order.price !== undefined"
              :type="order.price === null || order.price === undefined ? 'primary' : 'default'"
              :disabled="!canPrice(order)"
              :title="priceBlockReason(order) ?? undefined"
              @click="openPrice(order)"
            >
              <template #icon><CircleDollarSign :size="12" /></template>
              {{ order.price === null || order.price === undefined ? '计费' : '改价' }}
            </NButton>

            <NDropdown
              v-if="canReachOrder(order)"
              :options="statusDropdownOptions"
              trigger="click"
              :disabled="!canChangeStatus(order)"
              @select="(key: string) => changeStatus(order, key as OrderStatus)"
            >
              <NButton
                size="tiny"
                quaternary
                :disabled="!canChangeStatus(order)"
                :title="statusBlockReason(order) ?? undefined"
              >
                改状态
              </NButton>
            </NDropdown>
            <!-- 下发打印：与宽屏同一颗按钮、同一个确认弹窗（弹窗在两套渲染之外共享）。
                 主推态也和宽屏同一份判定（printIsPrimary），两套渲染一个答案。 -->
            <NButton
              v-if="canPrint(order)"
              size="tiny"
              quaternary
              :type="printIsPrimary(order) ? 'primary' : 'default'"
              :class="printIsPrimary(order) ? 'btn-accent-ink' : undefined"
              :title="order.print_sent_time
                ? '重新下发到打印机（整单会重打一遍）'
                : '发送到打印机（逐份带参数）'"
              @click="openPrint(order)"
            >
              {{ order.print_sent_time && !order.print_error ? '重新下发' : '下发打印' }}
            </NButton>
            <NButton
              v-if="canRelease(order)"
              size="tiny"
              quaternary
              :disabled="busyIds.has(order.id)"
              @click="release(order)"
            >
              <template #icon><Unlock :size="12" /></template>
              释放
            </NButton>
            <NButton v-if="canDownload(order)" size="tiny" quaternary @click="download(order)">
              <template #icon><Download :size="12" /></template>
              下载
            </NButton>

            <!-- 「归入服务」。放这里而不是宽屏那张表的位置一致 ——
                 两套渲染得给到同一件事，否则窄屏能点、宽屏不能，看着像抽风。
                 名单没取到就不显示它：空下拉框比没有按钮更让人困惑。 -->
            <NDropdown
              v-if="presets.length"
              :options="groupDropdownOptions(order)"
              trigger="click"
              :disabled="busyIds.has(order.id)"
              @select="(key: string) => setGroup(order, key)"
            >
              <NButton size="tiny" quaternary :disabled="busyIds.has(order.id)">
                <template #icon><FolderPlus :size="12" /></template>
                {{ hasGroup(order) ? '改分组' : '归入服务' }}
              </NButton>
            </NDropdown>
          </div>
        </li>
      </TransitionGroup>
    </div>

    <div v-if="total > size" class="mt-4 flex justify-center">
      <NPagination
        :page="page"
        :page-size="size"
        :page-count="pageCount"
        :page-sizes="[20, 50, 100]"
        show-size-picker
        @update:page="onPageChange"
        @update:page-size="onPageSizeChange"
      />
    </div>

    <!-- 计费弹窗。金额一律以字符串来回（见 submitPrice 里的理由），
         所以这里用 NInput 而不是 NInputNumber。 -->
    <!-- 改打印参数：学生会下错单（该双面写成单面、份数填成 1），而撤回重下
         会换单号、学生得重新来取。这里让管理员直接改对，并留一条痕。 -->
    <NModal
      :show="paramsOrder !== null"
      preset="card"
      class="max-w-[560px]"
      title="改打印参数"
      :bordered="false"
      @update:show="(value: boolean) => !value && (paramsOrder = null)"
    >
      <template v-if="paramsOrder">
        <p class="mb-3 text-xs leading-5 text-ink-3">
          改完会重算预估价，并在时间线上留一条「修改参数」。没动的格保持原样。
        </p>
        <div class="space-y-2.5">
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
          <NButton quaternary @click="paramsOrder = null">取消</NButton>
          <NButton type="primary" :loading="paramSaving" @click="submitParams">保存</NButton>
        </div>
      </template>
    </NModal>

    <!-- 下发确认（与详情页共用 PrintDispatchDialog）：打印机手选 + 文件与参数
         逐份过目 —— 这是「送进打印机」前的最后一道人工闸。 -->
    <PrintDispatchDialog
      :show="printTarget !== null"
      :order="printTarget"
      :printers="printerStatuses"
      @close="printTarget = null"
      @dispatched="onPrintDispatched"
    />
    <NModal
      :show="priceOrder !== null"
      preset="card"
      class="max-w-[420px]"
      :title="
        priceOrder && (priceOrder.price === null || priceOrder.price === undefined)
          ? '订单计费'
          : '修改金额'
      "
      :bordered="false"
      @update:show="(value: boolean) => !value && (priceOrder = null)"
    >
      <template v-if="priceOrder">
        <p class="mb-3 min-w-0 text-sm leading-6 text-ink-3">
          <span
            class="block truncate font-semibold text-ink"
            :title="priceOrder.preset_content ?? priceOrder.filename"
          >
            {{ orderFileLabel(priceOrder) }}
          </span>
          <span class="tnum">
            #{{ priceOrder.id }} ·
            {{ priceOrder.color_type ? COLOR_TYPE_LABEL[priceOrder.color_type] : '黑白' }}
            /
            {{ priceOrder.duplex ? DUPLEX_LABELS[priceOrder.duplex] : '单面' }}
            · {{ copiesLabel(priceOrder.copies) }} · {{ paperLabel(priceOrder.paper_name) }}
          </span>
        </p>
        <!-- 计费时最该看到的就是这一单到底要打什么。预设单没有文件，
             不把它的那句话摆出来的话，管理员只能对着一颗空标题猜价钱。 -->
        <p
          v-if="priceOrder.preset_content"
          class="mb-3 px-3 py-2 text-xs leading-5 whitespace-pre-wrap"
          style="background-color: var(--muted)"
        >
          {{ priceOrder.preset_content }}
        </p>

        <!-- 预估价：金额输入框已经按它预填了，这里说明它是**怎么来的**。
             不写清楚的话，管理员会以为那个数字是上一任打印员填的，
             或者以为学生自己报的价 —— 而它其实是按下单时的页数估的。 -->
        <p
          v-if="(priceOrder.price === null || priceOrder.price === undefined)
            && priceOrder.est_price !== null && priceOrder.est_price !== undefined"
          class="mb-3 text-xs leading-5 text-ink-3"
        >
          系统按下单时的
          <template v-if="priceOrder.est_pages"> {{ priceOrder.est_pages }} 页 </template>
          文件估算为
          <span class="tnum font-semibold text-ink">¥{{ priceOrder.est_price.toFixed(2) }}</span>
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
        <!-- 这行是 11px 的操作说明，属于要读的字，走三级文字色而不是四级。
             原先的 var(--ink-4) 不存在（见 tokens.css 里 --color-ink-* 的说明），静默失效。 -->
        <p class="mt-2 text-xs" :style="{ color: priceError ? 'var(--err)' : 'var(--text-tertiary)' }">
          {{ priceError ?? '最多两位小数 · 计费后订单从「待计费」进入「待打印」' }}
        </p>

        <NAlert
          v-if="priceOrder.price !== null && priceOrder.price !== undefined"
          type="warning"
          :bordered="false"
          class="mt-3"
        >
          当前 ¥{{ priceOrder.price.toFixed(2) }} · 修改后学生端立即生效。
        </NAlert>
      </template>

      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton quaternary @click="priceOrder = null">取消</NButton>
          <NButton
            type="primary"
            class="!font-bold"
            :loading="pricing"
            :disabled="!priceInput.trim() || priceError !== null"
            @click="submitPrice"
          >
            {{ priceOrder && (priceOrder.price === null || priceOrder.price === undefined) ? '确认计费' : '保存金额' }}
          </NButton>
        </div>
      </template>
    </NModal>

    <!-- 取件核对二级窗口。@done 里去刷一下列表：刚交出去的那一单在本地还是
         「可取件」，不刷的话下一个人来取件时很容易看错行。 -->
    <PickupCheckDialog v-model:show="pickupOpen" @done="onPickupDone" />
  </div>
</template>
