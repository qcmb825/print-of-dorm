<script setup lang="ts">
/** 学生下单：选文件**或用预设打印服务** + 打印选项，上传成功后把单号放大展示 ——
 *  那是学生真正要记住的东西。
 *
 *  两条下单路径互斥，而且是在**服务端**互斥的：用了预设就不许带文件
 *  （routes/orders.py 的 api_create_preset_order 见到 request.files 直接 400，
 *  分片上传那三条路也各自挡了一道）。这里把上传框藏起来只是让人看不见它，
 *  不是那条规矩本身 —— 谁都能手搓一个带文件的请求打过来。
 *
 *  ## 上传与下单是**两步**（2026-09-24 改）
 *
 *  原先上传完成的那一刻就把单建好了，学生要等下单成功才看到「预估 ¥x.xx」——
 *  而价格恰恰是他最想知道的事。现在：
 *
 *    选完文件 → 立刻自动预上传（只是传上去，**没有订单**）→ 拿到 file_token
 *             → 只要改了类型/份数/单双面，就请服务端重算一次预估价
 *             → 点「提交订单」才真的建单
 *
 *  页数由服务端从文件里数（客户端报上来的数不可信，见 pricing 模块注释第②条），
 *  公式也只有服务端一份（前端不镜像 —— 镜像必然漂移，而漂了不报错，
 *  只是页面上的数字开始说谎）。
 *
 *  上传分两条路，由 `prepareUpload()` 按文件大小自动选：
 *  小文件走单请求直传；大文件切 8MB 分片。原因见 utils/chunkedUpload.ts 顶部的注释。
 *  预设那条路根本没有文件，报价走预设自己的纸与价。
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  Box,
  CircleCheck,
  Eye,
  FileText,
  Hash,
  History,
  Layers,
  Loader2,
  Printer,
  ReceiptText,
  Rocket,
  ScanEye,
  TriangleAlert,
  Upload,
  X,
} from '@lucide/vue'
import PageHeader from '@/components/PageHeader.vue'
import DotsProgress from '@/components/DotsProgress.vue'
import FilePreviewDialog, { type PreviewTarget } from '@/components/FilePreviewDialog.vue'
import PriceTableDialog from '@/components/PriceTableDialog.vue'
import StageHead from '@/components/StageHead.vue'
import {
  NButton,
  NFormItem,
  NInput,
  NInputNumber,
  NRadioButton,
  NRadioGroup,
  NSelect,
  NUpload,
  NUploadDragger,
  useMessage,
  type UploadFileInfo,
} from 'naive-ui'
import { useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import { showReceipt } from '@/composables/transition-receipt'
import { pulseDecor, useBreakerTrip, useTypewriter, useValueTick } from '@/composables/motion'
import {
  announceFreshOrder,
  clampIn,
  motionMs,
  play,
  tripBand,
} from '@/composables/page-motion'
import { chunkApi, orderApi, printOptionsApi, authApi } from '@/api/endpoints'
import type {
  ChunkSession,
  EstimateFileQuote,
  EstimateResponse,
  PriceItem,
  PrintPreset,
} from '@/api/types'
import {
  CHUNK_THRESHOLD,
  pendingUploads,
  prettySize,
  prepareUpload,
} from '@/utils/chunkedUpload'
import { pickupCodeLabel } from '@/utils/format'
import { COPIES_DEFAULT, COPIES_MAX, COPIES_MIN } from '@/utils/validators'

const message = useMessage()
/** 提交失败的跳闸（见 base.css 的 .trip）。 */
const { tripped: submitTripped, trip: tripSubmit } = useBreakerTrip()
/** 下单表单本体：跳闸的边框闪要打在它身上。 */
const submitPanel = ref<HTMLElement | null>(null)
/** 页面根节点：文件块、拖拽区都从它上面按标记找（WAAPI 要拿的是真实元素）。 */
const rootEl = ref<HTMLElement | null>(null)
/** 「提交订单」那一颗：下单成功的那一拍在它身上落一下章。 */
const submitBtn = ref<InstanceType<typeof NButton> | null>(null)
/** 这一页还在不在。下单成功之后换页之前留了一拍（见 announceOrders）；
 *  这一拍里用户要是自己先去了别处，就不该再把人拽回订单页。 */
let alive = true

/** 与后端 config.ALLOWED_EXTENSIONS 对齐；只用于提前拦掉白名单外的文件，省一次大文件上传。
 *  真正的把关在服务端（上传接口会再校验一次）。 */
const ACCEPT = '.pdf,.jpg,.jpeg,.png,.doc,.docx'

/** 下单方式。'preset' 时整块文件上传区都不渲染，这份 ref 是唯一的开关。 */
type OrderMode = 'file' | 'preset'
const mode = ref<OrderMode>('file')

const fileList = ref<UploadFileInfo[]>([])
const duplex = ref<'single' | 'double'>('single')
const remark = ref('')
const copies = ref<number>(COPIES_DEFAULT)
/** 选的**价目项**（v20 起取代"颜色 + 纸张"两个下拉）：
 *  纸张、类型、单价都在这一条里，颜色由它决定（服务端从价目项取 color_type）。 */
const priceItemId = ref<number | null>(null)
/** 选中的预设 id。null = 还没选，这时不允许提交（不能替学生挑一条）。 */
const presetId = ref<number | null>(null)
const router = useRouter()
const submitting = ref(false)
/** 服务端还留着的未完成上传，进页面时提醒一句 */
const pending = ref<ChunkSession[]>([])
/** 服务端给的启用中预设与纸张 */
const presets = ref<PrintPreset[]>([])
const priceItems = ref<PriceItem[]>([])
/** 预设/纸张清单没拉到时的提示语。清单为空**不等于**没有可选项 ——
 *  这两种情况在下拉框里长得一模一样（都是空的），但一个是「还没配置」、
 *  一个是「网络出问题了」。不给提示的话，学生只会以为这功能不存在。 */
const optionsError = ref('')
const optionsLoading = ref(true)
/** 下单成功后的回执（类型与 announceOrders 的入参是同一个 —— 两处各写一份，
 *  加一个字段时必然会漏掉一处，而漏掉的那处不报错，只是那一格不显示）。 */
const receipt = ref<ReceiptOrder[] | null>(null)

/* ---------- 实时预估（见文件开头那段「上传与下单是两步」）----------
 *
 *  quote 是**整单**的报价：一次请求把这一批文件全带上（每份带自己的档位 /
 *  份数 / 单双面），服务端回的 `files` 是逐份明细（每份自己的小计），
 *  顶层 `price` 是这**一张单**的合计。
 *
 *  ⚠️ 不再按参数分组试算，也不再一份一次请求 —— 一张单里的每一份参数可以不同，
 *  那正是 v24 要表达的「多份一个号」；分组是上一版（多份多个号）的遗留。
 */

/* ---------- 选中的文件：**一批**（2026-09-28 起支持一次选多份）----------
 *
 *  每一份文件带**自己的一套打印选项**（档位 / 份数 / 单双面）和自己的预上传状态 ——
 *  学生要的就是「一次传几份，各打各的」。
 *
 *  提交时**不再按参数分组**：这一批只发一个 group，也就是**一张订单、一个单号**；
 *  每份自己的参数随它一起提交，服务端按份记录（见 PreparedOrderFile）。
 *  上一版把不同参数拆成几张单，学生要跑几趟取件 —— 那是这一版要消掉的事。
 *
 *  NUpload 只管「选了哪些文件」（fileList），打印参数与上传状态都在 rows 上：
 *  两边各存一份参数的话，删掉一份文件时总有一边不知道。
 */
type FileRow = {
  /** NUpload 的文件 id（字符串形式）——两边的唯一纽带 */
  key: string
  file: File
  name: string
  size: number
  status: 'uploading' | 'ready' | 'failed'
  /** 预上传换回来的凭据。**提交时用它，不用再把文件传一遍**。 */
  token: string | null
  pages: number | null
  percent: number
  error: string
  /** 分片会话 id（大文件才有）—— 组件卸载时要能取消它，别占着额度 */
  uploadId?: string | null
  priceItemId: number | null
  copies: number
  duplex: 'single' | 'double'
  /** 这一份在**传完之前**就被学生移除了。
   *
   *  为什么需要这个标记：`rows` 只是数组，移除就是把它摘掉，而预上传的
   *  Promise 闭包里仍握着这个对象 —— token 可能几百毫秒后才回来。
   *  不标记的话那份 token 永远没人认领，服务端的 `.pending` 文件一直占着
   *  「每账号最多几份」的额度，而学生以为他已经把这份删掉了。 */
  removed?: boolean
}
const rows = ref<FileRow[]>([])
/** 正在上传的那一份。上传是串行的，所以同一时间只有一份在动。 */
const activeRowKey = ref<string | null>(null)

/** 一次最多几份：**用服务端给的那个数**（/api/print-options 的 batch_max_files），
 *  不在前端写死 —— 服务端配成 5 而这里写 10 的话，学生会选满 10 份、传完，
 *  在最后一步才被拒。拉不到清单时退回 1（保守：宁可他一份份传）。 */
const batchMax = ref(1)

const uploading = computed(() => rows.value.some((item) => item.status === 'uploading'))
const readyRows = computed(() => rows.value.filter((item) => item.status === 'ready' && item.token))

/** 每一份都传完了（而且至少选了一份）：分段头上「第一段齐了」的口径。 */
const filesDone = computed(
  () => rows.value.length > 0 && readyRows.value.length === rows.value.length,
)

const quote = ref<EstimateResponse | null>(null)
const quoting = ref(false)
/** 防抖用的定时器：份数是输入框，连着按上下箭头会一秒打出七八次请求。 */
let quoteTimer: number | null = null
/** 试算的请求序号闸门（口径同 OrdersView / MyOrdersView 的 requestSeq）。
 *  350ms 防抖挡不住「改完档位立刻改份数」这类组合：两个请求都在飞，
 *  先发的那个若后到，就会把 quote / quotes 整体盖回旧参数的值 ——
 *  学生看到的是「我把份数从 1 改成 3，价格反而退回去了」。 */
let quoteSeq = 0

