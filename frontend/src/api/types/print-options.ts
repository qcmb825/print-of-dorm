import type { ApiEnvelope } from './common'
import type { ColorType, Duplex } from './order'

/** 打印机实体（v27，printers 表）：管理员在「打印选项 → 打印机」页增删改启停，
 *  下发确认框里每单手选发往哪台。port=0 表示「按协议取公认端口」（ipp 631 / raw9100 9100）。 */
export interface Printer {
  id: number
  name: string
  host: string
  mode: 'ipp' | 'raw9100'
  port: number
  ipp_path: string
  is_active?: number
  create_time?: string | null
  update_time?: string | null
  /** 仅管理端列表返回 */
  author?: string | null
}

export interface PrinterListResponse extends ApiEnvelope {
  printers: Printer[]
}

/** 新建 / 编辑打印机表单的载荷。端口空串 = 取协议默认。 */
export interface PrinterInput {
  name: string
  host: string
  mode: 'ipp' | 'raw9100'
  port: string
  ipp_path: string
}

/** 探测结论：mode/port/ipp_path 可直接回填表单，model 是打印机自报的型号。 */
export interface PrinterProbeResponse extends ApiEnvelope {
  mode: 'ipp' | 'raw9100'
  port: number
  ipp_path: string | null
  model: string | null
}

/** 一台启用中的打印机的实时状态（订单台轮询拉，逐台一条）。
 *
 *  online=false（或 error 非空）= 问不到这台（离线/不支持查询）：下发按钮照给，
 *  设备徽标显示「未连接」，原因在 error 原文里。 */
export interface PrinterStatus {
  id: number
  name: string
  online: boolean
  state: {
    'printer-name'?: string | string[]
    'printer-make-and-model'?: string | string[]
    'printer-state'?: number | string | (number | string)[]
    'printer-state-reasons'?: string | string[]
    'printer-is-accepting-jobs'?: boolean
  } | null
  error: string | null
}

export interface PrinterStatusListResponse extends ApiEnvelope {
  printers: PrinterStatus[]
}

/* ---------------- 预设打印服务 与 纸张类型 ----------------
   两者都是「管理员维护、学生下单时选用」的选项，形态很像，但**用途完全不同**，
   不要合并成一张表：预设是一段说明（下单时它替代了整个文件），
   纸张是打印的物料（下单时它只是选项之一，文件照样要传）。

   订单会**抄一份快照**（preset_content / paper_name / paper_remark）进自己那一行。
   所以这里的 PrintPreset.content 是「预设现在长什么样」，而订单里的
   preset_content 是「下单那一刻长什么样」—— 两个字段不能互相代用。 */

export interface PrintPreset {
  id: number
  /** 预设的说明文字，也是它在学生端唯一的名字 —— 一个描述就够了，
   *  再加一个「短名」就有两处描述，迟早各说一套（学生看短名、打印员看描述）。 */
  content: string
  is_active?: number
  create_time?: string | null
  update_time?: string | null
  /** 创建人昵称，仅管理端列表返回 */
  author?: string | null
  /** 已经有多少单用过它。删之前要让人看见这个数字 ——
   *  预设被删了，历史订单里那份快照还在，但「当初是哪条预设」就断线了。 */
  used_count?: number
  /* ---- v22：预设从「一段文本」扩成「一条服务」---- */
  /** 绑定的价目项 id。**绑了就以它为准** —— 学生端连选择框都不显示，
   *  服务端下单时也忽略请求里带的 price_item_id（见 orders.resolve_preset_item）。 */
  price_item_id?: number | null
  /** 绑定那一档的显示名（服务端拼好的「A4 70g · 黑白」）。
   *  展示用它，别拿 price_items 自己对 —— 绑的那一档被停用后，
   *  学生端的价目清单里就没有它了，自己找会显示成一个裸 id。 */
  price_item_label?: string
  /** 绑的那一档已经被停用（名字照给，界面要提示一句）。 */
  price_item_stopped?: boolean
  /** 这条服务的定价（**元/份**，总价由它乘份数）。null = 不定价，
   *  退回按附带文档的页数走公式估。 */
  preset_price?: number | null
  /** 附带文档的原始文件名 —— **只是显示名，可能为空**。
   *  千万别拿它判断「有没有文档」或「是 pdf 还是图片」：文档的真相是服务端的
   *  doc_file（见 utils.doc_kind 那段），所以服务端另外给了 has_doc / doc_kind。 */
  doc_name?: string | null
  /** 有没有附带文档。**服务端按 doc_file（文件本身）算好的**，别自己用 doc_name 判 ——
   *  显示名一空就会出现「文件在、入口没有」，而界面不会报任何错。 */
  has_doc?: boolean
  /** 附带文档的类别（决定前端用 canvas 画还是 <img> 显示）。
   *  null = 没有文档。同样来自 doc_file，不是显示名。 */
  doc_kind?: 'pdf' | 'image' | null
}

