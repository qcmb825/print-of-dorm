<script setup lang="ts">
/** 订单详情：把这一单的所有字段摆开，再加上「谁在这单上做过什么」的流水。
 *
 *  为什么要单独一页 —— 列表按「一眼扫过去」设计，只放得下判断下一步动作所需的
 *  那几列（谁的单、什么状态、多少钱）。而事后复查要问的是另一类问题：
 *  这个金额是谁什么时候定的、状态被谁改过几回、文件还在不在。
 *  那些信息塞进列表会把每一行都撑成小作文，所以只在真的点进来时才拉。
 *
 *  刻意不轮询：这一页是「翻看」场景，停留时间短；而它背后的列表本来每 10 秒
 *  就在刷新，返回去就是最新的。给一页翻两分钟就走的详情挂轮询，
 *  等于让每个点开过的人都在后台多养一条定时器。
 */
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, Download, Eye, FileWarning, Printer, RefreshCw } from '@lucide/vue'
import { NAlert, NButton, NSkeleton, NTimeline, NTimelineItem, useMessage } from 'naive-ui'
import { ApiError } from '@/api/client'
import { staffOrderApi } from '@/api/endpoints'
import {
  DUPLEX_LABELS,
  ORDER_SOURCE_LABELS,
  type OrderDetail,
  type OrderDetailFile,
  type OrderLog,
  type OrderSource,
  type PrinterStatus,
} from '@/api/types'
import EmptyState from '@/components/EmptyState.vue'
import FilePreviewDialog, { type PreviewTarget } from '@/components/FilePreviewDialog.vue'
import PageHeader from '@/components/PageHeader.vue'
import PrintDispatchDialog from '@/components/PrintDispatchDialog.vue'
import { prefersReducedMotion, useRollText } from '@/composables/motion'
import { staggerClass, useRevealed } from './motion-kit'
import RoleTag from '@/components/RoleTag.vue'
import StatusTag from '@/components/StatusTag.vue'
import { useAuthStore } from '@/stores/auth'
import {
  COLOR_TYPE_LABEL,
  LOG_ACTION_COLOR,
  contactLabel,
  copiesLabel,
  formatBytes,
  fullTime,
  isPresetOrder,
  orderFileLabel,
  paperLabel,
  pickupCodeLabel,
  priceLabel,
} from '@/utils/format'
import { resolveOrderFileParams } from '@/utils/orderFiles'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const message = useMessage()

/** 路由参数是字符串，后端那边是 <int:order_id>。这里先自己判一次：
 *  手输成 /staff/orders/abc 时不该发一个必然 404 的请求出去。 */
const orderId = computed(() => {
  const raw = Array.isArray(route.params.id) ? route.params.id[0] : route.params.id
  const value = Number(raw)
  return Number.isInteger(value) && value > 0 ? value : null
})

const order = ref<OrderDetail | null>(null)
const logs = ref<OrderLog[]>([])
const loading = ref(false)
/** 正在下载的那一份文件 id（一单多文件时要能看出是哪一个在转圈）。 */
const downloadingId = ref<number | null>(null)
/** 当前打开预览的目标文件（null = 弹窗关闭）。 */
const previewTarget = ref<PreviewTarget | null>(null)

const currentUserId = computed(() => auth.user?.id ?? 0)

/** 权限判定与订单台列表用同一套（看 advancedAllowed，不是 role === 'super'）：
 *  同一件事在两处渲染里必须给出同一个答案，否则宽屏能点、这里点不动，看着像抽风。 */
const isDefaultAdmin = computed(() => auth.advancedAllowed)

const canDownload = computed(() => {
  const item = order.value
  // `!!item.filename` 不能省：预设单没有文件（file_path 是个空串哨兵值），
  // 后端的下载接口会回 400。但这个判断单独看不出问题 ——
  // 预设单恰好也满足 claimed_by 那两个条件，不主动排掉就会长出一颗点了就报错的按钮。
  if (!item || item.claimed_by === null || !item.filename) return false
  return isDefaultAdmin.value || item.claimed_by === currentUserId.value
})