const usingPreset = computed(() => mode.value === 'preset')
const selectedPreset = computed(
  () => presets.value.find((item) => item.id === presetId.value) ?? null,
)

const presetOptions = computed(() =>
  presets.value.map((item) => ({ label: item.content, value: item.id })),
)
/** 价目项下拉。标签里带上**单价**：这一屏是学生下单前唯一一次看到价格的地方
 *  （价目表弹窗是「想细看才点」的补充，不是必经之路）。
 *  双面价为空 = 这一档不支持双面，标签里明写，选完之后双面单选也会禁用。 */
const priceItemOptions = computed(() =>
  priceItems.value.map((item) => {
    const price = item.price_double === null
      ? `单面 ¥${item.price_single.toFixed(2)} · 不支持双面`
      : `单面 ¥${item.price_single.toFixed(2)} / 双面 ¥${item.price_double.toFixed(2)}`
    const note = item.note ? ` · ${item.note}` : ''
    const name = item.label ?? `${item.paper} · ${item.kind}`
    return { label: `${name}（${price}${note}）`, value: item.id }
  }),
)

/** 某一档支不支持双面（按行问：每份文件可能选的是不同的档）。 */
function duplexAllowedFor(itemId: number | null): boolean {
  if (itemId === null) return true
  const item = priceItems.value.find((entry) => entry.id === itemId)
  // 找不到那一档（被停用了）时**不禁用**：服务端会在试算里把 duplex 归正成
  // single 并回给前端，界面跟着它改 —— 那一条路比在这里猜要准。
  return item ? item.price_double !== null : true
}

/** 预设模式下、且那条服务**绑了**档位 → 这一格变成只读。
 *
 *  与后端 orders.resolve_preset_item 是同一个判据：绑了就以预设为准，
 *  请求里带的 price_item_id 一律忽略。两边各写一套的话，会出现
 *  「界面让学生选、服务端却不理」这种谁也说不清的状态。 */
const presetBoundItem = computed(() =>
  usingPreset.value && selectedPreset.value?.price_item_id ? selectedPreset.value : null,
)

/** 这一档支不支持双面。不支持时把双面单选禁掉 —— 而不是让学生选了再被服务端改回单面
 *  （那样他看到的选项和最终计价就不是一回事）。 */
const duplexAllowed = computed(() => {
  // 预设指定了档位时以那一档为准。它可能不在 priceItems 里（那一档被停用后
  // 学生端就拿不到了），这时**不禁用**双面：服务端会在试算里把 duplex 归正成
  // single 并回给前端，界面跟着它改 —— 那一条路比在这里猜要准。
  if (presetBoundItem.value) {
    const bound = priceItems.value.find((item) => item.id === presetBoundItem.value?.price_item_id)
    return bound ? bound.price_double !== null : true
  }
  return duplexAllowedFor(priceItemId.value)
})

/** 大文件才会走分片：把这一批里所有要走分片的文件加起来，告诉学生「会分几片」，
 *  免得他以为卡住了。阈值取 utils/chunkedUpload 导出的那一个 —— 那里决定真的走不走分片。 */
const chunkCount = computed(() =>
  rows.value.reduce((total, row) => {
    if (row.size <= CHUNK_THRESHOLD) return total
    return total + Math.ceil(row.size / CHUNK_THRESHOLD)
  }, 0),
)

/** 能不能提交。分两种模式各算一次，别合成一个布尔表达式 ——
 *  按钮上要显示的「为什么按不动」是两套完全不同的话。
 *
 *  文件模式多一道「文件必须已经传完」：预上传是**自动**跑的（选完文件就传），
 *  所以学生完全有可能在传完之前就点了提交 —— 那时 token 还不存在，
 *  建单接口会顶回来。在这一句里挡掉，比让他点一次、再看到一屏报错要好。 */
const blockReason = computed<string | null>(() => {
  if (submitting.value) return null
  if (usingPreset.value) {
    if (!presets.value.length) return '管理员未配置预设打印服务'
    if (presetId.value === null) return '尚未选择预设打印服务'
    return null
  }
  if (!rows.value.length) return '尚未选择文件'
  if (uploading.value) return '文件上传中 · 传完即可提交'
  if (rows.value.some((item) => item.status === 'failed')) return '有文件没传完 · 可重试上传'
  if (!readyRows.value.length) return '文件还没传完 · 重新选择一次'
  return null
})

/** 三段各自的进度，交给分段头在变化的那一拍演一下（见 StageHead 的 state）。
 *  口径只有两条，都取自页面上已经成立的事实，不另立一套判断：
 *  · 第一段齐了 = 选定了预设，或每一份文件都传完了；
 *  · 第三段轮到了 = 提交按钮按得动（blockReason 为空；提交中的那一下不算）。
 *  第二段夹在两者之间：第一段齐了它才开场，按钮按得动它就算齐。 */
const stageState = computed(() => {
  const firstDone = usingPreset.value ? presetId.value !== null : filesDone.value
  const submittable = blockReason.value === null && !submitting.value
  return {
    first: firstDone ? ('done' as const) : ('active' as const),
    second: !firstDone ? undefined : submittable ? ('done' as const) : ('active' as const),
    third: submittable ? ('active' as const) : undefined,
  }
})

async function loadOptions(): Promise<void> {
  optionsLoading.value = true
  optionsError.value = ''
  try {
    const data = await printOptionsApi.load()
    presets.value = data.presets ?? []
    priceItems.value = data.price_items ?? []
    // 一次最多几份**由服务端给**（见 PrintOptionsResponse.batch_max_files）：
    // 前端不写死，否则服务端调小了这里还在放行。
    if (typeof data.batch_max_files === 'number' && data.batch_max_files > 0) {
      batchMax.value = data.batch_max_files
    }
  } catch (error) {
    optionsError.value = error instanceof ApiError ? error.message : '打印选项读取失败'
  } finally {
    optionsLoading.value = false
  }
}

async function refreshPending(): Promise<void> {
  pending.value = await pendingUploads()
}

/** 放弃某一份未完成的上传，腾出额度 */
async function cancelSession(uploadId: string): Promise<void> {
  try {
    await chunkApi.cancel(uploadId)
    const row = rows.value.find((item) => item.uploadId === uploadId)
    if (row) row.uploadId = null
    message.success('上传已终止 · 额度已释放')
    await refreshPending()
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '终止未完成 · 稍后重试')
  }
}

/** 组件卸载时：把还在进行的分片会话都取消、把已经拿到手的 token 都丢掉，
 *  避免残留占用额度。 */
onBeforeUnmount(() => {
  alive = false
  for (const row of rows.value) {
    if (row.uploadId) void chunkApi.cancel(row.uploadId).catch(() => {})
    // 这一页已经离开，不会有人再为这些 token 建单了：不丢弃的话，服务端那几份
    // `.pending` 文件要一直占着「每账号最多几份」的额度，直到惰性清理把 TTL 到期
    // 的扫掉 —— 而学生只是「返回上一步改了个参数」。
    // 发完即走（不 await、失败吞掉）：卸载钩子里等网络返回会把路由跳转拖住。
    if (row.token) void orderApi.discardPrepared([row.token]).catch(() => {})
  }
  // 防抖定时器也要停掉：组件都没了还去打一次试算，纯属白跑一趟。
  if (quoteTimer !== null) window.clearTimeout(quoteTimer)
})

function reset(): void {
  fileList.value = []
  rows.value = []
  clearQuote()
  remark.value = ''
  presetId.value = null
  mode.value = 'file'
  // formTouched 一起复位：applyDefaults 只在没动过表单时才生效，不复位的话
  // 「再下一单」的兜底路径（跳转失败留在原地）里，表单会沿用上一单的手改值，
  // 而提示还写着「已按默认参数预填」—— 那句话就成了假的。
  // 这层守卫真正防的是挂载时 prefs 慢到的竞态；reset 时 prefs 早已就位，无副作用。
  formTouched.value = false
  // 打印参数回到**偏好里的默认值**（而不是写死的黑白/单面/1 份）：
  // 下第二单时把自己设过的默认值丢掉，那个设置就等于不存在。
  applyDefaults()
}

/* ---------- 偏好里的「默认打印参数」 ----------
 *
 *  它只当**表单初值**（服务端 prefs.py 那条注释讲的就是这件事）：
 *  服务端绝不替用户补参数，学生交上来的就是表单里那个值。
 *  两边都默认的话，「没选」和「选了默认」就分不开，计费时会为
 *  「这份到底是不是彩色」吵架。
 *
 *  表单初值而非锁定值：预填之后学生照样能改，改完这一单按改后的走，
 *  默认值本身不动（要改默认值得去设置页 / 机器人「默认 …」命令）。
 */
const formDefaults = ref<{
  duplex: 'single' | 'double' | null
  copies: number
  priceItemId: number | null
}>({ duplex: null, copies: COPIES_DEFAULT, priceItemId: null })

/** 有没有真的用过默认值。用来决定要不要显示那句「已按你的默认参数预填」——
 *  没设过默认值的人也看到这句话，会去找一个自己从没设过的东西。 */
const defaultsApplied = computed(() => {
  const d = formDefaults.value
  return !!(d.duplex || d.priceItemId || d.copies !== COPIES_DEFAULT)
})

/** 表单里有没有被用户动过。预填**只填空着的字段** ——
 *  偏好和纸张清单是两个请求，慢的那几百毫秒里用户完全可能已经点好了颜色，
 *  这时再套一次默认值就是「我选的怎么自己变了」（前端审计抓到）。 */
const formTouched = ref(false)

function applyDefaults(): void {
  const d = formDefaults.value
  if (!formTouched.value) {
    duplex.value = d.duplex ?? 'single'
    copies.value = d.copies
    priceItemId.value = d.priceItemId
  }
}

async function loadPrefs(): Promise<void> {
  try {
    const response = await authApi.prefs()
    const saved = response.prefs
    formDefaults.value = {
      // 只认这两个值：库里存了别的东西（手改过库、旧版本留下的）时当作「没设」，
      // 塞进 NRadioGroup 会变成一个选不中的状态，看着像坏了。
      duplex: saved.default_duplex === 'single' || saved.default_duplex === 'double'
        ? saved.default_duplex
        : null,
      copies: typeof saved.default_copies === 'number' ? saved.default_copies : COPIES_DEFAULT,
      priceItemId: saved.default_price_item_id ?? null,
    }
    applyDefaults()
  } catch {
    // 拉不到就按硬编码初值走：默认参数本来就是个锦上添花的东西，
    // 为它弹一个错误反而像是下单页坏了。
  }
}