export interface PaperType {
  id: number
  /** 纸张名（如 A4、A3）。后端用 COLLATE NOCASE 存，A4 和 a4 视为同一个。 */
  name: string
  /** 给打印员看的一句话备注（克重、装订、放哪一格纸盒）。可以是 null ——
   *  为空时后端存的是 NULL 而不是空串，这里只要判一次。 */
  remark: string | null
  /** 这种纸每页比标准价贵多少（元/页）。0 = 不加价，也是老数据的默认值。
   *  只影响**预估价**：最终金额还是管理员自己填。
   *  可以不带（老前端），后端不会因此把它清零（见 staffPrintOptionsApi.updatePaper）。 */
  price_delta?: number
  is_active?: number
  create_time?: string | null
  update_time?: string | null
  author?: string | null
  used_count?: number
}

export interface PrintOptionsResponse extends ApiEnvelope {
  /** 只回**启用的**预设与纸张。停用的那些留在管理端，
   *  学生端拿不到 —— 「没拿过」比「不画出来」可靠。 */
  presets: PrintPreset[]
  /** ⚠️ 遗留：v20 起下单表单不再用纸张（并进价目表了）。
   *  留着它只为「默认纸张」那类老偏好与回归脚本；新代码一律用 price_items。 */
  paper_types: PaperType[]
  /** 价目表（启用中的）—— 下单时选的就是它 */
  price_items: PriceItem[]
  /** 一次最多能选几份文件（批量打印）。**由服务端给**，前端不写死这个数：
   *  两边各写一个的话，学生会选满 10 份、传完，在最后一步才被拒。 */
  batch_max_files: number
}

/** 管理端列表：比学生端多停用项，以及各自的用量。 */
export interface PrintPresetListResponse extends ApiEnvelope {
  presets: PrintPreset[]
}

export interface PaperTypeListResponse extends ApiEnvelope {
  paper_types: PaperType[]
}

/* ---- 价目表（v20 起下单时选的就是它）----
 *
 * 一条 = 纸张 + 类型 + 单面价 + 双面价 + 备注。**不要再往 PaperType 上挂新东西** ——
 * 纸张那个概念已经并进价目表了（paper_types 表与它的管理接口留着只为读老订单）。 */
export interface PriceItem {
  id: number
  /** 纸张名（「A4 70g」「6寸 230g 高级高光相纸」） */
  paper: string
  /** 类型名（「黑白」「彩色（普通）」「彩色（全覆盖）」） */
  kind: string
  /** 颜色（黑白 / 彩色）。它决定订单落库的 color_type —— 学生不再单独选颜色。 */
  color: ColorType
  /** 单面价（元/张） */
  price_single: number
  /** 双面价（元/张）；**null = 这一档不支持双面**（相纸那一档就是这样），
   *  下单时双面选项会消失 —— 不是"选了才发现不行"。 */
  price_double: number | null
  /** 备注（「塑封 +2.61 · 量大价优」这类）。打印员要看到，学生也看得到。 */
  note: string | null
  /** 展示名（服务端拼好的「A4 70g · 黑白」）。前端不要自己拼 ——
   *  两处各拼一次，纸张或类型为空时的兜底就会不一致。 */
  label?: string
  is_active?: number
  sort_order?: number
  create_time?: string | null
  update_time?: string | null
  /** 仅管理端列表：这条被多少订单用过（给「删不删」这道判断用） */
  used_count?: number
}