/** 这一单是不是「没有文件」的那种。列表页与详情页都问这一个函数。
 *
 *  区分它和「文件真的丢了」非常重要：预设单的 file_size / file_exists 也是
 *  空与 false（后端就是这么填的），直接拿 file_exists 当作告警条件，
 *  预设单进去看一眼就会被一条红色的「服务器上找不到这份文件了」诈一次。 */
const isPreset = computed(() => !!order.value && isPresetOrder(order.value))

/** 字段网格的数据。写成数组是因为这些行长得一模一样，
 *  模板里复制十遍「<dt>…</dt><dd>…</dd>」只会让漏改某一行变得更难发现。 */
interface Field {
  label: string
  value: string | null
}

/** 来源的中文名。认不出的值（老数据 / 以后新增的渠道）回落到网页端 ——
 *  这一格是给人看的，冒出一个「未知来源」只会让人停下来琢磨它什么意思，
 *  而它没有任何可操作的后续动作（后端那一侧也是同一个口径）。 */
function sourceLabel(source: OrderSource | null | undefined): string {
  return ORDER_SOURCE_LABELS[(source ?? 'web') as OrderSource] ?? ORDER_SOURCE_LABELS.web
}

const specFields = computed<Field[]>(() => {
  const item = order.value
  if (!item) return []
  const fields: Field[] = [
    {
      label: '规格',
      value: `${item.color_type ? COLOR_TYPE_LABEL[item.color_type] : '黑白'} / ${
        // DUPLEX_LABELS 里才有 'mixed'（各份不同）。混合单显示「混合」而不是空白，
        // 也不能拿「双面」顶上 —— 那是在替这一单猜一个它不成立的参数。
        item.duplex ? DUPLEX_LABELS[item.duplex] : '单面'
      }`,
    },
    // 份数与纸张用 copiesLabel / paperLabel：份数为 null 是「未记录」而不是 1 份
    // （本次升级前的老订单后端刻意没回填），纸张为 null 是「下单时没选」。
    { label: '份数', value: copiesLabel(item.copies) },
    { label: '纸张', value: paperLabel(item.paper_name) },
    { label: '纸张备注', value: item.paper_remark },
  ]
  // 文件名/大小只对有文件的单有意义。预设单写两行「—」会让这一块看起来像数据缺失，
  // 而它本来就是「没有文件」，不是「文件信息没取到」。
  if (item.filename) {
    fields.push({ label: '文件名', value: item.filename })
    fields.push({ label: '文件大小', value: formatBytes(item.file_size) })
  }
  return fields
})

/** 一份文件自己的打印参数，**本行为空就回落到订单级**。
 *
 *  这是老单兼容的关键：v24 之前 `order_files` 里 color_type / duplex / copies /
 *  price_item_name / paper_name 全是 null —— 那时参数只记在订单上，文件行
 *  本来就没有「自己的参数」。所以回落不是兜底猜测，而是那些行的真实含义；
 *  两边都为空才显示「—」（与这一页其它格子同一个口径）。
 *
 *  档位名（price_item_name）自带纸张与类型（「A4 70g · 黑白」），有它就不再
 *  重复念一遍纸名与颜色 —— 否则一行里会出现两次「黑白」。 */
function fileParamLine(file: OrderDetailFile): string {
  const item = order.value
  const params = resolveOrderFileParams(item ?? {}, file)
  const bits: string[] = []
  if (params.priceItemName) {
    bits.push(params.priceItemName)
  } else {
    bits.push(params.paperName ?? '—')
    bits.push(params.colorType ? COLOR_TYPE_LABEL[params.colorType] : '—')
  }
  bits.push(params.duplex ? DUPLEX_LABELS[params.duplex] : '—')
  bits.push(params.copies === null ? '—' : copiesLabel(params.copies))
  return bits.join(' · ')
}

