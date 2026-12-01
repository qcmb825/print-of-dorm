/** 后端 DTO 类型 —— 与 Flask 各路由的响应一一对应。
 *  改动接口时先改这里，TS 会把所有受影响的调用点报出来。
 */

export type Role = 'user' | 'admin' | 'super'

/** 对外只有两种叫法。第三种的文案刻意与 admin 完全相同：
 *  给它单独起个名字，等于在界面上给那一行盖了个「这行不一样」的记号。
 *  后端出库前也会把角色名一起换掉（config.public_role_label），两边口径一致。 */
export const ROLE_LABELS: Record<Role, string> = {
  user: '普通用户',
  admin: '管理员',
  super: '管理员',
}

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

export type ContactType = 'wechat' | 'qq' | 'email'

export const CONTACT_LABELS: Record<ContactType, string> = {
  wechat: '微信',
  qq: 'QQ',
  email: '邮箱',
}

/** 「其他联系方式」的可选类型：微信 / 邮箱，**不含 QQ**。
 *
 *  QQ 号已经单列成一个必填字段（见 User.qq），因为它能确定性拼出
 *  `<QQ号>@qq.com`，而微信号推不出任何邮箱地址 —— 取件提醒是发邮件的。
 *  两处都能填 QQ 的话，两边值不一样时谁也说不清信该发给哪一个。
 *
 *  与后端 config.OTHER_CONTACT_TYPES 对齐。身份审核申请（AuditRequestDialog）
 *  仍走三选一的 CONTACT_LABELS：申请人还没有账号，他完全可能只有微信，
 *  硬套「QQ 必填」等于先把他挡在门外 —— 而那正是审核通道要解决的事。
 */
export type OtherContactType = 'wechat' | 'email'

export const OTHER_CONTACT_LABELS: Record<OtherContactType, string> = {
  wechat: '微信号',
  email: '邮箱地址',
}

/** 账号状态。三种都要写全：'closed' 是注销 ——
 *  界面上要拿它区分「临时停用」和「已经走的人」，只写前两种的话，
 *  列表里已注销的行会取不到分支，看起来和正常账号一样（而且不报错）。 */
export type AccountStatus = 'active' | 'disabled' | 'closed'

export const ACCOUNT_STATUS_LABELS: Record<AccountStatus, string> = {
  active: '启用',
  disabled: '已禁用',
  closed: '已注销',
}

/** 所有接口的外层信封；code === 0 才算成功。 */
export interface ApiEnvelope {
  code: number
  msg?: string
  csrf?: string
  /** 失败时的机器可读原因，只在少数「还有别的出路」的场景出现 ——
   *  目前有两个：CSRF 令牌过期（'csrf'）和注册需要人工审核（need_audit）。
   *  前端一律按字段分流，绝不比对 msg 里的中文：后端改一个字，
   *  自愈逻辑和审核入口就会静默消失，而且不报任何错。 */
  reason?: string
  /** 注册专用：学号不在名单上，走一遍人工审核就能注册。 */
  need_audit?: boolean
}

