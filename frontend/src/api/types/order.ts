import type { ApiEnvelope } from './common'
import type { ContactType, Role } from './account'

/** 订单状态。这五个字符串既是展示文案、也是前后端共用的标识：
 *  后端按它落库（config.ST_*），前端按它取颜色 —— 不要单独翻译或重命名。
 *  改这里记得同时改 utils/format.ts 的两张颜色表，否则新状态会取不到颜色，
 *  表现为标签没背景色而不是报错。 */
export type OrderStatus = '待计费' | '待打印' | '打印中' | '可取件' | '未取件' | '已取件'

export const ORDER_STATUSES: OrderStatus[] = ['待计费', '待打印', '打印中', '可取件', '未取件', '已取件']

/** 管理员能手动切到的状态，比上面少一个「待计费」。
 *  待计费只能由计费动作产生（后端 POST /api/order/<id>/price）；
 *  允许切回去就造得出「已标了价却又退回待计费」的单，
 *  而前端会照旧把那个金额显示出来，没人看得出它其实还没被确认。 */
export const ORDER_STATUSES_MANUAL: OrderStatus[] = ['待打印', '打印中', '可取件', '未取件', '已取件']

/** 「按打印服务筛选」里代表「什么都没归」的那个取值。
 *
 *  与后端 config.ORDER_PRESET_FILTER_NONE 对齐 —— 两边各写一个字面量，
 *  改一处漏一处不会报错，只会让「未归类」那一项静默变成「全部订单」。 */
export const ORDER_PRESET_FILTER_NONE = 'none'

/** 订单来源。与后端 config.ORDER_SOURCE_* / ORDER_SOURCE_LABELS 对齐。
 *
 *  2026-09-21 之前来源是**写在学生备注里**的一句话（「通过 QQ 机器人下单」）——
 *  备注是学生自己的字段，系统往里写字之后，订单台上就再也分不清
 *  哪句是人写的、哪句是机器写的。现在它是独立字段，备注只放学生的原话。 */
export type OrderSource = 'web' | 'bot'

/** 与后端 config.ORDER_SOURCE_BOT 一一对应。
 *  加来源时这几处（类型 / 常量 / 标签表）一起加。 */
export const ORDER_SOURCE_BOT: OrderSource = 'bot'

export const ORDER_SOURCE_LABELS: Record<OrderSource, string> = {
  web: '网页端',
  bot: 'QQ 机器人',
}

export type ColorType = 'black' | 'color'
export type Duplex = 'single' | 'double'

/** 订单级的单双面：一单里几份文件不一样时是 `'mixed'`。
 *
 *  只有 `orders.duplex` 会用这个值（服务端把混合的单标成 mixed，见
 *  `config.DUPLEX_MIXED`）。**每份文件自己的 duplex 只会是 single/double** ——
 *  单份文件不存在「混合」这回事，`OrderFile.duplex` 用的仍然是 `Duplex`。
 *
 *  展示层见到 mixed 就把文案换成「混合」，别拿它去查单双面的价格或参数映射。
 */
export type OrderDuplex = Duplex | 'mixed'

export const COLOR_LABELS: Record<ColorType, string> = { black: '黑白', color: '彩色' }
export const DUPLEX_LABELS: Record<OrderDuplex, string> = { single: '单面', double: '双面', mixed: '混合' }