/** 选了价目项：把「用户动过表单」标上，并在这一档不支持双面时把 duplex 拨回单面 ——
 *  否则会留下一个「选项是双面、这一档却打不了双面」的状态，提交时被服务端改回单面，
 *  而屏幕上还写着双面（价钱却按单面算）。 */
function onItemChange(): void {
  formTouched.value = true
  if (!duplexAllowed.value) duplex.value = 'single'
}

/** 价目表弹窗 */
const priceTableOpen = ref(false)

/** 预设附带文档的预览弹窗（null = 不显示）。 */
const previewTarget = ref<PreviewTarget | null>(null)

/** 试算的输入变了就重算。**350ms 防抖**：份数是数字输入框，
 *  连点上下箭头会一秒打出七八个请求，而每一次都要服务端读一遍文件页数。 */
function scheduleQuote(): void {
  if (quoteTimer !== null) window.clearTimeout(quoteTimer)
  quoteTimer = window.setTimeout(() => {
    quoteTimer = null
    void refreshQuote()
  }, 350)
}

/** 逐份报价明细（服务端 EstimateResponse.files）。
 *  一份一条，带它自己的页数、小计与归正后的参数 —— 页面上每份小计就从这里取。
 *  **不是「一组一条」**：整单只有一张，明细按份给。 */
const quotes = ref<EstimateFileQuote[]>([])

/** 文件集或下单路径变了：作废旧请求并立刻撤下旧报价。
 *  同一批文件只改档位 / 份数 / 单双面时不走这里，旧报价会留到新响应回来。 */
function clearQuote(): void {
  ++quoteSeq
  if (quoteTimer !== null) {
    window.clearTimeout(quoteTimer)
    quoteTimer = null
  }
  quoting.value = false
  quote.value = null
  quotes.value = []
}

async function refreshQuote(): Promise<void> {
  // 先领一个序号：回来时若不是最新那一次，连同 loading 与失败提示一起丢掉。
  const mySeq = ++quoteSeq
  // 预设模式：一条服务一次报价（没有文件，也就没有分组这回事）。
  if (usingPreset.value) {
    quotes.value = []
    if (presetId.value === null) {
      quote.value = null
      quoting.value = false
      return
    }
    quoting.value = true
    try {
      const data = await orderApi.estimate({
        preset_id: presetId.value,
        copies: copies.value ?? COPIES_DEFAULT,
        duplex: duplex.value,
        price_item_id: priceItemId.value,
      })
      if (mySeq !== quoteSeq) return
      quote.value = data
      //    服务端归正过的单双面要跟着改回来：这一档不支持双面时它会回 single，
      //    而屏幕上还写着「双面」的话，学生看到的选项和计价就不是一回事了。
      //    预设单只有一份，'mixed' 在语义上不会出现；但类型上是宽的那个联合
      //    （OrderDuplex），所以只认 single / double，其余一律不动 —— 不猜。
      if (data.duplex === 'single' || data.duplex === 'double') {
        if (data.duplex !== duplex.value) duplex.value = data.duplex
      }
    } catch {
      //    试算失败**不报错**：它是锦上添花的东西，为它弹一个红条会让下单页看着像坏了。
      //    界面上那句「暂时算不出预估」已经把状态说清楚了。
      //    旧请求的失败更是不能盖在新结果上（同一条序号闸门）。
      if (mySeq === quoteSeq) quote.value = null
    } finally {
      //    转圈也只由最后一次请求收尾：被丢弃的旧响应提前灭掉它，
      //    估算中的读数会在新数据到达前先「亮一下」。
      if (mySeq === quoteSeq) quoting.value = false
    }
    return
  }

  // 文件单：**一次请求把这一批全带上**，每份带自己的档位 / 份数 / 单双面。
  // 服务端回的 `files` 是逐份小计，顶层 `price` 是这**一张单**的合计。
  // 这里原先按参数分组、一组一次请求 —— 那套对应「多份拆成多个单号」，
  // 而这一版一次提交只建一张单，分组在服务端也已经不再做。
  if (!readyRows.value.length) {
    quote.value = null
    quotes.value = []
    quoting.value = false
    return
  }
  quoting.value = true
  try {
    const data = await orderApi.estimate({
      files: readyRows.value.map((row) => ({
        file_token: row.token as string,
        price_item_id: row.priceItemId,
        copies: row.copies,
        duplex: row.duplex,
      })),
    })
    if (mySeq !== quoteSeq) return
    quote.value = data
    quotes.value = data.files ?? []
    // 归正过的单双面要写回**那一份**（这一档不支持双面时服务端会给回 single）。
    // 按 file_token 对号，不能拿顶层 duplex 一把刷：多份时顶层可能是 'mixed'，
    // 而每份自己的 duplex 只会是 single / double。
    for (const row of readyRows.value) {
      const one = quotes.value.find((item) => item.file_token === row.token)
      if (one && one.duplex !== row.duplex) row.duplex = one.duplex
    }
  } catch {
    if (mySeq === quoteSeq) {
      quote.value = null
      quotes.value = []
    }
  } finally {
    if (mySeq === quoteSeq) quoting.value = false
  }
}

/** 整单的预估合计。**直接用服务端给的顶层 price**，不在前端把各份小计相加 ——
 *  有一份算不出时服务端那个和就是 null，前端自己相加只会得出一个漏算了某几份、
 *  却看着很像真的总数（与「est_price 不是价格」同一条纪律：一个自己拼出来的
 *  数字，没人能说清它是怎么来的）。 */
const quoteTotal = computed<number | null>(() => quote.value?.price ?? null)

const quoteText = computed(() => {
  // 「估算中」只在**一次响应都还没有**时出现：改一个参数就闪一下「估算中」，
  // 已经显示的合计会跟着闪，读起来像价格在乱跳。
  if (quoting.value && !quote.value) return '估算中'
  const total = quoteTotal.value
  if (total === null) return quote.value ? '合计暂不显示' : '暂时算不出预估'
  return `预估 ¥${total.toFixed(2)}`
})

/** 试算金额的"打价签"：值真的变了才逐字打一遍。
 *  skipFirst：首次拿到报价是"数据到达"，不该像刚算出来一样打一遍。 */
const { text: quoteTyped, typing: quoteTyping } = useTypewriter(() => quoteText.value, {
  skipFirst: true,
})
/** 打完最后一下亮一档，把"这一签是刚算出来的"说完。 */
const quoteLanded = useValueTick(() => quoteText.value)

const quoteHint = computed(() => {
  const data = quote.value
  if (!data) return ''
  // 有哪一份算不出价时，合计一律不显示（见 quoteText），这里把原因说到底：
  // 一句「合计暂不显示」比一个少算了几份的数字安全得多，后者会被当真。
  // 逐份的原因与「这一份暂时算不出」在各自那一行（见 rowQuoteText）。
  if (data.price === null) {
    const parts = ['部分文件算不出，合计暂不显示']
    const failing = quotes.value.find((item) => item.price === null)
    if (failing?.hint) parts.push(failing.hint)
    parts.push('以管理员核定为准')
    return parts.join(' · ')
  }
  const parts: string[] = []
  if (data.pages !== null) {
    // 顶层页数是**整单各份页数之和**（每份的份数不乘进页数），所以措辞不能写
    // 「按 N 页」—— 多份时那句话会被读成「这一单只有 N 页」。
    const portions = usingPreset.value ? 1 : readyRows.value.length
    parts.push(portions > 1 ? `各份合计 ${data.pages} 页` : `共 ${data.pages} 页`)
  }
  // 逐份小计写在每一份自己那一行下面（见 rowQuoteText），这里不再重复：
  // 同一批数字出现两处，改参数时两处一起跳，反而更难读。
  parts.push('以管理员核定为准')
  return parts.join(' · ')
})

/** 某一份的报价。按 file_token 对号 —— 行与 quotes 之间没有别的稳定 id
 *  （行的 key 是 NUpload 给的，服务端不认识它）。 */
function rowQuote(row: FileRow): EstimateFileQuote | null {
  if (!row.token) return null
  return quotes.value.find((item) => item.file_token === row.token) ?? null
}

/** 这一份的小计文案。算不出就说「算不出」—— 既不显示一个数，也不留白：
 *  留白会被读成「还没轮到这一份算」。 */
function rowQuoteText(row: FileRow): string {
  if (quoting.value && !quotes.value.length) return '估算中'
  const one = rowQuote(row)
  if (!one) return ''
  if (one.price === null) return '这一份暂时算不出'
  return `小计 ¥${one.price.toFixed(2)}`
}

/** 这一批**只生成一张单**（一个单号），所以这里不再有「分组」这一步。
 *
 *  上一版有一个 groupReadyRows()，按（档位 + 份数 + 单双面）把文件分进几个组、
 *  一组一张单 —— 后果是学生一次传 5 份却拿到两三个单号，要跑几趟取件。
 *  现在每份参数随那一份提交（PreparedOrderFile），整批就是一个 group。
 *  这也是「一组 = 一张订单」这句话唯一还成立的地方。
 */

/** 把一份文件传上去换 token。**它不下单** ——
 *  服务端据此数出页数（页数只能在服务端数：客户端报上来的数直接进公式，不可信）。 */
async function prepareRow(row: FileRow): Promise<void> {
  row.status = 'uploading'
  row.error = ''
  row.percent = 0
  row.token = null
  row.pages = null
  activeRowKey.value = row.key
  try {
    const data = await prepareUpload(
      row.file,
      (state) => {
        row.percent = state.percent
      },
      (uploadId) => {
        row.uploadId = uploadId
      },
    )
    row.uploadId = null
    row.token = data.file_token
    row.pages = data.pages
    row.status = 'ready'
    // 传完之前这一份就被移除了（removeRow 打的标记）：这一页不会再为它下单，
    // token 立刻丢掉，否则服务端那份 `.pending` 文件一直占着额度。
    if (row.removed) void orderApi.discardPrepared([row.token]).catch(() => {})
  } catch (error) {
    row.uploadId = null
    row.status = 'failed'
    row.error = error instanceof ApiError ? error.message : '文件上传未完成'
    if (error instanceof ApiError && error.status === 429) {
      // 额度已满：刷新 pending 列表，让顶部的「放弃这次上传」入口可见
      void refreshPending()
    }
  } finally {
    activeRowKey.value = null
  }
}