export interface User {
  id: number
  nickname: string
  real_name: string
  student_id: string
  dorm: string
  contact_type: ContactType | null
  contact: string | null
  /** QQ 号。**必填**（注册/自助改资料时由后端 validate_qq 把关）。
   *
   *  取件提醒是发到 `<QQ号>@qq.com` 的，所以这一栏决定「能不能收到取件邮件」，
   *  而 contact_type 那组只是备用线索。空串 = 老账号还没补填 ——
   *  这列是 v14 才加的，SQLite 加不了 NOT NULL 列，历史账号一律为 NULL，
   *  它们靠登录后的补填提示引导，不靠校验放水（见 utils.validate_qq 的 docstring）。 */
  qq: string
  role: Role
  role_label?: string
  status?: AccountStatus
  create_time?: string | null
  last_login?: string | null
  /** 这个账号要不要多给一个「高级视图」入口。
   *
   *  和 role 是两件事，别合并：role 已经收敛成 user / admin 两种，
   *  而「谁是默认管理员」这件事就靠这个布尔值传达 ——
   *  正是为了不在界面上留下第三种角色名，它才单独存在。
   *  它只决定**界面**给不给你入口，能不能调那些接口始终由服务端说了算。 */
  advanced?: boolean
  /** 有没有上传过微信收款码。
   *
   *  没上传只是「取件邮件里不带收款码图」，不影响开关 ——
   *  邮件文案会换成「请到取件点向管理员付款」，而不是发一封破图的信。 */
  has_pay_qr?: boolean
  /** 收款码的版本号（就是服务端的落盘文件名）。
   *
   *  它唯一的用途是给 <img> 当缓存标识：不带着它的话，管理员刚换完码，
   *  浏览器还在放旧图，他会以为上传没生效，然后反复上传。
   *  空串 = 没上传。别拿它去拼文件路径，它只在 /api/me/pay-qr?v= 这一个位置有用。 */
  pay_qr_version?: string
}

export interface MeResponse extends ApiEnvelope {
  csrf: string
  user: User | null
}

/** 自助改资料的响应：只回**可改的那几个字段**，不是一整条 User。
 *
 *  后端刻意只给这几项（见 routes/account.py 的 api_me_update_profile），
 *  因为这里的目的是刷新顶栏昵称、用户菜单里的姓名 —— 顺手把 role、状态
 *  也发一遍，就多出一次「这些字段要不要同步进 store」的决定。
 *  类型上照着后端那样只列这几项，多了反而会骗人。 */
export interface ProfileUpdateResponse extends ApiEnvelope {
  user: {
    nickname: string
    dorm: string
    qq: string
    contact_type: ContactType | null
    contact: string | null
  }
}

/** 磁盘配额快照，来自 `orders.quota_snapshot()`。
 *
 *  **字段名必须与后端一字不差**：对不上时 TS 查不出来（都是 number），
 *  页面上只是静默少显示一个数。后端那份同时喂给上传闸门，
 *  所以「设置页说还有余量、上传却被拦」这种矛盾不会出现。
 *
 *  分两类数量的原因：订单里的文件是**已经落盘、要留给打印的**，
 *  而未完成的分片会话是**上传到一半的临时数据**。两者的处置方式完全不同
 *  （等接单 / 撤单 vs 重新上传或放弃），页面得分开说，用户才知道该动哪一个。 */
export interface UsageSnapshot {
  /** 未接单、未取件的订单占用（这些文件还在服务器上等着打） */
  orders_bytes: number
  orders_count: number
  /** 未完成的分片上传会话占用 */
  chunks_bytes: number
  chunks_count: number
  /** 最多允许多少个未完成会话（后端 MAX_PENDING_PER_USER） */
  chunks_max: number
  /** 上面两项之和，也就是配额真正比对的数字 */
  used_bytes: number
  quota_bytes: number
}

/** 设置页（`GET /api/me/overview`）—— 只关于自己的那几项。
 *
 *  刻意**不含**全站单数、排名、别人昵称：那是 /api/board 的口径。
 *  多给一个数就多一次「这个数该不该公开」的产品决定。 */
export interface MeOverviewResponse extends ApiEnvelope {
  account: {
    nickname: string
    real_name: string
    student_id: string
    dorm: string
    qq: string
    contact_type: ContactType | null
    contact: string | null
    create_time: string | null
    last_login: string | null
  }
  orders: {
    total: number
    /** 待计费 + 待打印 + 打印中。待计费也算「没结束」——
     *  不算进去的话，刚下单的人会看到「进行中 0」而以为没提交上。 */
    in_progress: number
    ready: number
    done: number
    /** 已计费订单的金额合计（元）。待计费的单价钱还不知道，不计入。 */
    spent: number
  }
  usage: UsageSnapshot
}