export interface Order {
  id: number
  filename: string
  color_type: ColorType | null
  duplex: OrderDuplex | null
  remark: string | null
  status: OrderStatus
  pickup_code: string | null
  user_id: number | null
  claimed_by: number | null
  create_time: string | null
  update_time?: string | null
  claim_time?: string | null
  /** 管理员核定的费用（元）。null 表示还没计费 ——
   *  别把它当 0 处理：0 元是一张合法的、已经定过价的单，两者含义完全不同。 */
  price?: number | null
  priced_by?: number | null
  price_time?: string | null
  /** 下单时按文件页数算出来的**预估**价（元），null = 没估过。
   *
   *  ⚠️ 它不是价格。最终金额只看 `price`（管理员接过单、看过文件之后自己确认的）。
   *  显示时必须带「预估」两个字，也别拿它去预填任何提交给后端的字段 ——
   *  预填只发生在一个地方：订单台的计费弹窗，那是给管理员一个起点，
   *  他按不按保存、改成多少，仍然是他说了算。 */
  est_price?: number | null
  /** 预估价依据的页数（从上传的文件里数出来的）。null = 没数出来。 */
  est_pages?: number | null
  /** 这一单从哪条路下的。老数据/认不出的值按网页端看待
   *  （后端 decorate 时不会替它编一个，未知就是未知，前端兜底成 web）。 */
  source?: OrderSource | null
  /** 选的哪一条价目项（v20 起），以及它当时的名字快照（「A4 70g · 黑白」）。
   *
   *  ⚠️ 展示上**不需要**改：纸张名、颜色、单双面仍然落在老的 paper_name /
   *  color_type / duplex 三列上（后端抄的），订单台与卡片读的还是那三列。
   *  这两个字段是给「这一单当初按哪一档打的」这个问题用的（详情页）。 */
  price_item_id?: number | null
  price_item_name?: string | null
  owner_nickname?: string | null
  owner_dorm?: string | null
  /** 下单人的联系方式，**仅管理端列表与详情返回**。
   *
   *  给管理员手动喊人用的：取件邮件发不出去的那一档（学生填的是微信号），
   *  订单台会标出来，光看昵称和宿舍是找不到人的。
   *  学生自己的 /api/my-orders 不会有这两个字段。 */
  owner_contact_type?: ContactType | null
  owner_contact?: string | null
  /** 这个下单人的联系方式**推不出邮箱**，取件邮件发不出去，只能人工喊。
   *
   *  由服务端算（用的就是发信那一路的判定函数），前端不镜像那套正则 ——
   *  镜像必然漂移，而且漂了不报错，只是界面上的标签开始说谎。
   *  界面上只在状态是「可取件」时才展示它：别的状态本来也没到发通知那一步。 */
  owner_mailbox_missing?: boolean
  claimer_nickname?: string | null
  /** 计费人昵称，仅管理端列表返回 */
  pricer_nickname?: string | null
  /* ---- 打印机下发凭证（v26）----
   * sent 非空 = 这单真的被送进过打印机（防重复下发的判据）；
   * error 非空 = 上一次下发失败，**要印成看得见的文字**，不能只放在 title 里。
   * 两者并存是常态：成功过之后重打失败，sent 仍是上一次成功的时间。 */
  print_sent_time?: string | null
  print_error?: string | null
  print_job_id?: string | null
  /** 仅管理端列表返回 */
  is_mine?: boolean
  /** 仅管理端列表返回：当前账号能否改这单的状态 */
  can_manage?: boolean

  /* ---- 打印选项与预设（快照，见文件顶部那段说明） ---- */

  /** 用的哪条预设。null = 这一单传的是文件，不是预设单。 */
  preset_id?: number | null
  /** 下单那一刻预设的原文。**判「是不是预设单」看这个字段，
   *  不要看 preset_id**：预设有被删掉的可能，那时 id 还在、内容也在，
   *  但一条更早的、预设已被删的订单……这两者本来就该一起出现，
   *  所以只判一个即可 —— 判 preset_content 更直接，它就是页面要显示的东西。 */
  preset_content?: string | null
  /** 份数。老订单（本次升级之前下的）是 null —— 后端**刻意不回填 1**：
   *  分不清「当时真的要 1 份」和「我们猜的 1 份」，猜错会写进对账。
   *  所以渲染时要区分 null（「未记录」）和具体的数字，不要 `?? 1`。 */
  copies?: number | null
  /** ⚠️ 遗留列：v20 起纸张并进了价目表，新订单这里恒为 null。
   *  展示上仍然读它（老订单有值），但**不要**再往上面写新东西。 */
  paper_type_id?: number | null
  /** 下单那一刻的纸张名（现在抄的是价目项的纸张）。管理员随时能改价目表，
   *  所以订单显示的是这个快照，不是价目表的现值。 */
  paper_name?: string | null
  paper_remark?: string | null