/** 串行上传这一批（一次只有一份在动：并行传几份大文件会把上行带宽分光，
 *  而进度条也就看不出哪一份在走了）。 */
async function prepareRows(keys: string[]): Promise<void> {
  for (const key of keys) {
    const row = rows.value.find((item) => item.key === key)
    if (row && row.status !== 'ready') await prepareRow(row)
  }
  void refreshPending()
  scheduleQuote()
}

/** 选完文件（多选就是一次进来好几份）：建行 + 预上传 + 按偏好预填参数。 */
function onFileChange(options: {
  file: Required<UploadFileInfo>
  fileList: Required<UploadFileInfo>[]
  event?: Event | ProgressEvent
}): void {
  const id = String(options.file.id)
  //    Naive 的 event 是 DOM 事件或 'remove' 这类**字符串动作**（类型上写的是 Event，
  //    实际回调时会塞动作名进来）。这里只关心「这一份是不是被移除了」，
  //    所以按字符串比 —— 与 Naive 自己的文档口径一致。
  if (String(options.event) === 'remove') {
    removeRow(id)
    return
  }
  if (rows.value.some((row) => row.key === id)) return
  const file = options.file.file
  if (!file) return
  clearQuote()
  rows.value.push({
    key: id,
    file,
    name: file.name,
    size: file.size,
    status: 'uploading',
    token: null,
    pages: null,
    percent: 0,
    error: '',
    uploadId: null,
    priceItemId: formDefaults.value.priceItemId,
    copies: formDefaults.value.copies,
    duplex: formDefaults.value.duplex ?? 'single',
  })
  void prepareRows([id])
  dropPunch()
}

/** 落件：拖拽区往里沉一沉，再咬合着弹回来 —— 「放进去了」的那一下应答
 *  （按下与回弹是同一套手势，曲线取 clamp）。减少动效下不播，文件块自己会入位。 */
function dropPunch(): void {
  const dragger = rootEl.value?.querySelector<HTMLElement>('.n-upload-dragger')
  if (!dragger) return
  play(
    dragger,
    [
      { transform: 'translate3d(0, 2px, 0) scale(0.985)' },
      { transform: 'none' },
    ],
    { dur: '--motion-dur-clamp', durFallback: 320, ease: '--motion-ease-clamp' },
  )
}

/** 从这一批里拿掉一份：内存、NUpload 的列表、以及**服务端那份没下单的预上传文件**
 *  一起清掉。最后一件不能省 —— 它一直占着「每账号最多几份」的额度，
 *  而学生以为他已经把这份删了。 */
function removeRow(key: string): void {
  const row = rows.value.find((item) => item.key === key)
  // 先打标记、再把它从数组里摘掉：预上传的 Promise 闭包里仍握着这个对象，
  // token 可能几百毫秒后才回来（直传途中被移除就是这种情形）。
  // 只按「token 已存在」去丢弃，那一份的 token 就成了没人认领的孤儿。
  if (row) row.removed = true
  rows.value = rows.value.filter((item) => item.key !== key)
  fileList.value = fileList.value.filter((item) => String(item.id) !== key)
  // 已经拿到 token 的：立刻还回额度；token 还没回来的交给 prepareRow 里那句 removed 判定。
  if (row?.token) void orderApi.discardPrepared([row.token]).catch(() => {})
  if (row?.uploadId) void chunkApi.cancel(row.uploadId).catch(() => {})
  clearQuote()
  scheduleQuote()
}

/* ---------- 文件块的落座与跳闸（走纸）----------
 *  每一份文件是一块白面：传完的那一拍它「落座」—— 从略高处坐下来、结尾硬停（--motion-ease-seat），
 *  四周闪一圈古铜 —— 「这份进去了」；传失败的那一拍盖上跳闸带（与整块表单提交失败时是同一条
 *  hazard 斜纹，只是盖在这一行上）。行内的「共 N 页」「上传中」文字本来就在说明状态，
 *  这两下只是把「是这一份」指出来。都走 WAAPI（composables/page-motion），减少动效下不播。
 *
 *  逐份比对而不是整体 watch：上传是串行的，同一时刻只有一份在变状态。 */
const rowStatus = new Map<string, FileRow['status']>()

function rowEl(key: string): HTMLElement | null {
  return rootEl.value?.querySelector<HTMLElement>(`[data-row="${key}"]`) ?? null
}

watch(
  () => rows.value.map((row) => row.status),
  () => {
    rows.value.forEach((row) => {
      const previous = rowStatus.get(row.key)
      rowStatus.set(row.key, row.status)
      if (previous === undefined || previous === row.status) return
      // 等 DOM 换成新状态（进度条换成页数）再演，落座的坐的是「传完之后」的那一块。
      void nextTick(() => {
        const el = rowEl(row.key)
        if (!el) return
        if (row.status === 'ready') {
          play(
            el,
            [
              { transform: 'translate3d(0, -3px, 0)', boxShadow: 'inset 0 0 0 2px var(--accent-text)' },
              { transform: 'none', boxShadow: 'inset 0 0 0 2px var(--accent-text)', offset: 0.45 },
            ],
            {
              dur: '--motion-dur-line',
              durFallback: 520,
              ease: '--motion-ease-seat',
              fill: 'none',
            },
          )
        } else if (row.status === 'failed') {
          tripBand(el)
        }
      })
    })
  },
)

/** 把某一行的打印参数套到这一批的所有文件上。
 *  一次选 5 份、参数都一样时，这是学生唯一需要按的那一下。 */
function applyRowToAll(row: FileRow): void {
  for (const item of rows.value) {
    item.priceItemId = row.priceItemId
    item.copies = row.copies
    item.duplex = duplexAllowedFor(row.priceItemId) ? row.duplex : 'single'
  }
  message.success('已应用到全部 %d 份'.replace('%d', String(rows.value.length)))
  scheduleQuote()
}

/** 换路径（文件 ↔ 预设）：两边都清一次。 */
watch(mode, () => {
  clearQuote()
  if (usingPreset.value) {
    if (presetId.value !== null) scheduleQuote()
  } else if (rows.value.some((item) => item.status !== 'ready')) {
    void prepareRows(rows.value.filter((item) => item.status !== 'ready').map((item) => item.key))
  } else if (rows.value.length) {
    scheduleQuote()
  }
})

/** 换打印服务 → 它的纸与价都变了。 */
watch(presetId, () => {
  clearQuote()
  if (usingPreset.value) scheduleQuote()
})

/** 预设单的那一套参数（文件单选的是**每份自己的**那一套，见 FileRow）。 */
watch([priceItemId, copies, duplex], () => scheduleQuote())

/** 一条回执：一张订单 + 它挂着哪几份文件。 */
type ReceiptOrder = {
  code: string
  /** 档位名快照（「A4 70g · 黑白」），没选档时是空串 */
  label: string
  files: string[]
  estPrice: number | null
}

/** 下单成功后的那一套：先出跨换场的回执，再跳到我的订单。
 *
 *  和登录成功走的是同一条（components/TransitionReceipt.vue 的 event 档）：
 *  回执压在换场覆盖层之上、跨过换场留在屏幕上，覆盖层自己的中心读数在回执期间让位
 *  （:root[data-receipt] 那条），所以整场只有一句话。
 *
 *  单号写在回执的补充行上，而不是只留在这一页的成功面板里 ——
 *  面板会跟着跳转一起消失，而回执**跨过换场还在**，学生至少多一秒看清它。
 *  目标页名从路由表取，和守卫算的是同一份事实来源（与 LoginView 一致）。 */
function announceOrders(orders: ReceiptOrder[]): void {
  const first = orders[0]
  // 预估价在这两行里带一下（「预估」两个字不能省，它还不是最终价）：
  // 回执是学生下单后唯一会认真看的一屏，而金额正是他此刻最想知道的数字之一。
  // 多张单时给**合计**：他这一批一共大概要花多少，比逐张念更贴近他想知道的事。
  const prices = orders.map((order) => order.estPrice).filter((value): value is number => value !== null)
  const estimate = prices.length
    ? ` · 预估 ¥${prices.reduce((sum, value) => sum + value, 0).toFixed(2)}${orders.length > 1 ? '（合计）' : ''}`
    : ''
  // 一次提交只出一张单（一个单号）。回执第一句就要把「几份、一个号」说清 ——
  // 学生最怕的正是「我传了 5 份，是不是要跑 5 趟」。
  const portions = first.files.length || 1
  const detail = orders.length === 1
    ? `一张单 · ${portions} 份文件 · 单号 ${pickupCodeLabel(first.code)}${estimate}`
    : `${orders.length} 张订单 · 单号 ${pickupCodeLabel(first.code)} 等${estimate}`
  showReceipt({
    code: 'ORDER SUBMITTED',
    title: orders.length === 1 ? '订单已提交' : `已提交 ${orders.length} 张订单`,
    detail,
    target: (router.resolve('/my-orders').meta.title as string | undefined) ?? '我的订单',
  })
  // 把刚下的单号交给「我的订单」：那一页据此认出哪一行是刚从机器里出来的，
  // 在它入位之后整行扫一遍、把单号逐位读出来（见 composables/page-motion.ts 文件末尾）。
  announceFreshOrder(first.code)
  // 下单成功的一拍，先在本页演完再换页：按钮上落一下章、页面上的装饰回响一次
  // （「有货进来了」，与轮询拿到新数据是同一个动作）。不留这一拍的话，换场的闸板
  // 当帧就合上来，这些全被盖在底下 —— 学生看到的只是「页面换了」，不是「单下成了」。
  clampIn(submitBtn.value?.$el)
  pulseDecor()
  // **不 await**：路由守卫要是抛出来，会被下面那个 catch 逮成"提交失败，请稍后重试" ——
  // 单已经下成了，报一个假的失败比什么都不报更糟。
  window.setTimeout(() => {
    if (alive) void router.push('/my-orders')
  }, motionMs('--motion-dur-slow', 240))
}