/** 用户偏好（`GET/PUT /api/me/prefs`）。
 *
 *  服务端 `prefs.py` 是**唯一事实来源**：网页这一页、机器人「设置」命令、
 *  取件提醒线程读的是同一份。所以这里的字段名必须与那张表逐字对齐 ——
 *  拼错一个键不会报错，只会在保存时被白名单静默丢掉，用户看到「已保存」而实际没变。
 *  空串一律表示「没设过」（免打扰、默认参数都是这个约定），不是一个合法的取值。 */
export interface UserPrefs {
  /** 取件提醒推不推到这个 QQ（机器人私聊） */
  notify_qq: boolean
  /** 取件提醒发不发邮件 */
  notify_mail: boolean
  /** 'HH:MM'；两头都空 = 不启用免打扰。只给一头会被后端 400（只给一头等于没设） */
  quiet_from: string
  quiet_to: string
  /** 'single' | 'double' | ''（'' = 每次下单都问） */
  default_duplex: string
  default_copies: number | null
  /** 默认价目项。**没有 default_color**：颜色由价目项本身决定
   *  （「A4 70g · 黑白」这一档就是黑白），再留一个默认颜色就会与它打架。 */
  default_price_item_id: number | null
  /** 「我的订单」里不显示已取件的单；机器人「订单」同样按它收口 */
  hide_done_orders: boolean
  /** 机器人用卡片回「表格型」查询；关掉就一律纯文本 */
  card_replies: boolean
  /** 机器人「订单」一次列几条（后端夹在 3-20） */
  orders_page_size: number
}

export interface PrefsResponse extends ApiEnvelope {
  prefs: UserPrefs
  /** 服务端把偏好翻成的人话。网页与机器人**共用这几句** ——
   *  两边各写一套话术的话，改一处另一处就留在旧说法上，而且不报错。 */
  lines: string[]
}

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

export interface AdminUser extends User {
  status: AccountStatus
  order_count: number
  claimed_count: number
  /** 这一行是不是调用者自己。只用来决定哪些按钮不显示 ——
   *  真正拦住「改自己」的是接口里的判断，前端藏按钮只是免得人白点一次。 */
  is_self: boolean
  /** 只有默认管理员显式带 ?detail=1 请求时才解密返回（见 routes/admin.py）。 */
  password?: string
}

export interface AdminUsersResponse extends ApiEnvelope {
  total_users: number
  /** 本次响应有没有带明文密码。字段名就是后端的 detail，
   *  这里千万别照感觉写成 with_password —— 对不上时后端不会报错，
   *  只会把密文列静静地空着（`with_password` 是老版本的叫法）。 */
  detail: boolean
  include_closed: boolean
  /** 列表里藏了几个已注销的账号。只给数字不给名单：开关没打开时，
   *  这些人的资料就真的不该出现在响应体里。 */
  closed_total: number
  users: AdminUser[]
}

/** 恢复注销账号时撞上的占用者。一个账号被注销后，它的昵称和学号
 *  会立刻让给别人，所以「恢复」可能因为名字已经有人用而失败 ——
 *  这时后端把这些信息结构化地还回来，好让操作者知道该去找谁。 */
export interface RestoreConflict {
  label: string
  value: string
  owner_id: number
  owner_nickname: string
}

export interface RestoreResponse extends ApiEnvelope {
  conflicts?: RestoreConflict[]
}

export interface DashboardStats extends ApiEnvelope {
  users: {
    total: number
    active: number
    disabled: number
    new_7d: number
    by_role: Record<string, number>
  }
  orders: {
    total: number
    claimed: number
    unclaimed: number
    /** 此刻停在「待计费」的单量 */
    unpriced: number
    /** 已计费单的金额合计（元）。不管有没有取件 —— 它是「累计计费」，不是「已收账」 */
    revenue: number
    by_status: Record<string, number>
    by_color: Record<string, number>
    by_duplex: Record<string, number>
  }
  daily: { date: string; count: number }[]
  top_claimers: { nickname: string; count: number }[]
}

