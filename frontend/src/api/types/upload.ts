import type { ApiEnvelope } from './common'
import type { Duplex, OrderDuplex } from './order'

export interface UploadResponse extends ApiEnvelope {
  order_id: number
  pickup_code: string
  /** 下单时算出来的预估价（元）；null = 没估出来（页数读不出、或自动估价没开）。
   *  四个下单口（直传 / 分片 / 预设 / 预上传）都带这个键。
   *  下单成功那一屏要立刻把「预估 ¥x.xx」告诉学生，不该再让他去打一次列表接口。 */
  est_price: number | null
  /** **批量下单的结果：一次提交可能建出几张订单**（2026-09-28 起）。
   *
   *  网页端「每份文件单独设选项」是按参数自动分组的：同参数的合成一张单、
   *  不同的分开，所以一次提交回来的是**一组订单**。
   *  上面那三个字段是兼容老形状的（单组时等于 orders[0]）——
   *  新的界面一律读 orders，别只读那三个键（多组时它们只代表第一组）。 */
  orders?: SubmittedOrder[]
}

/** 批量提交里的一张订单（服务端建好之后回执的那一份）。 */
export interface SubmittedOrder {
  order_id: number
  pickup_code: string
  est_price: number | null
  /** 这一张单里挂着哪几份文件（文件名，按提交顺序）。 */
  files: string[]
  /** 这一张单的档位名快照（「A4 70g · 黑白」）；没选档时是 null。 */
  price_item_name: string | null
  copies: number | null
  duplex: OrderDuplex | null
}

/** 预上传的结果：文件已经落在服务端了，但**还没有订单**。
 *
 *  这是「先上传、后下单」那条链的第一步（见后端 routes/estimate.py 开头那段）：
 *  学生选完文件就先传上来，服务端据此数出页数 ——
 *  页数只能由服务端数（客户端报上来的数直接进公式，不可信）。
 *  之后拿 file_token 反复试算，最后才建单。 */
export interface UploadPrepareResponse extends ApiEnvelope {
  /** 那份已落盘文件的凭据。**只在本人名下找得到**（后端按账号分目录存）。 */
  file_token: string
  filename: string
  size: number
  /** 数出来的页数；null = 读不出来（扫描件、加密、太大没扫）。 */
  pages: number | null
  /** 为什么没数出页数（给日志与排查用；界面上说的是另一句）。 */
  pages_note: string
}

/** 实时试算的响应。**price 不是最终价** —— 最终金额永远由管理员核定，
 *  这里只是「照现在的选择大概多少钱」。
 *
 *  v24 起支持「一次算多份、每份参数不同」：请求带 `files` 时，`files` 里是逐份的
 *  明细与小计，顶层的 `price` / `pages` 是**整单合计**。老请求（`file_tokens` +
 *  组级参数）照旧可用，那时 `files` 可能只有一条或为空。 */
export interface EstimateResponse extends ApiEnvelope {
  /** 预估金额（元）；null = 整单算不出价，原因在 hint 里 */
  price: number | null
  /** 页数。**请求里给了多份文件时是所有份数之和**（每份的份数不算进页数） */
  pages: number | null
  /** 这一档的显示名（服务端拼的）。多份且不同档时是空串 */
  label: string
  /** 算不出价时给学生看的一句话。算得出时是空串。 */
  hint: string
  /** 服务端归正过的单双面：这一档不支持双面时会给回 single（界面据此改选项）。
   *  一单里几份不一样时给 'mixed'。 */
  duplex: OrderDuplex
  /** 逐份明细（v24）。每一条带自己的页数、小计与归正后的参数。 */
  files?: EstimateFileQuote[]
}

/** 一份文件在整单里的报价明细。 */
export interface EstimateFileQuote {
  file_token: string
  filename: string
  pages: number | null
  /** 这一份的小计（元）；null = 这一份算不出价 */
  price: number | null
  price_item_id: number | null
  price_item_name: string
  copies: number
  duplex: Duplex
  /** 这一份算不出价的原因（人话）；算得出时是空串 */
  hint: string
}

/** 一次算多份的请求形状：每份文件带自己的档位 / 份数 / 单双面。 */
export interface EstimateFilesRequest {
  files: Array<{
    file_token: string
    price_item_id?: number | null
    copies?: number
    duplex?: Duplex
  }>
}

/** 预上传之后建单的请求体（**批量**，2026-09-28 起；v24 起一份一参数）。
 *
 *  一个 group = 一张订单 = **一个单号**。组内每份文件可以带自己的档位 / 份数 /
 *  单双面（见 `PreparedOrderFile`）；没带的回落到 group 上那三个字段，
 *  group 上也没有就用服务端默认（1 份 / 单面 / 不选档）。
 *
 *  ⚠️ 老形状仍然可用：缓存里的旧页面与旧版 printbot 会发「多个 groups、组内同参数」，
 *  那会得到多张单。新前端一次提交只发一个 group，所以学生只拿一个单号。
 *  服务端的判据是「group 里有几份，就按几份建一张单」——它不再按参数拆组。 */
export interface PreparedOrderRequest {
  groups: PreparedOrderGroup[]
}

export interface PreparedOrderGroup {
  files: PreparedOrderFile[]
  /** 组级默认参数：某份文件没带自己的值时用它 */
  price_item_id?: number | null
  copies?: number
  duplex: string
  remark?: string
}

export interface PreparedOrderFile {
  /** 那份已落盘文件的凭据（服务端按账号分目录存，别人的 token 天然无效）。 */
  file_token: string
  /** 原始文件名（服务端只存了 uuid 名）。它只用于展示，
   *  但服务端仍然会校验扩展名与那份文件一致。 */
  filename: string
  /** 这一份自己的档位；不给就落到 group 级，再落到服务端默认。 */
  price_item_id?: number | null
  /** 这一份自己的份数（1-50）；不给就落到 group 级。 */
  copies?: number
  /** 这一份自己的单双面；不给就落到 group 级。 */
  duplex?: Duplex
}

/** 下单时选的打印选项，直传、分片、预设三条路共用。
 *
 *  copies 在这里是 number，但**提交前不要对它做算术** ——
 *  后端按字符串收、只认纯整数文本（utils.parse_copies）。
 *  份数是个位数到两位数的整数，没有精度问题；
 *  真正有精度问题的是金额，那个一律原样传字符串。 */
export interface UploadOptions {
  duplex: string
  remark: string
  /** 份数。不传或传空由后端兜成 COPIES_DEFAULT（老客户端兼容）。 */
  copies?: number
  /** 选中的**价目项** id；null / 不传表示不选（颜色也随之不由客户端决定）。 */
  price_item_id?: number | null
}

/** 分片上传会话 —— 服务端只回必要信息，不含磁盘路径。 */
export interface ChunkSession extends ApiEnvelope {
  upload_id: string
  filename: string
  size: number
  chunk_size: number
  total_chunks: number
  /** 服务端已经收到的分片序号，续传时拿它跳过已传部分 */
  received: number[]
  received_count: number
  /** 距离这个会话被自动清理还剩多少秒 */
  expires_in: number
  /** init 时命中同一份未完成的会话（断点续传的入口） */
  resumed?: boolean
  /** 这一片之前已经收到过，本次被跳过 */
  skipped?: boolean
}

export interface ChunkPendingResponse extends ApiEnvelope {
  sessions: ChunkSession[]
  max_pending: number
}
