import type { ApiEnvelope } from './common'

export type Role = 'user' | 'admin' | 'super'

/** 对外只有两种叫法。第三种的文案刻意与 admin 完全相同：
 *  给它单独起个名字，等于在界面上给那一行盖了个「这行不一样」的记号。
 *  后端出库前也会把角色名一起换掉（config.public_role_label），两边口径一致。 */
export const ROLE_LABELS: Record<Role, string> = {
  user: '普通用户',
  admin: '管理员',
  super: '管理员',
}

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