/** 服务数据（学生端「服务数据」页）。字段名逐个对应 routes/orders.py 的 api_board。
 *
 *  别拿 DashboardStats 来复用：这条响应里**刻意没有金额**（revenue 只在管理端那份里），
 *  复用了类型就等于给前端开了个「顺手也把金额画出来」的口子。
 *  两边的字段名也确实不一样（这边是 mine / queue / boards，那边是 users / orders），
 *  而且管理端那份**保留**了 daily 与 orders.unclaimed，这边没有 —— 同一个数在业主的看板上
 *  是本职，发给登录学生就是经营数据外泄，所以这两份类型不能互相顶上。 */
export interface ServiceBoard extends ApiEnvelope {
  /** 我自己的概览。**刻意不含站点规模**（总单数 / 近 7 天 / 账号数）：
   *  那些是经营数据，后端 SQL 里就没查 —— 不是这里少一个字段，
   *  而是响应体里根本没有，网络面板里也看不到。 */
  mine: {
    /** 我的累计单数。跟累计榜上「你共 N 单」是同一个数（后端同源取的） */
    total: number
    /** 进行中：待计费 / 待打印 / 打印中。刚提交完在等报价的也算 */
    active: number
    /** 我还没取的件数（状态「可取件」） */
    ready: number
    /** 我在累计榜上的名次。**没下过单时后端也返回 1**，页面必须先判 total */
    rank: number
    /** 累计榜上一共有多少人上榜 */
    ranked: number
  }
  queue: {
    /** 排队里各档各剩多少单，**按流程先后排好序的数组**（后端给全 4 档，没单的是 0）。
     *
     *  为什么是数组不是 `{ 状态: 数量 }`：Flask 的 JSON 序列化默认对键排序
     *  （`app.json.sort_keys`，Flask 2.3+ 起默认 True），字典里在 config 中按流程
     *  摆好的顺序，发出去会变成「可取件 / 待打印 / 待计费 / 打印中」这种字面顺序。
     *  排队这一行要的正是顺序，而 JSON 对象的键顺序规范上不作数，只能交给数组。
     *
     *  **没有「已取件」**：它已经出队，而且那是个累计数、属站点规模，
     *  后端压根没往响应里放。所以这里也不是 `OrderStatus[]` ——
     *  类型上就摆明「后端给什么画什么」，界面上那句「按后端给的顺序画」才是真的。
     *
     *  **原先这里还有一个 `unclaimed`（全站还没人接的单数）**，已随站点规模一起撤回：
     *  它不是「哪一档堵住了」，而是站点总量，与上面四个数相加其实重叠。
     *  现在后端不查也不发，所以类型里也没有 —— 这一条不是「界面不画」。 */
    statuses: { status: OrderStatus; count: number }[]
  }
  /** 两个榜（近 30 天 / 累计）一次性都给，切换不再发请求：
   *  两个查询都小，而切一下就要转圈的样子更像是页面卡住了。
   *
   *  这里原先还有 `daily`（近 14 天**全站**单量），已随站点规模一起撤回：
   *  那条 SQL 里没有 user_id 条件，画的是所有人在干什么，属业主的经营数据。
   *  要看自己的趋势得另开按 user_id 过滤的口径，不能把全站的数顺手发出去。 */
  boards: Board[]
}

export interface Board {
  key: 'recent' | 'all'
  label: string
  /** 榜上的英文小注，跟别的页面一样当装饰用 */
  hint: string
  /** 前 10 名。名次已经排好，`rank` 直接用，前端不要再自己按数组下标算 ——
   *  后端并列时的排序规则（同单数按最近下单）在这里是看不出来的。 */
  top: BoardEntry[]
  /** 我在这张榜上的位置。没下过单时 count 是 0、rank 是 1，不是 null */
  me: { count: number; rank: number; ranked: number }
}