/** 去 3D 打印广告页。同上不 await：导航失败不该被当成提交失败。 */
function go3d(): void {
  void router.push('/3d')
}

async function submit(): Promise<void> {
  if (blockReason.value) {
    message.warning(blockReason.value)
    return
  }
  submitting.value = true
  try {
    if (usingPreset.value) {
      const preset = selectedPreset.value
      if (!preset) return
      // 预设单是**一条服务一套参数**（没有文件，所以没有分组这回事）。
      const data = await orderApi.createPresetOrder({
        preset_id: preset.id,
        duplex: duplex.value,
        remark: remark.value.trim(),
        copies: copies.value ?? COPIES_DEFAULT,
        price_item_id: priceItemId.value,
      })
      const orders: ReceiptOrder[] = [{
        code: data.pickup_code,
        label: preset.content,
        files: [],
        // v22 起预设单也可能有预估价（预设价 × 份数，或按附带文档的页数算）；
        // 都没有时仍是 null。
        estPrice: data.est_price,
      }]
      receipt.value = orders
      reset()
      announceOrders(orders)
      return
    }

    //    文件单：文件**早就传上去了**（选完文件就自动预上传），这里只是拿那几个
    //    token 去建单 —— 所以这一下几乎不花时间。
    //    **一次提交只发一个 group = 一张单 = 一个单号**：每份文件带自己的
    //    档位 / 份数 / 单双面（PreparedOrderFile），服务端按份记录。
    //    上一版把参数相同的合并、不同的拆成几张单，那种「多份多个号」已经废掉了。
    if (!readyRows.value.length) return
    const submittedFiles = readyRows.value.map((row) => ({
      file_token: row.token as string,
      filename: row.name,
      price_item_id: row.priceItemId,
      copies: row.copies,
      duplex: row.duplex,
    }))
    const data = await orderApi.createFromPrepared({
      groups: [{
        files: submittedFiles,
        // group 级的那几项是**兜底值**（某一份没带自己的值时才用到）。
        // 类型上 duplex 是必填，所以给第一份的值；它不会盖掉上面逐份的参数。
        duplex: readyRows.value[0]?.duplex ?? 'single',
        remark: remark.value.trim(),
      }],
    })
    //    服务端回的 orders 才是权威（单号、档位名、预估价都是它算的）。
    //    它没给 orders（老服务端）时退回单条那一套 —— 缓存里的旧页面场景。
    //    `data.orders` 仍然按数组读：兼容的那一侧还在，只是这一版只会有一张。
    const first = data.orders?.[0]
    const orders: ReceiptOrder[] = [{
      code: first?.pickup_code ?? data.pickup_code,
      label: first?.price_item_name ?? '',
      files: first?.files ?? submittedFiles.map((item) => item.filename),
      estPrice: first ? first.est_price : data.est_price,
    }]
    receipt.value = orders
    reset()
    announceOrders(orders)
  } catch (error) {
    // 提交失败 = 一次跳闸。上传失败（逐份）不跳：那是单份文件的问题，
    // 行内已经写着原因和重试按钮，整块面板跳一下反而盖住了那行字。
    tripSubmit(submitPanel.value)
    if (error instanceof ApiError && error.status === 429) {
      // 额度已满：刷新 pending 列表，让顶部的「放弃这次上传」入口可见
      void refreshPending()
      message.error('上传额度已满 · 需先终止一份未完成任务')
    } else {
      message.error(error instanceof ApiError ? error.message : '提交未完成 · 稍后重试')
    }
  } finally {
    submitting.value = false
    // 不管成没成，服务端那边的会话状态都变了（成功则清掉，失败则留下一份半成品），
    // 这条提醒要跟着实际情况走。
    void refreshPending()
  }
}

/** 回执上的预估合计（有一张算不出价就不显示总数 —— 报一个漏算的数字比不报更糟）。 */
const receiptEstimate = computed<number | null>(() => {
  const orders = receipt.value
  if (!orders?.length) return null
  if (orders.some((order) => order.estPrice === null)) return null
  return orders.reduce((sum, order) => sum + (order.estPrice ?? 0), 0)
})

onMounted(async () => {
  await Promise.all([refreshPending(), loadOptions(), loadPrefs()])
  // 偏好里的默认价目项可能已经被管理员停用或删掉了 —— 那种情况下下拉框里
  // 找不到它的名字，会显示成一个裸 id（看着像乱码）。对一次账，不在清单里就当没设。
  // ⚠️ 只在清单**真的拉到了**时对账：拉失败时 priceItems 是空的，
  //    照对不误会把一个好好的默认项当成「已删除」丢掉（而且用户看不到任何提示）。
  if (!optionsError.value && priceItemId.value !== null
      && !priceItems.value.some((item) => item.id === priceItemId.value)) {
    priceItemId.value = null
    formDefaults.value.priceItemId = null
  }
})
</script>