const ownerFields = computed<Field[]>(() => {
  const item = order.value
  if (!item) return []
  return [
    // 备注里的「（已注销）」是后端 display_name 拼上去的，前端不再自己拼一遍
    { label: '账号昵称', value: item.owner_nickname },
    { label: '姓名', value: item.owner_real_name },
    { label: '学号', value: item.owner_student_id },
    { label: '宿舍', value: item.owner_dorm },
    // 联系方式：后端 detail 一直回着 owner_contact_type / owner_contact，而这一块
    // 原先把它们丢了。管理员点进详情，多半**就是**为了联系这个学生 ——
    // 让他退回去翻列表等于白点一次（文案走 contactLabel，与订单台同一份口径：
    // 按类型给出「微信 / QQ / 邮箱」标签，空值给「—」）。
    { label: '联系方式', value: contactLabel(item.owner_contact_type, item.owner_contact) },
  ]
})

const flowFields = computed<Field[]>(() => {
  const item = order.value
  if (!item) return []
  return [
    { label: '单号', value: pickupCodeLabel(item.pickup_code) },
    { label: '来源', value: sourceLabel(item.source) },
    { label: '金额', value: priceLabel(item.price) },
    //    预估价单独一行、标着「预估」两个字，**不与上面的「金额」合并**：
    //    这一页是事后对账的地方（「这一单当初怎么定的价」），
    //    而两者混在一格里，读的人分不清哪个数最后真的收了。
    //    没估过的单（预设单、数不出页数的、功能上线前的老单）显示「—」。
    {
      label: '预估价',
      value: item.est_price === null || item.est_price === undefined
        ? null
        : (item.est_pages ? `${priceLabel(item.est_price)}（按 ${item.est_pages} 页估算）`
          : priceLabel(item.est_price)),
    },
    { label: '接单人', value: item.claimer_nickname },
    { label: '接单时间', value: item.claim_time ? fullTime(item.claim_time) : null },
    { label: '计费人', value: item.pricer_nickname },
    { label: '计费时间', value: item.price_time ? fullTime(item.price_time) : null },
    { label: '提交时间', value: fullTime(item.create_time) },
    { label: '最后更新', value: fullTime(item.update_time) },
  ]
})

/* ── 读出来 ──────────────────────────────────────────────────────────────
 * 这一页是一张摊开的单据：面板落座之后，里面的行再逐行打出（.motion-stagger，
 * 见模板）；金额与取件码是这一页的两个读数。
 *
 * 金额滚动（useRollText）。落座之前读数停在零上、而且整格不显示：数据多半在换场
 * 盖着的时候就到了，那时就开始滚，看见的已经是停住的数。零这一格不能让人看见 ——
 * 它不是这一单的金额。
 * 取件码**不滚**，逐位落进字模：它是编号不是量，滚动时的中间值会被柜台念成另一个号
 * （useRollText 自己的边界）；逐位落字时看到的每一位都是对的，只是还没到齐。
 * 两样都等墨块落座（useRevealed）；减少动效下直接到位，不设「先藏后亮」那一段。 */
const { revealed } = useRevealed()
const seated = computed(() => revealed.value || prefersReducedMotion.value)
const pickupDigits = computed(() => String(order.value?.pickup_code ?? '').split(''))
const priceReadout = useRollText(() => (seated.value ? priceLabel(order.value?.price) : '¥0.00'))

async function load(): Promise<void> {
  if (orderId.value === null) return
  loading.value = true
  try {
    const data = await staffOrderApi.detail(orderId.value)
    order.value = data.order
    logs.value = data.logs
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '订单详情读取失败')
  } finally {
    loading.value = false
  }
}

/* ---------- 打印机下发 ----------
 *  与订单台共用 PrintDispatchDialog（打印机手选 + 文件逐份过目都在组件里）：
 *  这里只是详情页上的同一颗按钮 —— 管理员核对完每一份的参数之后，
 *  往往就是在这里决定「就是它，打」。 */

const printerStatuses = ref<PrinterStatus[]>([])
const printerEnabled = computed(() => printerStatuses.value.length > 0)
const printTarget = ref<OrderDetail | null>(null)