export interface BoardEntry {
  rank: number
  /** 别人的昵称已由**服务端**打码（张*三），只有 is_me 那行是完整的 ——
   *  之所以不在前端打码：前端能拿到的东西，网络面板里也拿得到。 */
  nickname: string
  count: number
  is_me: boolean
}

export type AnnounceFont = 'system' | 'songti' | 'heiti' | 'kaiti' | 'mono'

export const ANNOUNCE_FONTS: Record<AnnounceFont, { label: string; css: string }> = {
  system: { label: '默认黑体', css: 'system-ui, "Microsoft YaHei", Arial, sans-serif' },
  songti: { label: '宋体', css: '"SimSun", "Songti SC", serif' },
  heiti: { label: '黑体', css: '"Microsoft YaHei", "PingFang SC", sans-serif' },
  kaiti: { label: '楷体', css: '"KaiTi", "STKaiti", serif' },
  mono: { label: '等宽', css: 'ui-monospace, Consolas, monospace' },
}

export interface Announcement {
  id: number
  content: string
  font_family: AnnounceFont
  font_size: number
  font_color: string
  is_active?: number
  update_time?: string | null
  author?: string | null
}

export interface AnnouncementResponse extends ApiEnvelope {
  announcement: Announcement | null
}

export interface AnnouncementListResponse extends ApiEnvelope {
  announcements: Announcement[]
}

export type TicketStatus = 'open' | 'closed'

export interface Ticket {
  id: number
  subject: string
  status: TicketStatus
  user_id?: number
  create_time: string | null
  update_time: string | null
  unread: number
  msg_count: number
  last_body: string | null
  owner_nickname?: string | null
}

export interface TicketListResponse extends ApiEnvelope {
  staff: boolean
  unread_total: number
  tickets: Ticket[]
}

export interface TicketMessage {
  id: number
  sender_id: number | null
  sender_role: Role
  body: string
  create_time: string | null
  sender_nickname: string | null
}

export interface TicketDetailResponse extends ApiEnvelope {
  ticket: {
    id: number
    subject: string
    status: TicketStatus
    is_mine: boolean
    owner_nickname: string
  }
  messages: TicketMessage[]
  /** 增量轮询的起始游标：最后一条消息的 id，没有消息时为 0。 */
  last_id: number
}

/** 增量拉取新消息的响应（轮询专用）。
 *  服务端在**没有新消息时不会写库**，所以这个接口可以放心高频调用，
 *  不会把「有没有人看」这件事搞乱。
 */
export interface TicketMessagesResponse extends ApiEnvelope {
  status: TicketStatus
  messages: TicketMessage[]
  last_id: number
}

/* ---------------- 身份审核（学号不在名单上时的人工通道） ----------------
   和「审计日志」没有关系：这里指的是「这个人是谁，该不该放他注册」。
   状态字符串由后端 config.AUDIT_STATUSES 定，标签拿后端发的 status_label，
   前端不自己翻译 —— 两边各写一套，改的时候必漏一处。 */
export type AuditStatus = 'pending' | 'approved' | 'rejected'

export const AUDIT_STATUSES: AuditStatus[] = ['pending', 'approved', 'rejected']

/** 申请本体。注意**没有密码**：申请不等于注册，
 *  不能让一个还没通过审核的人提前把密码交给系统存着。 */
export interface AuditRequest {
  id: number
  student_id: string
  real_name: string
  contact_type: ContactType
  /** 管理端列表才有；查进度那个接口刻意不返回它（那是个未登录可调的接口） */
  contact?: string
  note: string | null
  status: AuditStatus
  status_label?: string
  review_note?: string | null
  reviewed_by?: number | null
  reviewer_nickname?: string | null
  create_time: string | null
  review_time?: string | null
}