<template>
  <!-- 不套自己的居中容器：栏宽由外壳给（.shell-column），页头左缘才和公告条、顶栏
       落在同一条线上。表单与回执这一类内容再用 .measure 左对齐地收窄，
       右边空出来的一栏留给幽灵字。 -->
  <div ref="rootEl">
    <!-- 成功回执：单号是页面上最该被看到的信息。
         动效是「进纸」：一张纸被送进机器 —— 顶边先进（translateY 32px → 0），
         落定之后单号外面那副括角才咬合。整套只在这块卡上跑一次，一单只出现一次。
         起点不用 scale(0)：现实里没有东西从虚无里冒出来，0.97 是允许的下限。
         reduced-motion 下进纸与咬合都撤掉，只留一次淡入（见 base.css 的降级块）。
         面用 .panel--accent（淡琥珀实底 + 整圈古铜框）：它是这一页唯一一块「刚出来的东西」，
         原先那圈淡琥珀描边压在白面上几乎看不见，回执读成一块没有边界的白。 -->
    <Transition
      enter-active-class="paper-in"
      enter-from-class="paper-in-from"
      leave-active-class="paper-out"
      leave-to-class="paper-out-to"
    >
      <section
        v-if="receipt"
        class="panel panel--accent measure mb-4 p-4 sm:p-5"
        role="status"
        aria-live="polite"
      >
        <!-- 进纸口：顶边一条 hazard 斜纹，卡进场时从右往左合上。
             它只是"这块面板是从机器里出来的"的记号，不承载任何文字。 -->
        <span class="paper-slot" aria-hidden="true" />
        <div class="flex items-start gap-3">
          <span
            class="mt-0.5 grid size-8 shrink-0 place-items-center"
            style="background-color: var(--status-done-bg); color: var(--status-done)"
            aria-hidden="true"
          >
            <CircleCheck :size="17" />
          </span>
          <div class="min-w-0 flex-1">
            <p class="font-heading text-base font-bold">
              {{ receipt.length === 1 ? '订单已提交' : `已提交 ${receipt.length} 张订单` }}
            </p>
            <!-- 不显示内部订单 id：学生面前只有单号（下面那块就是）。
                 这里原先写「订单 #12」，而 12 是数据库主键 —— 学生照着它
                 跟打印员对不上任何东西。

                 多张订单（批量里混杂着黑白和彩色）时**每一张一行**：
                 单号是取件时唯一的凭证，少写一个他就得去订单页翻。 -->
            <ul v-if="receipt.length > 1" class="mt-1.5 space-y-1">
              <li v-for="order in receipt" :key="order.code" class="text-xs text-ink-2">
                <span class="tnum font-semibold">{{ pickupCodeLabel(order.code) }}</span>
                <span class="text-ink-3">
                  · {{ order.label || '未选档' }}
                  <template v-if="order.files.length"> · {{ order.files.join(' / ') }}</template>
                </span>
              </li>
            </ul>
            <!-- 一张单：把「几份、一个号」写在同一句里。单号下面还有一块大字，
                 这里重复一次是有意的 —— 这一行是页面跳走之前扫一眼就记住的那句。 -->
            <p v-else class="mt-0.5 text-sm text-ink-3">
              一张单 · {{ receipt[0].files.length || 1 }} 份文件 · 单号
              <span class="tnum font-semibold">{{ pickupCodeLabel(receipt[0].code) }}</span>
              <template v-if="receipt[0].label"> · {{ receipt[0].label }}</template>
            </p>
            <!-- 文件名仍然列出来（一行、超长省略）：学生要能核对「我传的确实是这几份」。 -->
            <p
              v-if="receipt.length === 1 && receipt[0].files.length"
              class="mt-0.5 truncate text-xs text-ink-3"
              :title="receipt[0].files.join(' / ')"
            >
              {{ receipt[0].files.join(' / ') }}
            </p>
            <div class="mt-3 flex flex-wrap items-end gap-x-6 gap-y-2">
              <!-- 单号是学生端唯一的"情绪峰值"：整页最该被记住的一件东西。
                   给它长臂角标框 + 底下一整条刻度尺 —— 像一张被框起来的凭证。
                   下单成功后这一页会立刻跳去我的订单（回执跨换场留着），所以这块面板平时
                   只是"跳转失败时还在原地"的兜底；单号另外写进了那条回执的补充行。
                   多张订单时这里放最大号的那个「第一个单号」，其余在上面逐行列出。

                   单号坐在一块墨面上（.ink-plate）：它是这一页唯一的主读数，而凭证
                   正好是该被框架框住的那一个数。墨上的字只能走 on-ink 与琥珀 ——
                   古铜压墨只有约 2.4:1，所以这里不能沿用外面那套 text-accent-text。
                   括角留在墨块**外面**：它的颜色写死在 base.css 里（古铜），压进墨面
                   就看不见了；隔一层内边距，它仍落在淡琥珀面上，「进纸后咬合」那段
                   动画照旧挂在它身上。 -->
              <div class="bracket-lg p-1.5" style="--bracket-arm: 26px">
                <div class="ink-plate px-4 py-3">
                  <div class="tech-label mb-1.5 tech-label--cn text-xs text-on-ink-muted">
                    单号{{ receipt.length > 1 ? ' · 共 ' + receipt.length + ' 张单' : '' }}
                  </div>
                  <div
                    class="tnum font-heading text-[34px] leading-none font-bold tracking-[0.12em]"
                    style="color: var(--primary)"
                  >
                    {{ pickupCodeLabel(receipt[0].code) }}
                  </div>
                  <span class="ticks mt-2.5 block w-full" aria-hidden="true" />
                </div>
              </div>
              <NButton size="small" quaternary @click="receipt = null">再下一单</NButton>
            </div>
            <!-- 预估价：跟单号并排，因为这两个数是学生下单后立刻要记住的。
                 「预估」两个字**必须留着** —— 它按提交的文件页数算的，
                 最终金额由管理员看过文件之后核定。
                 多张订单时显示**合计**（逐张的金额在回执行里没有，学生要看明细
                 可以去我的订单 —— 那里有每一单自己的预估价）。 -->
            <p
              v-if="receiptEstimate !== null"
              class="tnum mt-2 text-sm text-ink-2"
            >
              预估 <span class="font-semibold">¥{{ receiptEstimate.toFixed(2) }}</span>
              <span class="text-xs text-ink-3">
                · {{ receipt.length > 1 ? '合计 · ' : '' }}以管理员核定为准
              </span>
            </p>
            <p class="mt-3 text-xs text-ink-3">
              管理员接单打印后，凭单号到打印点取件。
            </p>
          </div>
        </div>
      </section>
    </Transition>

    <!-- 未完成的大文件上传：列出全部，每条给「放弃」入口。
         容器常驻，最后一条被终止时也有离场过渡。 -->
    <TransitionGroup
      tag="div"
      class="measure"
      enter-active-class="transition duration-[var(--motion-dur-base)] ease-out"
      enter-from-class="opacity-0 translate-x-1"
      leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
      leave-to-class="opacity-0"
      move-class="transition duration-[var(--motion-dur-base)] ease-out"
    >
      <section
        v-for="session in pending"
        :key="session.upload_id"
      class="panel mb-4 flex items-start gap-3 p-3.5"
      role="status"
    >
      <span
        class="mt-0.5 grid size-7 shrink-0 place-items-center"
        style="background-color: var(--accent-tint-solid); color: var(--secondary)"
        aria-hidden="true"
      >
        <History :size="15" />
      </span>
      <div class="min-w-0 flex-1">
        <p class="truncate text-sm font-semibold">
          《{{ session.filename }}》
          <span v-if="session.resumed" class="text-accent-text">（续传）</span>
        </p>
        <p class="mt-0.5 text-xs text-ink-3">
          {{ prettySize(session.size) }} · {{ session.received_count }}/
          {{ session.total_chunks }} 片
          · 剩余 {{ session.expires_in < 60 ? session.expires_in + ' 秒' : Math.ceil(session.expires_in / 60) + ' 分钟' }}
        </p>
        <!-- 点阵走纸：进度是"纸在走"，不是"条在长"（见 components/DotsProgress.vue）。 -->
        <DotsProgress
          v-if="session.total_chunks > 0"
          :percent="Math.round((session.received_count / session.total_chunks) * 100)"
          class="mt-2"
        />
      </div>
      <NButton size="small" @click="cancelSession(session.upload_id)" :disabled="submitting">
        终止上传
      </NButton>
      </section>
    </TransitionGroup>

    <PageHeader
      heading="md"
      title="下单打印"
      :subtitle="
        usingPreset
          ? '选预设服务下单 · 管理员按其说明打印 · 无需上传文件'
          : 'PDF / Word / 图片 · 上传后由管理员接单打印'
      "
    />

    <!-- 下单表单。跳闸反馈挂在**这一块**上：失败的是"提交这一单"这件事，
         不是页面上别的地方（见 base.css 的 .trip）。
         这一块没有自己的面，所以不留横向内边距 —— 留了的话，分节头会比页头
         右移一截而看不出原因。顶上那一小段是给跳闸带留的：它贴着这一块的顶边合闸，
         紧贴分节头会压到字。宽度收到 .measure，右边空出的一栏留给幽灵字。 -->
    <div
      ref="submitPanel"
      class="measure relative pt-2"
      :class="submitTripped && 'trip trip--on'"
    >

      <!-- ① 选择文件 -->
      <StageHead code="01" title="选择文件" step="STEP 1/3" class="mb-3" :state="stageState.first" />

      <!-- 下单方式。两个单选段而不是下拉框：这是两条完全不同的流程（一个有文件、
           一个没有），下拉框会让人以为「选了预设之后还能再补个文件」。
           右边的「3D 打印」不是这一组的一员：它不是下单方式，是去广告页的入口，
           所以走 router.push 而不塞进 NRadioGroup —— 塞进去 mode 就多出一个
           不是下单方式的值，usingPreset 和预设校验全得跟着改。

           但在眼睛里它们是一组：单选组自己就是一条相邻的分段（Naive 在段与段之间
           画 1px 分隔），「3D 打印」在 sm 以上紧贴组尾，负 1px 正好压掉组尾那条边，
           接缝处仍然只有一条线；字重与左右内边距也跟着单选段走，不然第三段比
           另外两段更重，读成「这一段更特殊」。更窄的屏上三段放不进一行，
           这时拆成两行并留出间隙 —— 负边距只在并排时才成立，换行后会把第三段
           顶出左缘 1px。 -->
      <div class="upload-mode-bar mb-4 flex flex-wrap items-center gap-2 sm:gap-0">
        <NRadioGroup v-model:value="mode" :disabled="submitting">
          <NRadioButton value="file">上传文件</NRadioButton>
          <NRadioButton value="preset" :disabled="!presets.length && !optionsLoading">
            使用预设打印服务
          </NRadioButton>
        </NRadioGroup>
        <NButton class="!px-2.5 !font-normal sm:-ml-px sm:!px-3.5" @click="go3d">
          <template #icon><Box :size="15" /></template>
          3D 打印
          <span class="tech-label ml-1 text-xs" style="color: var(--accent-text)">NEW</span>
        </NButton>
      </div>

      <!-- 预设清单拉不到时给一句人话。不写它的话，第二个按钮是灰的、
           下拉框是空的，看起来就是这个功能没做。 -->
      <p v-if="optionsError" class="mb-4 px-3 py-2 text-xs" role="alert"
         style="background-color: var(--err-bg); color: var(--err)">
        {{ optionsError }}
      </p>
      <!-- 清单拉到了但一条都没有：预设那个按钮会一直灰着，此时 blockReason
           那句「管理员未配置预设打印服务」永远走不到（预设模式根本进不去），
           解释必须直接摆在按钮旁边 —— 否则灰按钮与「功能没做」分不开。 -->
      <p v-else-if="!presets.length && !optionsLoading" class="mb-4 px-3 py-2 text-xs text-ink-3">
        管理员未配置预设打印服务 · 走「上传文件」这条路
      </p>

      <!-- 预设模式：上传区整块换成预设选择。**不是把上传框 disabled 掉** ——
           置灰的拖拽区还在那儿招手，学生照样会把文件拖上去，然后什么也不发生。 -->
      <Transition
        mode="out-in"
        enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
        enter-from-class="opacity-0 translate-y-1"
        leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
        leave-to-class="opacity-0"
      >
        <div v-if="usingPreset" key="preset">
          <NFormItem label="选择预设打印服务" :show-feedback="false" class="!mb-0">
          <NSelect
            v-model:value="presetId"
            :options="presetOptions"
            :loading="optionsLoading"
            :disabled="submitting || !presets.length"
            placeholder="选择打印服务"
            class="w-full"
          />
        </NFormItem>

        <div
          v-if="selectedPreset"
          class="mt-3 border p-3"
          style="border-color: var(--border); background-color: var(--muted)"
        >
          <div class="flex items-start gap-3">
            <span
              class="mt-0.5 grid size-9 shrink-0 place-items-center"
              style="background-color: var(--accent-tint); color: var(--accent-text)"
              aria-hidden="true"
            >
              <Printer :size="17" />
            </span>
            <p class="min-w-0 flex-1 text-sm leading-relaxed whitespace-pre-wrap">
              {{ selectedPreset.content }}
            </p>
          </div>

          <!-- v22：这条服务自带的档位与定价。有哪样显示哪样 ——
               都没设置时不占一行（老预设就是只有一句描述）。 -->
          <div
            v-if="selectedPreset.price_item_label || selectedPreset.preset_price != null"
            class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-3"
          >
            <span v-if="selectedPreset.price_item_label" class="flex items-center gap-1">
              <ReceiptText :size="12" aria-hidden="true" />
              本条服务指定：{{ selectedPreset.price_item_label }}
              <span v-if="selectedPreset.price_item_stopped" style="color: var(--warn)">
                · 该档已停用
              </span>
            </span>
            <span
              v-if="selectedPreset.preset_price !== null && selectedPreset.preset_price !== undefined"
              class="tnum"
            >
              定价 ¥{{ selectedPreset.preset_price.toFixed(2) }} / 份
            </span>
          </div>

          <!-- 附带文档：**在线看**，不给下载。按钮只在真的有文档时才出现 ——
               一个点了没反应的按钮比没有按钮更让人困惑。 -->
          <NButton
            v-if="selectedPreset.has_doc"
            size="tiny"
            quaternary
            class="mt-1.5"
            @click="previewTarget = { kind: 'preset', presetId: selectedPreset.id, title: selectedPreset.doc_name ?? '附带文档' }"
          >
            <template #icon><ScanEye :size="12" /></template>
            <!-- doc_name 是可空的显示名（服务端不会拿它判「有没有」）——
                 空着就只说「查看附带文档」，别拼出「· 」这种半截话。 -->
            查看附带文档{{ selectedPreset.doc_name ? ` · ${selectedPreset.doc_name}` : '' }}
          </NButton>
        </div>
        </div>

      <!-- 关掉 Naive 自带的文件列表：下面那块「已选文件」才是真正的列表
           （每份带自己的打印参数与上传状态）。不关的话 Naive 会再画一份，
           于是每份文件在屏幕上出现两行 —— 多出来的那一行既没有参数，
           点它的删除也只会删掉同一份的另一半。 -->
      <NUpload
        v-else
        key="file"
        v-model:file-list="fileList"
        :default-upload="false"
        :multiple="true"
        :max="batchMax"
        :accept="ACCEPT"
        :show-file-list="false"
        class="block [&.n-upload--drag-over_.drop-frame]:scale-100 [&.n-upload--drag-over_.drop-frame]:opacity-100 [&.n-upload--drag-over>.n-upload-dragger]:!bg-[var(--accent-tint-soft-solid)] [&.n-upload--drag-over_.drop-chip]:translate-y-0.5"
        :disabled="submitting"
        @change="onFileChange"
      >
        <!-- 拖入咬合：文件拖到这一格上方时，Naive 给根节点挂 n-upload--drag-over（它自己的拖拽状态，
             这里不另听一套事件）。那一拍四枚角从角外收拢过来、取景框亮起，图标往下一沉 ——
             取景框先框住，东西再落进来。松手离开时原路退回去（走的是 transition，不是一次性动画）。
             减少动效下：不收拢，直接到位。 -->
        <NUploadDragger class="relative">
          <span
            class="drop-frame pointer-events-none absolute inset-0 scale-125 opacity-0 transition-[opacity,scale] duration-[var(--motion-dur-clamp)] ease-[var(--motion-ease-clamp)] motion-reduce:scale-100 motion-reduce:transition-none"
            aria-hidden="true"
          >
            <span class="absolute top-0 left-0 size-3.5 border-t-2 border-l-2 border-[var(--accent-text)]" />
            <span class="absolute top-0 right-0 size-3.5 border-t-2 border-r-2 border-[var(--accent-text)]" />
            <span class="absolute bottom-0 left-0 size-3.5 border-b-2 border-l-2 border-[var(--accent-text)]" />
            <span class="absolute bottom-0 right-0 size-3.5 border-b-2 border-r-2 border-[var(--accent-text)]" />
          </span>
          <div class="flex flex-col items-center gap-2 py-5">
            <!-- 图标底压在拖拽区的白面上：填充取淡琥珀的**实底版**（半透明的那支会把
                 面自己的白一起换掉），描边取古铜 —— 淡琥珀描边压在白面上看不见。 -->
            <span
              class="drop-chip grid size-11 place-items-center border transition-transform duration-[var(--motion-dur-clamp)] ease-[var(--motion-ease-clamp)] motion-reduce:[&.n-upload--drag-over_.drop-chip]:translate-y-0"
              style="
                background-color: var(--accent-tint-solid);
                border-color: var(--accent-text);
                color: var(--accent-text);
              "
              aria-hidden="true"
            >
              <Upload :size="20" />
            </span>
            <p class="text-base font-semibold">点击选择文件 · 或将文件拖入此处</p>
            <!-- 纯拉丁那半句取 12px（纯拉丁的下限）；「一次最多 N 份」是中文，
                 中文小标签的下限是 13px，所以拆成一个 13px 的中文段，不吃外层的字距。 -->
            <p class="tech-label text-2xs text-ink-3">
              PDF · JPG · PNG · DOC · DOCX ·<span class="tech-label--cn text-xs"> 一次最多 {{ batchMax }} 份</span>
            </p>
          </div>
        </NUploadDragger>
      </NUpload>
      </Transition>

      <!-- 已选文件：**每份一行**，各自带一套打印参数与自己那份的上传状态。
           选完就自动预上传（还没下单）—— 学生不必知道后面那一步叫什么，
           他只需要看到「文件传上去了没有」。 -->
      <TransitionGroup
        v-if="!usingPreset"
        tag="div"
        class="mt-3 space-y-2"
        enter-active-class="transition duration-[var(--motion-dur-rise)] ease-out"
        enter-from-class="opacity-0 -translate-x-3"
        leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
        leave-to-class="opacity-0"
        move-class="transition duration-[var(--motion-dur-base)] ease-out"
      >
        <!-- 每一份是一块不透明的白面（.panel）：它载着文件名、页数、小计和一整套打印参数，
             直接铺在纸上时，右下角的幽灵字会从这些要读准的数字底下透上来。
             新进来的一份顺着走纸方向从左侧进纸（与订单行同一个方向）；
             data-row 是给「传完落座 / 失败跳闸」找这一块用的。 -->
        <div
          v-for="row in rows"
          :key="row.key"
          class="panel p-3"
          :data-row="row.key"
        >
          <div class="flex items-center gap-3">
            <span
              class="grid size-9 shrink-0 place-items-center"
              style="background-color: var(--muted); color: var(--secondary)"
              aria-hidden="true"
            >
              <FileText :size="17" />
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-semibold">{{ row.name }}</p>
              <!-- 13px 而不是 12px：这一行里有「上传中」「共 N 页」这些中文，
                   12px 只留给纯拉丁读数。 -->
              <p class="tnum text-xs text-ink-3">
                {{ prettySize(row.size) }}
                <template v-if="row.status === 'uploading'">
                  · 上传中 {{ row.percent }}%
                </template>
                <template v-else-if="row.status === 'ready'">
                  <template v-if="row.pages"> · 共 {{ row.pages }} 页</template>
                  <template v-else> · 页数读不出</template>
                </template>
              </p>
            </div>
            <NButton
              v-if="row.status === 'ready' && row.token"
              size="tiny"
              quaternary
              :disabled="submitting"
              :title="`预览「${row.name}」`"
              @click="previewTarget = { kind: 'pending', fileToken: row.token as string, title: row.name }"
            >
              <template #icon><Eye :size="13" /></template>
              预览
            </NButton>
            <NButton
              size="tiny"
              quaternary
              :disabled="submitting || rows.length < 2"
              title="把这一份的打印参数套到全部文件上"
              @click="applyRowToAll(row)"
            >
              应用到全部
            </NButton>
            <NButton
              quaternary
              class="!h-8 !w-8 !p-0"
              size="small"
              :aria-label="`移除 ${row.name}`"
              :disabled="submitting"
              @click="removeRow(row.key)"
            >
              <template #icon><X :size="15" /></template>
            </NButton>
          </div>

          <!-- 点阵走纸：每一格是"这一片到了"，不是百分比的小数点后一位。
               reduced-motion 下格子仍然亮/暗（那是信息），只撤掉行首的呼吸。 -->
          <DotsProgress
            v-if="row.status === 'uploading'"
            :percent="row.percent"
            class="mt-2.5"
          />

          <div
            v-else-if="row.status === 'failed'"
            class="mt-2 flex flex-wrap items-center gap-2 text-xs"
            style="color: var(--warn)"
          >
            <TriangleAlert :size="13" aria-hidden="true" />
            <span>{{ row.error }}</span>
            <NButton size="tiny" quaternary :disabled="submitting" @click="prepareRows([row.key])">
              重试上传
            </NButton>
          </div>

          <!-- 这一份的打印参数。**每份各一套**（2026-09-28 起）：
               「第一份黑白 2 份、第二份彩色 1 份」这种事，一次选完就能一次下掉。 -->
          <div class="mt-2.5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
            <NSelect
              v-model:value="row.priceItemId"
              :options="priceItemOptions"
              :loading="optionsLoading"
              :disabled="submitting || optionsLoading || row.status !== 'ready'"
              size="small"
              placeholder="选择档位 · 含纸张与单价"
              @update:value="() => { if (!duplexAllowedFor(row.priceItemId)) row.duplex = 'single'; scheduleQuote() }"
            />
            <NRadioGroup
              v-model:value="row.duplex"
              size="small"
              :disabled="submitting || row.status !== 'ready'"
              @update:value="scheduleQuote()"
            >
              <NRadioButton value="single">单面</NRadioButton>
              <NRadioButton value="double" :disabled="!duplexAllowedFor(row.priceItemId)">双面</NRadioButton>
            </NRadioGroup>
            <NInputNumber
              v-model:value="row.copies"
              size="small"
              :min="COPIES_MIN"
              :max="COPIES_MAX"
              :precision="0"
              :step="1"
              :disabled="submitting || row.status !== 'ready'"
              class="w-[104px]"
              placeholder="份数"
              @update:value="scheduleQuote()"
            />
          </div>

          <!-- 这一份自己的小计。**逐份给**是这次改动的重点之一：
               一次提交只有一张单、一个总价，学生要能看出「钱是花在哪一份上的」。
               算不出价时这一行明说「这一份暂时算不出」，而不是留空。 -->
          <p
            v-if="rowQuoteText(row)"
            class="mt-1.5 tnum text-xs"
            :style="
              rowQuote(row)?.price === null
                ? 'color: var(--warn)'
                : 'color: var(--text-tertiary)'
            "
          >
            {{ rowQuoteText(row) }}
          </p>
        </div>

        <!-- 一次提交 = 一张单：这几行贴在文件列表下方，因为「多选会不会多出几个单号」
             正是刚选完文件的这一刻最容易被误解的事（上一版确实会拆成几个单号）。
             份数范围也写在这儿：每行的输入框本来就夹着 1-50，但一屏小字里
             不写出来的话，学生只会在按到边界时才撞上。
             写成规格行而不是一段话：三件事各占一行，键就是原句里的那个名词。 -->
        <div v-if="rows.length" key="batch-note" class="flex flex-col gap-1.5">
          <div v-if="rows.length > 1" class="field field--cn">
            <span class="field__k">文件</span>
            <span class="field__lead" />
            <span class="field__v">共 {{ rows.length }} 份 · 会合成<strong>一张单、一个单号</strong></span>
          </div>
          <div v-if="rows.length > 1" class="field field--cn">
            <span class="field__k">每份的档位 / 份数 / 面数</span>
            <span class="field__lead" />
            <span class="field__v">在单子里各自记录</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">每份份数</span>
            <span class="field__lead" />
            <span class="field__v !font-mono">{{ COPIES_MIN }}–{{ COPIES_MAX }}</span>
          </div>
        </div>
      </TransitionGroup>

      <!-- ② 打印参数 -->
      <StageHead
        code="02"
        title="打印参数"
        step="STEP 2/3"
        class="mt-6 mb-3"
        :state="stageState.second"
      />

      <!-- 文件模式：参数**挂在每份文件上**（上面那几行各有一套）——
           这里只留两行规格，不再放一套会让人误以为「整批共用」的表单。
           一次选 5 份、参数都一样时，用某一行上的「应用到全部」一下搞定。 -->
      <div v-if="!usingPreset && rows.length > 1" class="flex flex-col gap-1.5">
        <div class="field field--cn">
          <span class="field__k">每份文件的档位 / 面数 / 份数</span>
          <span class="field__lead" />
          <span class="field__v">都在上面那一行里改</span>
        </div>
        <div class="field field--cn">
          <span class="field__k">这 {{ rows.length }} 份</span>
          <span class="field__lead" />
          <span class="field__v">合成一张单（只给一个单号），参数不同的份在单子里各自记录</span>
        </div>
      </div>

      <div v-if="usingPreset" class="grid gap-4 sm:grid-cols-2">
        <!-- 价目项：纸张 + 类型 + 单价都在这一条里（v20 起取代了"颜色 + 纸张"两个下拉）。
             颜色由它决定，所以这一屏不再有「打印颜色」那一项 —— 让学生再选一次颜色，
             就会出现「选了彩色、价目项却是黑白」这种自相矛盾的组合。

             v22：预设**绑了**档位时这一格变成只读 —— 以那条服务指定的为准。
             服务端也这么判（orders.resolve_preset_item 忽略请求里带的 id），
             所以这里不是"界面上不让改"，而是"这条服务本来就只有一种打法"。 -->
        <NFormItem label="类型 / 纸张" :show-feedback="false" class="!mb-0 sm:col-span-2">
          <div v-if="presetBoundItem" class="flex w-full min-w-0 flex-wrap items-center gap-2">
            <span class="tech-label px-2 py-0.5 tech-label--cn text-xs"
                  style="background-color: var(--accent-tint); color: var(--accent-text)">
              本条服务指定
            </span>
            <span class="min-w-0 flex-1 truncate text-sm font-semibold">
              {{ presetBoundItem.price_item_label || '（这一档已删除）' }}
            </span>
            <NButton
              size="small"
              quaternary
              :disabled="submitting"
              title="查看完整价目表与说明"
              @click="priceTableOpen = true"
            >
              <template #icon><ReceiptText :size="15" /></template>
              价目表
            </NButton>
          </div>
          <div v-else class="flex w-full min-w-0 items-center gap-2">
            <NSelect
              v-model:value="priceItemId"
              :options="priceItemOptions"
              :loading="optionsLoading"
              :disabled="submitting || optionsLoading"
              class="min-w-0 flex-1"
              placeholder="选择档位 · 含纸张与单价"
              @update:value="onItemChange"
            />
            <NButton
              size="small"
              quaternary
              :disabled="submitting"
              title="查看完整价目表与说明"
              @click="priceTableOpen = true"
            >
              <template #icon><ReceiptText :size="15" /></template>
              价目表
            </NButton>
          </div>
        </NFormItem>
        <NFormItem label="单双面" :show-feedback="false" class="!mb-0">
          <!-- ⚠️ **只禁「双面」那一个按钮**，不要用 :disabled 把整个 NRadioGroup 关掉 ——
               那样「单面」也会变灰，而它恰恰是这一档唯一能选的（实测截图里两个都灰着，
               看起来像「这一档不能下单」）。 -->
          <NRadioGroup v-model:value="duplex" :disabled="submitting" @update:value="formTouched = true">
            <NRadioButton value="single">单面</NRadioButton>
            <NRadioButton value="double" :disabled="!duplexAllowed">双面</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem label="份数" :show-feedback="false" class="!mb-0">
          <NInputNumber
            v-model:value="copies"
            :min="COPIES_MIN"
            :max="COPIES_MAX"
            :precision="0"
            :step="1"
            :disabled="submitting"
            class="w-full"
            placeholder="份数"
            @update:value="formTouched = true"
          />
        </NFormItem>
      </div>
      <!-- 预设单的四条说明各占一行规格：它们各自成立与否互不相干（份数范围恒在，
           双面、价目表、默认参数三条看条件），连成一段话时分不清哪句现在管用。 -->
      <div v-if="usingPreset" class="mt-2 flex flex-col gap-1.5">
        <div class="field field--cn">
          <span class="field__k">份数</span>
          <span class="field__lead" />
          <span class="field__v !font-mono">{{ COPIES_MIN }}-{{ COPIES_MAX }}</span>
        </div>
        <div v-if="presetBoundItem && !duplexAllowed" class="field field--cn">
          <span class="field__k">本档</span>
          <span class="field__lead" />
          <span class="field__v"><strong>不支持双面</strong>，按单面计</span>
        </div>
        <div v-if="!priceItemOptions.length && !optionsLoading" class="field field--cn">
          <span class="field__k">价目表</span>
          <span class="field__lead" />
          <span class="field__v">未配置 · 仍可下单 · 金额由管理员核定</span>
        </div>
        <div v-if="defaultsApplied" class="field field--cn">
          <span class="field__k">预填</span>
          <span class="field__lead" />
          <span class="field__v">已按「设置」里的<strong>默认参数</strong> · 可随时修改</span>
        </div>
      </div>

      <!-- 价目表弹窗：想细看才点（价目项下拉里已经带了单价，这里给的是完整那张表 + 注） -->
      <PriceTableDialog v-model:show="priceTableOpen" />

      <!-- 实时预估：文件传完（或选了预设）就显示，改一次份数/档位/面数就重算一次。
           它是这一页在改版之后新增的**唯一**一处「还没提交就有反馈」的地方 ——
           「预估」三个字必须留着：最终金额由管理员看过文件之后核定，
           这个数只是让学生在按下提交之前心里有数。
           面是不透明的淡琥珀（实底版）+ 整圈古铜框：这块载着金额，半透明的底会让
           幽灵字从数字底下透上来，而淡琥珀描边压在实底上撑不起一条边界。 -->
      <div
        v-if="quote || quotes.length || quoting"
        class="mt-4 flex flex-wrap items-baseline gap-x-3 gap-y-1 border px-3 py-2.5"
        style="
          border-color: var(--accent-text);
          background-color: var(--accent-tint-soft-solid);
        "
        role="status"
        aria-live="polite"
      >
        <span class="tech-label text-ink-3 tech-label--cn text-xs">预估费用</span>
        <!-- 打价签：金额逐字打出来，打完亮一档（见 composables/motion.ts 的 useTypewriter）。
             只在**值真的变了**时打；打的过程中旁边不出现 spinner —— 那会让人以为
             还在算，而实际上这一签已经出完了。 -->
        <span
          class="tnum font-heading text-xl font-bold value-tick"
          :class="quoteLanded && !quoteTyping && 'value-tick--on'"
          style="color: var(--accent-text)"
        >{{ quoteTyping ? quoteTyped : quoteText }}</span>
        <span v-if="quoteHint" class="text-xs text-ink-3">· {{ quoteHint }}</span>
        <Loader2
          v-if="quoting"
          :size="13"
          class="animate-spin"
          style="color: var(--text-tertiary)"
          aria-hidden="true"
        />
      </div>

      <NFormItem label="备注（选填）" :show-feedback="false" class="mt-4">
        <NInput
          v-model:value="remark"
          type="textarea"
          :maxlength="200"
          show-count
          :autosize="{ minRows: 2, maxRows: 4 }"
          placeholder="例：只打印第 3–10 页 / 需装订"
          :disabled="submitting"
        />
      </NFormItem>

      <!-- ③ 提交 -->
      <StageHead
        code="03"
        title="提交"
        step="STEP 3/3"
        class="mt-6 mb-3"
        :state="stageState.third"
      />

      <!-- 上传进度**不在这里**：文件是选完就传的（见上面那张文件卡片），
           点「提交订单」时只剩一次建单请求，几乎不花时间。
           原先那块进度条挂在这里，是因为那时「提交」才等于「开始上传」——
           改版之后留着它，它会一直显示 0%，看着像卡住了。 -->

      <div class="flex flex-wrap items-center gap-3">
        <!-- 按钮禁用时把原因**写在脸上**：title 提示在触摸端出不来（禁用的按钮连 hover 都没有），
             学生只会看到一颗按不动的按钮，还以为是自己点得不对。 -->
        <p v-if="blockReason" class="basis-full text-xs font-semibold" style="color: var(--warn)">
          {{ blockReason }}
        </p>
        <!-- **本次功能的关键提示，必须一直可见**（不是 title、不是帮助里的一句话）：
             「多选多单」是学生最容易误解的一条，误解的代价是他以为要跑几趟取件。
             参数不同的份不拆分，而是各自记在同一张单里。
             写成一行规格：键就是那批文件，值是它们合成什么。 -->
        <div v-if="!usingPreset && rows.length" class="basis-full">
          <div class="field field--cn">
            <span class="field__k">这 {{ rows.length }} 份</span>
            <span class="field__lead" />
            <span class="field__v">会合成一张单，只给一个单号；参数不同的份在单子里各自记录</span>
          </div>
        </div>
        <NButton
          ref="submitBtn"
          type="primary"
          size="large"
          class="!font-bold"
          :loading="submitting"
          :disabled="!!blockReason"
          :title="blockReason ?? undefined"
          @click="submit"
        >
          <template #icon>
            <Layers v-if="usingPreset" :size="16" />
            <Rocket v-else :size="16" />
          </template>
          {{ submitting ? '提交中' : '提交订单' }}
        </NButton>
        <span class="tech-label flex items-center gap-1.5 text-ink-3 tech-label--cn text-xs">
          <Hash :size="12" />
          <template v-if="usingPreset">无需上传文件 · 提交后即生成单号</template>
          <template v-else-if="chunkCount">分 {{ chunkCount }} 片上传 · 断了可续传</template>
          <template v-else>上传完成后即生成单号</template>
        </span>
      </div>
    </div>

    <!-- 预设附带文档预览（统一走 kkFileView 代理）。 -->
    <FilePreviewDialog
      :target="previewTarget"
      @close="previewTarget = null"
    />
  </div>
</template>