const canPrint = computed(() => {
  const item = order.value
  if (!item || !printerEnabled.value) return false
  // 预设单没有文件可发；权限口径与 canDownload 相同（接单人本人或默认管理员）。
  if (isPreset.value || !item.filename) return false
  if (item.claimed_by === null) return false
  if (!(isDefaultAdmin.value || item.claimed_by === currentUserId.value)) return false
  return item.status === '待打印' || item.status === '打印中'
})

async function loadPrinterStatus(): Promise<void> {
  try {
    const resp = await staffOrderApi.printerStatus()
    printerStatuses.value = resp.printers
  } catch {
    printerStatuses.value = []
  }
}

function openPrint(): void {
  if (order.value && printerEnabled.value) printTarget.value = order.value
}

async function onPrintDispatched(): Promise<void> {
  printTarget.value = null
  await load()
}

/** 下载**这一单里的某一份**。
 *
 *  一单可以有几份文件（2026-09-28 起的批量打印），所以这里带上 file_id ——
 *  不带的话后端给的是第一份（老链接的兼容口径），而管理员点的可能是第三份。
 *  只按「第一份」去下载：传 **0** 会被后端当成 `?file_id=0`（没有这一份）直接 400。
 *  所以「整单」这一路传 null —— 端点那边 `fileId == null` 时不带 file_id 参数，
 *  拿到的正是后端按老口径给的第一份。
 *
 *  下载本身也会写一条留痕，所以拉一遍让时间线跟上 ——
 *  否则「我刚下载过」这件事要刷新才看得到，像没记上。 */
async function download(fileId: number | null, filename: string, sizeBytes?: number): Promise<void> {
  const item = order.value
  if (!item) return
  // 0 只是**本地**的「整单」哨兵（真实 id 从 1 起），从不发给后端；
  // 它让下面那颗回退按钮也能照常转圈（模板里判的是 downloadingId !== null）。
  downloadingId.value = fileId ?? 0
  try {
    // 带上文件大小，让下载超时按文件估（预设单为 null，交给下游兜底）。
    await staffOrderApi.download(item.id, filename, sizeBytes, fileId ?? undefined)
    await load()
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '下载未完成 · 稍后重试')
  } finally {
    downloadingId.value = null
  }
}

/** 回订单台。用 push 而不是 router.back()：这一页可能是从聊天里点进来的第一页，
 *  那时 back 会把人送出站（或者什么都退不出去）。 */
function back(): void {
  void router.push('/staff/orders')
}

onMounted(() => {
  void load()
  void loadPrinterStatus()
})
</script>