  /** 管理员把这单归到了哪条打印服务分组。
   *
   *  **和 preset_id 不是一回事**：preset_id 的含义是「下单时选了这条预设」，
   *  这一单本身就是那句话；而 preset_group_id 是「事后被人归进来的一单」（比如
   *  班里统一收表，有人没选预设、直接把文件传上来了）。两种单打的是同一份东西，
   *  所以按服务筛选时要把它们算在一起，但显示上必须分得清谁有文件、谁没有。 */
  preset_group_id?: number | null
  /** 分组名。服务端按 COALESCE(preset_group_id, preset_id) 取的那条预设的**现值**，
   *  和 preset_content 那个下单快照不同 —— 服务改名后这里会跟着变。 */
  preset_group_content?: string | null
  /** 下单人姓名 / 学号。**只有「凭单号核对」那一条接口返回**：
   *  柜台要拿它确认来的人是不是本人。订单列表一页 20 条，不给这个
   *  （那是一份花名册，不是柜台核对）。 */
  owner_real_name?: string | null
  owner_student_id?: string | null

  /** 这一单里的文件清单（一单可以有几份 —— 批量打印，2026-09-28 起）。
   *
   *  **服务端不回磁盘路径**（与详情页同一条纪律），只给名字、大小、页数。
   *  一份文件一张单是它的特例（数组里就一个元素），所以渲染时要按
   *  「有几份」分两种样子，不能一律当成「文件名」用。
   *  上面那个 `filename` 在多文件时是「第一份 等 N 份文件」那句摘要，
   *  仍然给着 —— 邮件、数据卡、老书签都在读它。 */
  files?: OrderFile[]
  /** 文件份数（= files.length）。列表里不逐份展开时用它显示「3 份」。
   *  单独给一个字段，是为了让界面不用先判 files 存不存在。 */
  file_count?: number
}

/** 订单里的一份文件。 */
export interface OrderFile {
  id: number
  filename: string
  /** 下单时记下的大小（字节）。老库回填的行没有这个值，服务端会拿磁盘上的
   *  真实大小兜底；两者都拿不到时是 null。 */
  size: number | null
  /** 这一份自己的页数。null = 没数出来（扫描件、加密、太大没扫）。 */
  pages?: number | null
  /** v24：这一份自己的打印参数快照。
   *
   *  **null 表示「沿用订单级的值」**（v24 之前的老单、以及整单一套参数的新单
   *  都会是 null），不是「没选」。展示时的读法是：
   *  先用本行的值，为空再看订单上的 color_type / duplex / copies /
   *  price_item_name / paper_name。
   *
   *  存快照而不是只存 id：三个月后管理员改了价目表，这一单当时按什么纸、
   *  什么名目算的钱不能跟着变。 */
  color_type?: ColorType | null
  duplex?: Duplex | null
  copies?: number | null
  price_item_id?: number | null
  price_item_name?: string | null
  paper_name?: string | null
  paper_remark?: string | null
}

/** 详情页的一份文件：在 OrderFile 之上多一个「还在不在盘上」。
 *
 *  按份给这个标志是有意的：管理员要能看出「3 份里有 1 份丢了」和
 *  「文件全没了」是两件不同的事 —— 只给一个总开关就分不出来。 */
export interface OrderDetailFile extends OrderFile {
  exists: boolean
}

export interface OrderListResponse extends ApiEnvelope {
  total: number
  page: number
  size: number
  orders: Order[]
}

/** 站点取件信息（site_assets 的两列）。地点为空时服务端已回退 env 的 PICKUP_ADDRESS，
 *  所以前端只需要判「有没有」。 */