/** 查询进度的返回：比列表少得多，只够让申请人知道「到哪一步了」。 */
export interface AuditStatusResponse extends ApiEnvelope {
  request: {
    student_id: string
    status: AuditStatus
    status_label: string
    review_note: string | null
    create_time: string | null
    review_time: string | null
  }
}

export interface AuditListResponse extends ApiEnvelope {
  requests: AuditRequest[]
  /** 三个状态都有键，后端已经补过 0，前端不用再写一层 `|| 0` */
  counts: Record<AuditStatus, number>
}


/* ---- QQ 机器人引导（悬浮窗）----
 *
 * 「显示还是已收起」由**服务端**说了算（user_prefs.bot_hint_clicks）：
 * 只在前端藏起来的话，换个人、换个浏览器就又冒出来了。 */
export interface BotHint {
  /** 被点掉过几次 */
  clicks: number
  /** 点满这么多次就永久收起（服务端给的，前端不自己比数字）。
   *
   *  **可选**：只有 `GET /api/bot-hint` 会回它。dismiss / reset 两个接口
   *  （routes/bot_hint.py）只回「现在点了几次、收没收起」，从来不给这个值 ——
   *  把它们定成必填，等于让那两个响应的类型在说谎（读到的其实是 undefined）。 */
  max_clicks?: number
  /** 是否已经永久收起（clicks >= max_clicks） */
  closed: boolean
  /** 管理员上传过二维码没有（没有就不画 <img>，改显示一句说明）。
   *  **可选**：同样只有 `GET /api/bot-hint` 会回（dismiss / reset 与二维码无关）。
   *  二维码那张图本身就是 `/api/bot-qr`，未登录也能取 —— 别拿它当显示前提。 */
  has_qr?: boolean
}

/** dismiss / reset 的返回：只有计数和「收没收起」。
 *  单独一个类型而不是复用 BotHint —— 那两条接口**不返回** max_clicks / has_qr，
 *  拿 BotHint 去接它们，模型就会允许「读到 undefined 还以为读到了」。 */
export interface BotHintState {
  clicks: number
  closed: boolean
}


/* ---- 抽奖（v28 加，v30 起一期多奖品、可多期并存）----
 *
 * 时间字段后端已按全站约定转成本地时间（routes/lottery.py 的 _to_local），
 * 前端用 shortTime/fullTime 直接格式化，不做第二次时区换算。
 * 「参与人名单只给昵称」的分级在后端 SELECT 里就划开了 —— 学生端这个类型
 * 里**没有**姓名/学号/宿舍字段，不是「前端没显示」，是根本拿不到。
 *
 * 一期可以有**多档奖品**（一等奖 + 安慰奖），所以 prize 是一张列表；
 * 顶层不再有 prize_name / prize_quantity —— 那是 v30 之前「一期一个奖品」
 * 时代的形状，保留它等于让两处各说一份。 */
export interface LotteryHint {
  active: boolean
  /** 在架活动的期数（多期并存时徽标要显示「2」，不能只说「有」）。 */
  count: number
  /** 只要还有一期在抽就算 open —— 徽标文字靠它区分「抽奖 / 开奖」。 */
  status: 'open' | 'drawn' | null
}

/** 参与资格口径（后端 routes/lottery.py 的 AUDIENCES）：
 *  all = 登录即可参与；pickup = 近 30 天取件成功才能参与。
 *  这是**每期活动自己的设定**，不是全局开关 —— 学生端那句副标题照它写。 */
export type LotteryAudience = 'all' | 'pickup'