<template>
  <!-- 栏宽由外壳给（.shell-column）。这一页原先自己收在 1000px 里居中，左缘比订单台缩进一截；
       详情是一份要逐格核对的记录，几组字段各占一格，按栏宽排开。 -->
  <div>
    <PageHeader
      :title="order ? `订单 #${order.id}` : '订单详情'"
      subtitle="订单信息与操作记录"
    >
      <template #actions>
        <NButton size="small" quaternary @click="back">
          <template #icon><ArrowLeft :size="15" /></template>
          返回订单台
        </NButton>
        <NButton size="small" quaternary :loading="loading" @click="load()">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <div v-if="loading && !order" class="flex flex-col gap-3">
      <NSkeleton height="96px" :sharp="false" />
      <NSkeleton height="180px" :sharp="false" />
      <NSkeleton height="240px" :sharp="false" />
    </div>

    <div v-else-if="!order" class="panel grid place-items-center py-16">
      <EmptyState
        tone="alarm"
        code="ERR / 404"
        :title="orderId === null ? '订单不存在' : '无此订单 · 核对后重试'"
        hint="地址栏里的编号可能有误，或这一单已经被撤回了"
      />
    </div>

    <template v-else>
      <!-- 头部：这是谁的文件、现在到哪一步、多少钱 -->
      <div class="panel mb-3 p-4">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div class="min-w-0">
            <h2
              class="truncate text-lg font-bold"
              :title="order.preset_content ?? order.filename"
            >
              {{ orderFileLabel(order) }}
            </h2>
            <p class="tech-label mt-1 text-ink-3 tech-label--cn text-xs">
              提交于 {{ fullTime(order.create_time) }}
            </p>
          </div>
          <div class="flex shrink-0 flex-wrap items-center gap-2">
            <StatusTag :status="order.status" />
            <!-- 未计费走三级墨：「未计费」是要读的状态，四级墨压白面不到 3:1。
                 金额是读数：面板落座之后从零摆上来（见脚本「读出来」）；落座前整格不显示。 -->
            <span
              class="tnum font-heading text-xl font-bold"
              :class="seated ? undefined : 'opacity-0'"
              :style="{
                color:
                  order.price === null || order.price === undefined
                    ? 'var(--text-tertiary)'
                    : 'var(--accent-text)',
              }"
            >
              {{ priceReadout }}
            </span>
          </div>
        </div>

        <!-- 取件单号牌：**数字即图形**。取件核对时管理员照这串数字念、
             学生报这串数字取件，它是这一页被读次数最多的东西 ——
             不给它字段列表里的一格，给它全页最大的展示档位
             （ignoredone 封面做法：数字占画面主角，标签退成一行小注记）。
             它也是这一页唯一的主读数，所以放在页面里唯一的一块墨面上（.ink-plate）。
             墨面里不写 text-ink-* / text-accent-text（那是给浅底调的，压在墨上要么消失、
             要么读错）：标签用 text-on-ink-muted，数字直接继承墨面的字色。 -->
        <div
          v-if="order.pickup_code"
          class="ink-plate mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2 px-4 pt-3.5 pb-4"
        >
          <span class="tech-label pb-1.5 text-on-ink-muted tech-label--cn text-xs">
            取件单号 / PICKUP CODE
          </span>
          <!-- 取件码逐位落进字模（关键帧与页头的巨题同一副 asm-unit-in，咬合曲线略过冲再坐实）。
               墨块落座之前先占位不显示（seated）；减少动效下不落字、直接到位。 -->
          <span class="tnum ml-auto font-heading text-4xl leading-none font-bold tracking-[0.08em] sm:text-5xl">
            <template v-if="seated">
              <span
                v-for="(digit, index) in pickupDigits"
                :key="index"
                class="inline-block animate-[asm-unit-in_var(--motion-dur-clamp)_var(--motion-ease-clamp)_both] motion-reduce:animate-none"
                :style="{ animationDelay: `calc(${index} * var(--motion-step))` }"
              >{{ digit }}</span>
            </template>
            <span v-else class="opacity-0">{{ order.pickup_code }}</span>
          </span>
        </div>

        <!-- 「订单还在、文件没了」必须显式说出来：只把下载按钮置灰的话，
             管理员会以为是权限问题，跑去找人开权限而不是去找文件。
             但 **`file_exists === false` 不等于文件丢了** —— 预设单本来就没有文件，
             后端给它的也是 false。少了 `!isPreset`，每张预设单进去都白白被诈一次。
             正文拆成「两行现状 + 两步处置」：现状是「键 ···· 值」，处置是编号条目 ——
             「先确认、再决定」有先后，不能拆成无序的键值。sm 起排两列，横幅不往上撑高。 -->
        <NAlert
          v-if="!order.file_exists && !isPreset"
          type="warning"
          :bordered="false"
          class="mt-3"
          title="文件不存在 · 需人工处理"
        >
          <div class="grid gap-x-10 gap-y-2 sm:grid-cols-2">
            <div class="field field--cn">
              <span class="field__k">订单记录</span>
              <span class="field__lead" />
              <span class="field__v">仍在</span>
            </div>
            <div class="field field--cn">
              <span class="field__k">这份文件</span>
              <span class="field__lead" />
              <span class="field__v">上传目录里已经找不到</span>
            </div>
            <div class="field field--cn">
              <span class="field__k">01</span>
              <span class="field__lead" />
              <span class="field__v">先确认是否被手工清理过</span>
            </div>
            <div class="field field--cn">
              <span class="field__k">02</span>
              <span class="field__lead" />
              <span class="field__v">再决定这一单怎么处理</span>
            </div>
          </div>
        </NAlert>
      </div>

      <!-- 预设打印服务：这一单没有文件，这一句话就是它的全部内容。
           单独一整块、摆在那两栏之前：它可能很长（上限 300 字），
           塞进任何一栏都会把那一栏撑成一条窄长的筒。 -->
      <section v-if="isPreset" class="panel mb-3 p-4">
        <h3 class="tech-label mb-1 text-ink-3 tech-label--cn text-xs">预设打印服务</h3>
        <p class="whitespace-pre-wrap break-words text-sm leading-6">
          {{ order.preset_content }}
        </p>
        <!-- 说明句拆成「键 ···· 值」：三句说的都是「这一块的内容是什么、从哪来的」。 -->
        <div class="measure mt-3 flex flex-col gap-2">
          <div class="field field--cn">
            <span class="field__k">文件</span>
            <span class="field__lead" />
            <span class="field__v">这一单没有上传</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">上面那段</span>
            <span class="field__lead" />
            <span class="field__v">下单当时的快照</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">预设后来改过或删了</span>
            <span class="field__lead" />
            <span class="field__v">此处仍是学生当时看到的原文</span>
          </div>
        </div>
      </section>

      <div class="mb-3 grid gap-3 sm:grid-cols-2">
        <section class="panel p-4">
          <h3 class="tech-label mb-1 flex items-center gap-1.5 text-ink-3 tech-label--cn text-xs">
            打印要求
            <FileWarning v-if="!order.file_exists && !isPreset" :size="13" />
          </h3>
          <!-- 单据上的行逐行打出（.motion-stagger）。数据多半在换场盖着的时候就到了，那时播出来
               没人看见 —— 露面之前先占位不显示，等面板落座（revealed）再换上错峰入场；
               减少动效下退成一次淡入（base.css 里 .motion-stagger 那一段）。这一页的几张清单同一拍。 -->
          <dl
            class="divide-y"
            style="border-color: var(--border)"
            :class="staggerClass(revealed)"
          >
            <div
              v-for="field in specFields"
              :key="field.label"
              class="flex items-baseline justify-between gap-3 py-1.5"
              style="border-color: var(--border)"
            >
              <dt class="shrink-0 text-xs text-ink-3">{{ field.label }}</dt>
              <dd class="min-w-0 truncate text-right text-sm" :title="field.value ?? ''">
                {{ field.value ?? '—' }}
              </dd>
            </div>
          </dl>

          <!-- 订单级单双面是「混合」时，上面那一格只会写「混合」两个字。
               不补一句解释的话，读的人分不清是「各份不一样」还是「没记录」——
               而这两种情况的处理完全不同（前者逐份看清单，后者要问下单人）。 -->
          <p v-if="order.duplex === 'mixed'" class="mt-1.5 text-xs text-ink-3">
            各份不同，见下方清单。
          </p>

          <!-- 备注单独一块、不截断：它是学生自己写的原话，
               截一半反而更容易看错（「只打第 1 页」和「只打第 1 页到第 3 页」）。 -->
          <p class="mt-2 text-xs text-ink-3">备注</p>
          <p
            v-if="order.remark"
            class="mt-1 whitespace-pre-wrap break-words p-2 text-sm leading-6"
            style="background: var(--accent-tint-soft)"
          >
            {{ order.remark }}
          </p>
          <p v-else class="mt-1 text-sm text-ink-3">学生未填写备注</p>
        </section>

        <div class="flex flex-col gap-3">
          <section class="panel p-4">
            <h3 class="tech-label mb-1 text-ink-3 tech-label--cn text-xs">下单人</h3>
            <dl
              class="divide-y"
              style="border-color: var(--border)"
              :class="staggerClass(revealed)"
            >
              <div
                v-for="field in ownerFields"
                :key="field.label"
                class="flex items-baseline justify-between gap-3 py-1.5"
                style="border-color: var(--border)"
              >
                <dt class="shrink-0 text-xs text-ink-3">{{ field.label }}</dt>
                <dd class="min-w-0 truncate text-right text-sm" :title="field.value ?? ''">
                  {{ field.value ?? '—' }}
                </dd>
              </div>
            </dl>
          </section>

          <section class="panel p-4">
            <h3 class="tech-label mb-1 text-ink-3 tech-label--cn text-xs">流程信息</h3>
            <dl
              class="divide-y"
              style="border-color: var(--border)"
              :class="staggerClass(revealed)"
            >
              <div
                v-for="field in flowFields"
                :key="field.label"
                class="flex items-baseline justify-between gap-3 py-1.5"
                style="border-color: var(--border)"
              >
                <dt class="shrink-0 text-xs text-ink-3">{{ field.label }}</dt>
                <dd class="tnum min-w-0 break-words text-right text-sm" :title="field.value ?? ''">
                  {{ field.value ?? '—' }}
                </dd>
              </div>
            </dl>

            <!-- 文件清单：**一份一行**（一单可以有几份 —— 批量打印）。
                 每份各给一颗下载按钮，而不是整单一颗「下载文件」：
                 管理员要打印时手里对着的就是某一份，一次下一份最省事。
                 哪一份不在盘上也在这里逐份标出来（上面那条警告给的是整体口径，
                 混在一起说会让人以为是「文件全没了」）。 -->
            <ul
              v-if="canDownload && order.files?.length"
              class="mt-3 space-y-1.5"
              :class="staggerClass(revealed)"
            >
              <li
                v-for="(file, index) in order.files"
                :key="file.id"
                class="flex items-center gap-2"
              >
                <span class="tnum shrink-0 text-2xs text-ink-3">{{ index + 1 }}.</span>
                <!-- 文件名 + **这一份自己的参数**，两行：参数是打印员对着实物核对时
                     真正要读的东西（「第 2 份是彩色」看漏了就是打错纸）。
                     本行参数为空时 fileParamLine 会回落到订单级，老单照样有得看。 -->
                <span class="min-w-0 flex-1">
                  <span
                    class="block truncate text-xs"
                    :title="file.filename"
                    :style="file.exists ? '' : 'color: var(--warn)'"
                  >
                    {{ file.filename }}
                    <span v-if="!file.exists">· 不在服务器上了</span>
                  </span>
                  <span
                    class="block truncate text-xs text-ink-3"
                    :title="fileParamLine(file)"
                  >
                    {{ fileParamLine(file) }}
                  </span>
                </span>
                <span class="tnum shrink-0 text-2xs text-ink-3">
                  {{ file.size === null ? '' : formatBytes(file.size) }}
                </span>
                <NButton
                  v-if="file.exists"
                  size="tiny"
                  quaternary
                  :title="`预览「${file.filename}」`"
                  @click="previewTarget = { kind: 'order', orderId: order.id, fileId: file.id, title: file.filename }"
                >
                  <template #icon><Eye :size="13" /></template>
                </NButton>
                <NButton
                  v-if="file.exists"
                  size="tiny"
                  quaternary
                  :loading="downloadingId === file.id"
                  :title="`下载「${file.filename}」`"
                  @click="download(file.id, file.filename, file.size ?? undefined)"
                >
                  <template #icon><Download :size="13" /></template>
                </NButton>
              </li>
            </ul>
            <NButton
              v-else-if="canDownload"
              size="small"
              block
              class="mt-3"
              :loading="downloadingId !== null"
              @click="download(order.files?.[0]?.id ?? null, orderFileLabel(order),
                        order.files?.[0]?.size ?? order.file_size ?? undefined)"
            >
              <template #icon><Download :size="14" /></template>
              下载文件（{{ formatBytes(order.file_size) }}）
            </NButton>
            <p v-else-if="order.claimed_by === null" class="mt-3 text-xs text-ink-3">
              尚未接单 · 接单后可下载文件
            </p>

            <!-- 下发打印机：核对完上面的逐份参数，往往就是在这里决定「就是它，打」。
                 成功反馈走事件回执（showReceipt），与订单台/下单成功同一条语言。 -->
            <div v-if="canPrint" class="mt-4 border-t pt-3" style="border-color: var(--border)">
              <div class="flex flex-wrap items-center gap-2">
                <!-- 未下发过：实心黄底黑字（本区块的主推动作）；已下发过：降级成
                     quaternary 黑字 —— 重打是有代价的动作，不该长得像首选。 -->
                <NButton
                  size="small"
                  :type="order.print_sent_time && !order.print_error ? 'default' : 'primary'"
                  :quaternary="!!(order.print_sent_time && !order.print_error)"
                  @click="openPrint"
                >
                  <template #icon><Printer :size="14" /></template>
                  {{ order.print_sent_time && !order.print_error ? '重新下发到打印机' : '下发打印机' }}
                </NButton>
                <span v-if="order.print_sent_time" class="tnum text-xs text-ink-3">
                  上次下发 {{ fullTime(order.print_sent_time) }}
                  <template v-if="order.print_job_id">· 任务号 {{ order.print_job_id }}</template>
                </span>
              </div>
              <p
                v-if="order.print_error"
                class="mt-2 border p-2.5 text-xs leading-5"
                style="border-color: var(--warn); color: var(--warn)"
              >
                上次下发失败：{{ order.print_error }}
              </p>
            </div>
          </section>
        </div>
      </div>

      <section class="panel p-4">
        <h3 class="tech-label mb-4 flex flex-wrap items-center gap-2 text-ink-3 tech-label--cn text-xs">
          操作记录
          <span class="text-ink-3">{{ logs.length }} 条</span>
        </h3>

        <!-- 流水也逐条打出（错峰挂在时间线的根上，每一条是一个直接子元素）。 -->
        <NTimeline v-if="logs.length" :class="staggerClass(revealed)">
          <!-- 倒序（最近的在最上面）：翻这一页最常见的目的是「现在到哪一步了、
               上一步是谁做的」，顺着读反而要先划过一堆旧记录。 -->
          <NTimelineItem
            v-for="log in logs"
            :key="log.id"
            :time="fullTime(log.create_time)"
            :color="LOG_ACTION_COLOR[log.action]"
          >
            <div class="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              <span class="text-sm font-semibold">{{ log.action_label }}</span>
              <span class="text-xs text-ink-3">
                {{ log.actor_nickname ?? '（账号已注销）' }}
              </span>
              <!-- actor_role 走的是对外口径，这里永远不会出现「默认管理员」这种标记 -->
              <RoleTag v-if="log.actor_role" :role="log.actor_role" />
            </div>
            <p v-if="log.detail" class="mt-0.5 break-words text-xs leading-5 text-ink-3">
              {{ log.detail }}
            </p>
          </NTimelineItem>
        </NTimeline>

        <!-- 老订单在这张表里本来就是空的：留痕是这次升级才加的，
             不能拿 orders 那几个时间戳倒推补几条（倒推出来的操作人只会是错的）。
             空态的三个分句也走「键 ···· 值」，与这一页其余的说明同一个骨架。 -->
        <div v-else class="measure flex flex-col gap-2">
          <div class="field field--cn">
            <span class="field__k">这一单</span>
            <span class="field__lead" />
            <span class="field__v">暂无操作记录</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">留痕功能</span>
            <span class="field__lead" />
            <span class="field__v">晚于订单本身</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">升级前的步骤</span>
            <span class="field__lead" />
            <span class="field__v">不做倒推补录</span>
          </div>
        </div>
      </section>
    </template>

    <!-- 下发确认：与订单台共用 PrintDispatchDialog（打印机手选 + 文件逐份过目）。 -->
    <PrintDispatchDialog
      :show="printTarget !== null"
      :order="printTarget"
      :printers="printerStatuses"
      @close="printTarget = null"
      @dispatched="onPrintDispatched"
    />
    <FilePreviewDialog :target="previewTarget" @close="previewTarget = null" />
  </div>
</template>