export interface SitePickup {
  pickup_place: string | null
  pickup_hours: string | null
}

export interface MyOrdersResponse extends ApiEnvelope {
  orders: Order[]
  site: SitePickup
}

/** 订单操作留痕的动作名，与后端 config.ORDER_LOG_* 一一对应。
 *
 *  中文名（action_label）由服务端给，这里只用它取颜色和图标 ——
 *  两边各存一份中文映射的话，改文案时必漏一处，而漏掉的那一处不报错，
 *  只是时间线上那一行没有颜色。
 *
 *  动作集合一旦增加，这里的联合类型和 format.ts 的 LOG_ACTION_COLOR 都要跟着加：
 *  TS 会帮忙把所有取色的地方报出来，所以别把它写成 string。 */
export type OrderLogAction =
  | 'create'
  | 'claim'
  | 'release'
  | 'price'
  | 'reprice'
  | 'status'
  | 'withdraw'
  | 'download'
  /** 凭单号确认取件。和 'status' 分开是有意的：时间线上要能看出
   *  「柜台核对过码才交的件」和「管理员随手把状态改成已取件」是两回事。 */
  | 'pickup'
  /** 管理员把这一单归入某条打印服务分组（不是下单时选的预设）。 */
  | 'group'
  /** 打印机下发。成败各有一条（detail 里说清哪样）——
   *  它和 'download' 同族，都是「文件离开服务器」的动作。 */
  | 'print'

/** 一条订单操作记录。actor_* 是**动作发生当时**的身份 ——
 *  事后拿 users.role 反推的话，历史记录会跟着账号现状一起变。 */
/** 历史记录页的一行：订单留痕 + 它属于哪一单、把订单改成了什么状态。
 *
 *  与详情页时间线的 `OrderLog` 是同一份数据，多了 order_id / to_status ——
 *  详情页天然知道自己在看哪一单，所以不需要这两个字段。
 *  `to_status` 只有「改状态」「柜台取件」两类留痕才有值；v16 之前的老留痕是
 *  null（服务端刻意不倒推），但按状态筛选时服务端会用详情正文兜住，界面不用管。 */
export interface OrderLogRow extends OrderLog {
  order_id: number
  to_status: OrderStatus | null
}

/** 历史记录列表（分页）。 */
export interface OrderLogListResponse extends ApiEnvelope {
  total: number
  page: number
  size: number
  logs: OrderLogRow[]
}

/** 与列表**同一套筛选条件**下的统计。
 *
 *  `by_action` 十种动作全给（没有的记 0）、`by_status` 五个状态按流程顺序全给：
 *  界面直接照数组画，不另抄一份清单 —— 抄一份的话，后端少给一档时前端不知道，
 *  会稳稳留下一格永远是 0 的项（不报错，只是那句话是假的）。 */
export interface OrderLogStatsResponse extends ApiEnvelope {
  total: number
  by_action: { action: OrderLogAction; label: string; count: number }[]
  by_status: { status: OrderStatus; count: number }[]
  /** 按天趋势，**日期升序**（画图从左到右），最多 60 天 */
  by_day: { date: string; count: number }[]
  by_actor: { nickname: string | null; role_label: string | null; count: number }[]
}

export interface OrderLog {
  id: number
  action: OrderLogAction
  action_label: string
  detail: string | null
  actor_id: number | null
  /** 已经过对外口径转换：这里只会是 user / admin，不会出现 super */
  actor_role: Role | null
  actor_role_label: string
  actor_nickname: string | null
  create_time: string | null
}

/** 订单详情。比列表多的是「这一单是谁下的、文件还在不在、经历过什么」。
 *  刻意没有 file_path —— 服务端只回文件大小，绝对路径不出库。 */