/** 一期里的一档奖品。档位顺序 = 后端 sort_order（一等奖在前）。 */
export interface LotteryPrize {
  id: number
  prize_name: string
  /** 这一档的总份数（含 carry_in） */
  prize_quantity: number
  /** 建这一期时带入的上期同名奖品结余 */
  carry_in: number
  /** 已中人数（开奖前恒 0） */
  winner_count: number
  has_image: boolean
  /** 配图版本（= 库里的文件名）。取图 URL 带上它当缓存键：
   *  不带的话换图后浏览器 max-age 一天内仍显示旧图，而界面没有任何异常。 */
  image_version: string
}

export interface Lottery {
  exists: true
  id: number
  status: 'open' | 'drawn'
  prizes: LotteryPrize[]
  /** 首奖品名 —— 只用于「这一期抽什么」的一句话摘要（徽标、卡片标题）。
   *  它不是另一份真相：值就取自 prizes[0]，要显示具体奖品一律走 prizes。 */
  headline: string
  audience: LotteryAudience
  draw_at: string
  archive_at: string | null
  drawn_at: string | null
  participant_count: number
  /** 昵称列表（上限 LOTTERY_PARTICIPANT_LIMIT，截断时看 participants_truncated） */
  participants: string[]
  participants_truncated: boolean
  /** 名单上限本身（后端可配）—— 文案里的「仅列前 N 人」要用它，不要写死 500。 */
  participant_limit: number
  winners_truncated: boolean
  /** 只有已开奖才非空 */
  winners: string[]
  joined: boolean
  is_winner: boolean
  /** 中了哪一档（没中 / 没参与都是 null）。一人一期至多中一个，所以是单值。 */
  won_prize: LotteryPrize | null
  eligible: boolean
  /** no_pickup=近 30 天没有取件成功的订单（只有 pickup 口径会出现）；
   *  closed=已截止/已开奖 */
  ineligible_reason: 'no_pickup' | 'closed' | null
}

export interface LotteryNone {
  exists: false
}

/** 响应有两层：items 是**全部在架活动**（v30 起可以多期并存）。
 *  顶层那几个字段是第一期的复制，留给只认单期的老逻辑 —— 新代码一律走 items。 */
export type LotteryResponse =
  | (Lottery & { exists: true; items: Lottery[]; code: number })
  | (LotteryNone & { code: number })

/** 管理端列表/详情共用的一期摘要 */
export interface LotteryAdminItem {
  id: number
  prizes: LotteryPrize[]
  /** 档数（列表上写「3 档」比把名字全列出来更适合表格） */
  prize_count: number
  headline: string
  /** 参与资格口径（见 LotteryAudience）：建活动时定，开奖前可改 */
  audience: LotteryAudience
  draw_at: string
  archive_at: string | null
  status: 'open' | 'drawn' | 'archived'
  drawn_at: string | null
  create_time: string
  participant_count: number
  winner_count: number
  /** 各档「份数 - 已中人数」之和；只有开奖后才有值 */
  leftover: number | null
}

export interface LotteryAdminEntry {
  user_id: number
  nickname: string
  real_name: string
  student_id: string
  dorm: string
  qq: string | null
  joined_at: string
  /** 中的哪一档；null = 没中 */
  win_prize_id: number | null
  win_prize_name: string | null
  is_winner: boolean
  notify_time: string | null
  /** no_mailbox / smtp；null = 已通知或还没轮到 */
  notify_error: string | null
}

export interface LotteryAdminDetail extends LotteryAdminItem {
  entries: LotteryAdminEntry[]
}

/** 表单里的一档奖品。id 只有编辑已有档时才有：带上它后端才认「这是原来那一档」，
 *  从而保住已经上传的配图和建期时定格的 carry_in。 */
export interface LotteryPrizeInput {
  id?: number
  prize_name: string
  prize_quantity: number
}

/** 建/改活动的输入。时刻用 epoch 毫秒（NDatePicker 的原生值），
 *  后端按本地时区解释再转 UTC 入库。 */
export interface LotteryInput {
  prizes: LotteryPrizeInput[]
  audience: LotteryAudience
  draw_at_ms: number
  archive_at_ms?: number | null
}