export interface PriceTableResponse extends ApiEnvelope {
  /** 只回**启用中的**条目（学生端与机器人看的就是这一份） */
  items: PriceItem[]
  /** 自动估价是否开着。关掉也照样给价目表：价格本身是公开信息，
   *  只是不再有「预估 ¥x.xx」那一句。 */
  enabled: boolean
  /** 价目表说明（给学生看的那几条「注」，管理员在管理页维护） */
  notes: string
}

export interface PriceItemListResponse extends ApiEnvelope {
  items: PriceItem[]
  rules: PriceRules
  lines: string[]
  limits: {
    copies_min: number
    copies_max: number
    paper_max: number
    kind_max: number
    note_max: number
    notes_max: number
  }
}

/** 新建 / 修改一条价目项。金额一律**字符串**（原样传，不在前端 Number()）——
 *  与订单金额同一个规矩。price_double 传空串 = 这一档不支持双面。 */
export interface PriceItemInput {
  paper: string
  kind: string
  color: ColorType
  price_single: string
  price_double: string
  note: string
  sort_order: number | string
}

/* ---- 自动估价的计价规则（计价规则页）----
 *
 * 这一组数字**只决定预估价**。最终金额永远是管理员在订单台自己确认的那个
 * （Order.price），所以：
 *   · 界面上凡是用到它的地方都要写「预估」两个字；
 *   · 改了这里的系数，**老订单的 est_price 不会跟着变**（那是下单时的快照）——
 *     与预设正文、纸张名字抄进订单同一个道理，别去「顺手重算一遍」。
 *
 * 金额一律以「元」为单位的两位小数，与订单金额同一套口径。 */

/** 保存时的输入：系数在接口上是**字符串**（原样传，不在前端 Number() ——
 *  与下单页的备注同一个规矩，浮点一转就会出现 0.1+0.2 那种残渣）。 */
export interface PriceRulesInput {
  enabled: boolean
  base_fee: string
  min_price: string
  /** 价目表说明（几条「注」，一段多行文本） */
  notes: string
}

/** 读回来的全局系数：服务端已经解析成数字了。**单价不在这里** ——
 *  它在价目表的每一条上（PriceItem）。 */
export interface PriceRules {
  enabled: boolean
  base_fee: number
  min_price: number
  notes: string
}

export interface PricePreviewResponse extends ApiEnvelope {
  /** 试算出来的金额；null = 这组参数算不出价（note 里写着原因） */
  price: number | null
  note: string
  /** 这一页的单价（元/张）—— 管理员核对自己填的数时最需要它 */
  unit_price: number
  pages: number
  copies: number
  duplex: Duplex
  /** 试算用的那一档的名字（「A4 70g · 黑白」） */
  label: string
}

/** 用预设下单的请求体。**没有文件字段** —— 后端发现请求里带文件会直接 400
 *  （见 routes/orders.py 的 api_create_preset_order），前端把上传框藏起来
 *  只是让人看不见，规矩立在服务端。 */
export interface PresetOrderRequest {
  preset_id: number
  copies: number
  /** 选的价目项；null = 不选（管理员还没配价目表时走这条路，金额由管理员核定）。
   *  预设**绑了**价目项时，服务端一律忽略这里传的值（以预设为准）。 */
  price_item_id: number | null
  duplex: Duplex
  remark: string
}

/** 新建 / 修改一条预设打印服务的请求体（管理端）。
 *
 *  与 OrderOptions 一样，金额走**字符串**：服务端按十进制正则校验
 *  （pricing.parse_coefficient），前端先 Number() 再传就轮到浮点误差接管那个值了。
 *  null 表示「清掉这一项」——后端按**键在不在**区分「清空」与「老客户端没这个字段」。 */
export interface PresetInput {
  content: string
  price_item_id: number | null
  preset_price: string | null
}