export interface OrderDetail {
  id: number
  filename: string
  color_type: ColorType | null
  duplex: OrderDuplex | null
  remark: string | null
  status: OrderStatus
  pickup_code: string | null
  user_id: number | null
  owner_nickname: string | null
  owner_real_name: string | null
  owner_student_id: string | null
  owner_dorm: string | null
  /** 下单人的联系方式（含义同 Order 上那两个字段）。
   *  详情页也要给：管理员点进详情，多半就是为了联系这个学生，
   *  让他为了一个微信号再退回去翻列表，等于白点一次。 */
  owner_contact_type: ContactType | null
  owner_contact: string | null
  claimed_by: number | null
  claimer_nickname: string | null
  price: number | null
  /** 下单时的预估价与它依据的页数（含义同 Order.est_price）。 */
  est_price: number | null
  est_pages: number | null
  /** 选的哪一条价目项与它的名字快照（含义同 Order.price_item_name）。 */
  price_item_id: number | null
  price_item_name: string | null
  /** 这一单从哪条路下的（含义同 Order.source）。 */
  source: OrderSource | null
  priced_by: number | null
  pricer_nickname: string | null
  create_time: string | null
  update_time: string | null
  claim_time: string | null
  price_time: string | null
  /** 上传时的大小（字节）；文件已被清掉时是 null。**多文件单这里是各份之和** ——
   *  逐份的大小看 files。 */
  file_size: number | null
  /** 文件还在不在磁盘上。false 时界面上要给个明确提示 ——
   *  「订单还在、文件没了」是运维要知道的事，不该只是一个失效的下载按钮。
   *  预设单没有文件，这里**也是 false**，但那是正常情况，不是丢文件：
   *  要区分的话看 filename / preset_content，别把预设单渲染成「文件丢了」。
   *  多文件单这里是「**至少还有一份在**」—— 哪一份丢了逐份看 files。 */
  file_exists: boolean
  /** 这一单的文件清单，**逐份带在不在盘上**（一单可以有几份，2026-09-28 起）。 */
  files: OrderDetailFile[]
  /** 用的哪条预设；null = 传文件的单 */
  preset_id: number | null
  /** 下单那一刻预设的原文 */
  preset_content: string | null
  /** 份数；老订单是 null（后端刻意不回填，见 Order.copies） */
  copies: number | null
  paper_type_id: number | null
  paper_name: string | null
  paper_remark: string | null
  /** 归入的打印服务分组（含义见 Order.preset_group_id）；null = 没归类 */
  preset_group_id?: number | null
  /** 分组名（服务端取的是这条预设的现值） */
  preset_group_content?: string | null
  /** 打印机下发凭证（含义见 Order.print_sent_time）。详情页要多给一样东西：
   *  print_job_id —— 卡纸缺纸时对着打印机面板上的作业号查，这里是唯一的钥匙。 */
  print_sent_time?: string | null
  print_error?: string | null
  print_job_id?: string | null
}

/** 凭单号核对的响应。就是列表那一行订单，外加两个只在柜台核对时给的字段。
 *
 *  单独起一个类型而不是复用 Order：这样 owner_real_name / owner_student_id
 *  在这条接口上就是**必有**的，界面上不用写一堆 `?? '—'` 去兜底
 *  ——而列表接口那边它们本来就不存在，写成可选才诚实。 */
export interface PickupOrder extends Order {
  owner_real_name: string | null
  owner_student_id: string | null
}

export interface PickupLookupResponse extends ApiEnvelope {
  order: PickupOrder
}

export interface OrderDetailResponse extends ApiEnvelope {
  order: OrderDetail
  logs: OrderLog[]
}

/** 文件预览票据。后端签好的短时票据与代理入口 URL。 */
export interface PreviewTicketResponse extends ApiEnvelope {
  ticket: string
  filename: string
  /** 相对站点根的 iframe 地址（/api/preview/kk/<ticket>/onlinePreview?...） */
  url: string
  /** 预览提示（例如 Word 文档由 LibreOffice 渲染的说明），空/缺省就不显示。 */
  notice?: string
}
