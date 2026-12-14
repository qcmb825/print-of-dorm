/** 接口封装 —— 按功能域分组，返回的已经是拆过信封的强类型数据。
 *  路径与权限见 README「接口一览」和 routes/ 下各模块。
 */
import { del, download, get, getBinary, post, put, putRaw, upload } from './client'
import type {
  AdminUsersResponse,
  BotHint,
  BotHintState,
  AnnounceFont,
  AnnouncementListResponse,
  AnnouncementResponse,
  AuditListResponse,
  AuditStatus,
  AuditStatusResponse,
  ChunkPendingResponse,
  ChunkSession,
  DashboardStats,
  Duplex,
  EstimateResponse,
  EstimateFilesRequest,
  MeOverviewResponse,
  MeResponse,
  OrderLogListResponse,
  OrderLogStatsResponse,
  MyOrdersResponse,
  OrderDetailResponse,
  OrderListResponse,
  OrderStatus,
  OtherContactType,
  PrinterInput,
  PrinterListResponse,
  PrinterProbeResponse,
  PrinterStatusListResponse,
  PaperTypeListResponse,
  PickupLookupResponse,
  PreparedOrderRequest,
  PresetInput,
  PriceItemInput,
  PriceItemListResponse,
  PriceRules,
  PriceTableResponse,
  PrefsResponse,
  PricePreviewResponse,
  PreviewTicketResponse,
  PriceRulesInput,
  PresetOrderRequest,
  PrintOptionsResponse,
  PrintPresetListResponse,
  ProfileUpdateResponse,
  RestoreResponse,
  Role,
  ServiceBoard,
  SitePickup,
  TicketDetailResponse,
  TicketListResponse,
  TicketMessagesResponse,
  TicketStatus,
  UploadOptions,
  UploadPrepareResponse,
  UploadResponse,
  UserPrefs,
  LotteryAdminDetail,
  LotteryAdminItem,
  LotteryHint,
  LotteryInput,
  LotteryResponse,
} from './types'

/* 账号 */
  /** 密码找回（QQ 邮箱验证码）。
   *
   *  两个接口都是公开的（没登录才需要找回密码），所以：
   *   · 请求仍然要带 CSRF 令牌 —— 前端从页面入口或 /api/me 拿；
   *   · 服务端对「学号存不存在」一律回同一句话，前端**不要**根据响应判断账号是否存在；
   *   · 发码与验码都有按 IP + 按学号的限流，命中时是 429，
   *     界面要说「稍后再试」而不是「学号不对」。
   */
  export const passwordApi = {
    /** 发验证码到 <QQ号>@qq.com。响应永远是同一句话。 */
    forgot: (studentId: string) =>
      post<{ code: number; msg: string }>('/api/password/forgot', { student_id: studentId }),
    /** 用验证码换新密码。成功后服务端会让所有旧会话失效，所以要回登录页重新登录。 */
    reset: (payload: { student_id: string; code: string; password: string }) =>
      post<{ code: number; msg: string }>('/api/password/reset', payload),
  }

export const authApi = {
  /** 应用启动时的握手：拿当前登录用户，顺便领一张 CSRF 令牌。未登录时返回 401。 */
  me: () => get<MeResponse>('/api/me'),
  login: (identifier: string, password: string) =>
    post<MeResponse>('/api/login', { identifier, password }),
  register: (payload: Record<string, unknown>) => post<MeResponse>('/api/register', payload),
  logout: () => post<{ code: number; msg: string }>('/api/logout'),

  /** 设置页要的那一份汇总：我的资料 + 我的订单概况 + 在盘用量。
   *
   *  为什么不动用现成的两个接口 ——
   *  /api/my-stats 是柱状图 + 分布的形状，塞进设置页等于挂一屏图表；
   *  /api/board 是公开口径，里面**刻意不含金额**，而设置页要显示「我花了多少」。
   *  所以后端单开一份最小集合（routes/account.py: api_me_overview）。 */
  overview: () => get<MeOverviewResponse>('/api/me/overview'),

  /** 自助改资料。只能改昵称 / 宿舍 / QQ / 其他联系方式 ——
   *  姓名和学号由服务端从当前会话带进来，改不了（那是身份核验的依据）。 */
  updateProfile: (payload: ProfilePayload) =>
    put<ProfileUpdateResponse>('/api/me/profile', payload),

  /** 自助改密码。改完服务端会把 session_epoch +1（其它设备全部掉线），
   *  但当前会话会跟着更新，所以这里不需要重新登录。
   *  响应里带回**新的 CSRF 令牌**，client.ts 会照常轮换。 */
  changePassword: (currentPassword: string, newPassword: string) =>
    put<{ code: number; msg: string; csrf?: string }>('/api/me/password', {
      current_password: currentPassword,
      new_password: newPassword,
    }),

  /** 我的偏好（通知开关、免打扰、默认打印参数、订单列表显示）。
   *
   *  与机器人「设置」命令读写的是**同一份**（服务端 prefs.py）。返回里的 `lines`
   *  是服务端翻好的人话，两个入口共用 —— 页面自己再拼一套解释文案，
   *  迟早与机器人那边对不上，而且谁都不会发现。
   *
   *  保存接口只认白名单里的键，多余字段静默忽略（所以拼错键名不会报错，
   *  只会「保存成功但没变」—— 加字段时务必与 api/types.ts 的 UserPrefs 对齐）。 */
  prefs: () => get<PrefsResponse>('/api/me/prefs'),

  savePrefs: (payload: Partial<UserPrefs>) => put<PrefsResponse>('/api/me/prefs', payload),

  /* 微信收款码：每个管理员只管自己那一张。谁接的单，学生就付给谁，
     所以邮件里嵌的必须是接单人自己的码，不是全局一张。

     服务端这三个接口都是 ROLE_ADMIN 起步。前端把入口藏起来只是省得普通人
     点进来碰一鼻子灰，真正把关的始终是服务端。 */
  payQr: {
    /** 上传或替换。multipart，字段名固定是 file。 */
    upload: (file: File) => {
      const form = new FormData()
      form.append('file', file)
      return upload<{ code: number; msg: string; pay_qr_version?: string }>('/api/me/pay-qr', form)
    },
    remove: () => del<{ code: number; msg: string }>('/api/me/pay-qr'),
    /** 预览地址。必须带上版本号（落盘文件名）做缓存标识 ——
     *  不带的后果是换完码浏览器还在放旧图，看着像上传没生效。
     *  这不是 XHR，走的是浏览器的图片加载，所以不经过 client.ts，
     *  也就不需要 CSRF 令牌（它是个纯 GET 读接口）。 */
    url: (version?: string) => `/api/me/pay-qr?v=${encodeURIComponent(version || '')}`,
  },
}

/** 自助改资料提交的字段。学号/姓名不在其中 —— 后端从会话里取，这里不传。 */
export interface ProfilePayload {
  nickname: string
  dorm: string
  qq: string
  /** 其他联系方式的类型。整组留空时传 null（后端也接受空串，会归一成 NULL）。 */
  contact_type: OtherContactType | null
  contact: string | null
}

/* 订单：学生端 */
/** 文件预览（kkFileView 代理）。浏览器永远不直连 kkFileView，
 *  只拿后端签好的短时票据，再让 iframe 指向票据对应的代理入口。 */
export const previewApi = {
  /** 订单里某一份文件的预览票据。学生只能看自己的单，管理员可看所有。 */
  orderFile: (orderId: number, fileId: number) =>
    get<PreviewTicketResponse>(`/api/preview/ticket/order/${orderId}/file/${fileId}`),
  /** 预设打印服务附带文档的预览票据（登录即可看）。 */
  presetDoc: (presetId: number) =>
    get<PreviewTicketResponse>(`/api/preview/ticket/preset/${presetId}`),
  /** 预上传文件（还没下单）的预览票据：只能预览本人的预上传文件。 */
  pendingFile: (fileToken: string) =>
    get<PreviewTicketResponse>(`/api/preview/ticket/pending/${encodeURIComponent(fileToken)}`),
}

export const orderApi = {
  upload: (
    file: File,
    options: UploadOptions,
    onProgress?: (percent: number) => void,
  ) => {
    const form = new FormData()
    form.append('file', file)
    form.append('duplex', options.duplex)
    form.append('remark', options.remark)
    // 份数和价目项走同一个 FormData。空值**必须不 append**，不要 append('')：
    // 后端把空串当作「没填」处理，但「字段根本不存在」和「字段是空串」这两条路
    // 在 Flask 里就是两种输入形状，能少一种就少一种。
    if (options.copies != null) form.append('copies', String(options.copies))
    // （v20 起没有 color 字段：颜色由价目项决定，服务端从它取。）
    if (options.price_item_id != null) {
      form.append('price_item_id', String(options.price_item_id))
    }
    return upload<UploadResponse>('/api/upload', form, onProgress)
  },

  /** **预上传**：把文件先传上来、先不下单，换一个 file_token 去试算。
   *
   *  这是下单页实时预估的第一步（见后端 routes/estimate.py 开头那段）。
   *  与 upload() 的区别只有「建不建单」——文件本身的校验、
   *  频控、配额与直传那条路完全共用。 */
  prepare: (file: File, onProgress?: (percent: number) => void) => {
    const form = new FormData()
    form.append('file', file)
    return upload<UploadPrepareResponse>('/api/upload/prepare', form, onProgress)
  },

  /** 实时试算。**公式在服务端**（pricing.py），前端不镜像 ——
   *  镜像必然漂移，而漂了不报错，只是页面上的数字开始说谎。
   *
   *  三种来源：`file_token`（单份文件，老形状）、`file_tokens`（**一组**多份
   *  文件，页数按份求和 —— 老前端按参数分组之后对每组调一次）、
   *  `preset_id`（打印服务，价与纸取自那条服务）。
   *
   *  v24 起还有第四种：`files` —— 每份文件带自己的档位 / 份数 / 单双面，
   *  一次算完整单，响应里的 `files` 给逐份小计、顶层 `price` 是合计。
   *  「一次提交多份、只拿一个单号」走的就是这条路，**不要再按参数分组**：
   *  分组会把学生的 5 份文件拆成两个单号，那正是这一版要消掉的事。 */
  estimate: (payload: {
    file_token?: string
    file_tokens?: string[]
    files?: EstimateFilesRequest['files']
    preset_id?: number
    price_item_id?: number | null
    copies?: number
    duplex?: Duplex
  }) => post<EstimateResponse>('/api/estimate', payload),

  /** 用预上传好的文件建单 —— 「先上传、后下单」那条链的最后一步。
   *  批量之后请求体是 `{groups: [...]}`：**一个 group = 一张订单 = 一个单号**，
   *  组内每份文件可以带自己的参数（v24）。只提交一个 group 就是「多份一个单号」。 */
  createFromPrepared: (payload: PreparedOrderRequest) =>
    post<UploadResponse>('/api/order/prepared', payload),

  /** 丢弃还没下单的预上传文件（占着「每账号最多几份」的额度时用得上）。 */
  discardPrepared: (fileTokens: string[]) =>
    post<{ code: number; msg: string; removed: number }>('/api/upload/discard', {
      file_tokens: fileTokens,
    }),

  /** 用预设打印服务下单 —— 这一单**没有文件**。
   *  单独一个接口而不是给 upload 传「文件为空」：那样这个函数就有两种
   *  完全不同的输入形状，谁调用它、传了什么都看不出。
   *  服务端也会挡带文件的请求（400），所以这里不传文件是必然的，不是约定。 */
  createPresetOrder: (payload: PresetOrderRequest) =>
    post<UploadResponse>('/api/order/preset', payload),
  mine: () => get<MyOrdersResponse>('/api/my-orders'),
  /** 撤回自己下的、还没被接单的订单。服务端会把整条记录和落盘的文件一起删掉，
   *  「已被接单」（400）和「已取件 / 状态刚变」（400 / 409）都会被挡回来。
   *  界面上的按钮置灰只管手滑，真正把关的是那几个状态码。 */
  withdraw: (id: number) => post<{ code: number; msg: string }>(`/api/order/${id}/withdraw`),
}

/* 服务数据：全站公开口径的汇总 + 下单榜。登录即可看，响应里没有金额、
   别人的昵称也已由服务端打码 —— 这两件事都在后端做，前端拿不到原文。 */
/* 历史记录：全部订单操作留痕的查询与统计（管理端）。
 *
 * 列表与统计吃**同一套筛选条件**，后端也共用同一条 WHERE —— 两边各算一遍的话，
 * 「列表 3 条、统计说 5 条」这种对不上会天天出现，而且没人会去核对。 */
export const historyApi = {
  list: (params: {
    page?: number
    size?: number
    action?: string
    status?: string
    q?: string
    from?: string
    to?: string
  }) => get<OrderLogListResponse>('/api/admin/order-logs', params),
  stats: (params: { action?: string; status?: string; q?: string; from?: string; to?: string }) =>
    get<OrderLogStatsResponse>('/api/admin/order-logs/stats', params),
}

export const boardApi = {
  load: () => get<ServiceBoard>('/api/board'),
}

/* 大文件分片上传。分片尺寸由服务端的 CHUNK_SIZE 定，前端跟着它的返回值走，不自己算。 */
export const chunkApi = {
  /** 开会话。同一份没传完的文件会复用上次那个会话（resumed: true），断点续传就靠这条。
   *  匹配口径是「文件名 + 大小 + 内容指纹」—— 指纹是防「同名同大小的另一份文件」
   *  顶掉旧会话的续传资格。**不接受 preset_id**：选了预设就没有文件，
   *  也就不需要分片上传（服务端在 init 和 complete 两处都会拒，不只是没入口）。 */
  init: (filename: string, size: number, fingerprint?: string) =>
    post<ChunkSession>('/api/upload/chunked', { filename, size, fingerprint }),
  /** 未完成的会话列表，用来提醒「上次那份还没传完」。 */
  pending: () => get<ChunkPendingResponse>('/api/upload/chunked'),
  /** 传一片。body 是原始二进制，不是 multipart。 */
  putChunk: (
    uploadId: string,
    index: number,
    blob: Blob,
    onProgress?: (percent: number) => void,
  ) => putRaw<ChunkSession>(`/api/upload/chunked/${uploadId}/${index}`, blob, onProgress),
  /*  （曾经还有 info / complete 两个封装：complete 对应服务端「传完即下单」的
   *  老路 —— 那条路**服务端有意保留**（机器人与缓存里的旧页面还在用），
   *  但前端自改用 prepare 之后就没有任何调用方了，留着只会让人往它上面接新界面。
   *  真要删会话详情时从 init/pending 的返回值里拿就够。） */
  /** 合并落盘，但**先不下单** —— 收进预上传区换一个 file_token（大文件版的实时预估）。 */
  prepare: (uploadId: string) =>
    post<UploadPrepareResponse>(`/api/upload/chunked/${uploadId}/prepare`, {}),
  /** 放弃一份未完成的上传，腾出额度。界面上没放入口，留给工具和未来的运维需要。 */
  cancel: (uploadId: string) =>
    del<{ code: number; msg: string }>(`/api/upload/chunked/${uploadId}`),
}

/* 订单：管理端 */
export const staffOrderApi = {
  list: (params: {
    page: number
    size: number
    status?: string
    scope?: string
    /** 关键词。一个框搜完：单号 / 文件名 / 订单号 / 昵称 / 姓名 / 学号 / 宿舍 / 联系方式。
     *
     *  订单号和学号在服务端走**精确相等**（搜「12」要的是第 12 单，而不是
     *  #12、#120 一起上来），其余是模糊匹配 —— 匹配方式由服务端定，前端不要
     *  在本地再筛一道：本地筛会跟分页打架，这一页没有不等于全库没有。 */
    q?: string
    /** 按打印服务分组筛选。传 ORDER_PRESET_FILTER_NONE（'none'）表示「什么都没归」；
     *  不传 = 不按服务筛。里面是**字符串**，服务端自己转整数。 */
    preset?: string
    /** '1' = 隐藏已取件。不传就是老行为（都显示）。 */
    exclude_done?: string
  }) => get<OrderListResponse>('/api/orders', params),
  /** 订单详情：完整字段 + 操作留痕时间线。
   *  单开一条接口而不是往列表里塞：详情要顺手 stat 一下文件、再取一串留痕，
   *  塞进列表就变成每页 20 次磁盘调用 + 一次 N+1 查询（见后端 api_order_detail）。 */
  detail: (id: number) => get<OrderDetailResponse>(`/api/order/${id}/detail`),
  claim: (id: number) => post<{ code: number; msg: string }>(`/api/order/${id}/claim`),
  /** 改打印参数（档位 / 份数 / 单双面），逐份提交。
   *
   *  服务端会：校验档位与双面支持、重算预估价、写一条「修改参数」留痕。
   *  没传的字段保持原值 —— 这个接口**不是**整体替换，少传一个键不会把它清空。 */
  updateParams: (
    id: number,
    payload: {
      files?: {
        file_id: number
        copies?: number
        duplex?: 'single' | 'double'
        price_item_id?: number | null
      }[]
      copies?: number
      duplex?: 'single' | 'double'
      price_item_id?: number | null
    },
  ) =>
    put<{
      code: number
      msg: string
      copies: number
      duplex: string
      est_price: number | null
      changed: boolean
      files: { file_id: number; copies: number; duplex: string; price_item_name: string | null }[]
    }>(`/api/order/${id}/params`, payload),
  release: (id: number) => post<{ code: number; msg: string }>(`/api/order/${id}/release`),
  setStatus: (id: number, status: OrderStatus) =>
    put<{ code: number; msg: string }>(`/api/order/${id}/status`, { status }),
  /** 计费 / 改价。金额传**字符串**：后端按十进制正则校验（config.PRICE_RE），
   *  在这里先转成 number 再传，就轮到浮点误差来接管那个值了。
   *  首次计费会顺带把单从「待计费」推到「待打印」（后端一个原子 UPDATE 完成）。 */
  price: (id: number, price: string) =>
    post<{ code: number; msg: string; price: number }>(`/api/order/${id}/price`, { price }),
  /** 下发打印机。printerId 是**每单手选**的目标（发往哪台）；params 是逐份的
   *  参数覆盖（黑白/彩色、单/双面，整行显式发送——后端把这份记进 print_jobs，
   *  偏离订单参数的部分写进时间线）。文件排进该台的后台串行队列，真正送达由
   *  轮询看到的「打印中」状态表达；这里的 202 只说明「已交给这台的打印队列」。
   *  已成功下发过的单，后端要求 force=1 才收（防多印，换台也一样）——
   *  前端在 409 + confirm 的回应上把话问清楚再带 force 重发。 */
  print: (id: number, printerId: number, force = false,
          params?: { file_id: number; color_type: 'black' | 'color'; duplex: 'single' | 'double' }[]) =>
    post<{ code: number; msg: string }>(`/api/order/${id}/print`, {
      printer_id: printerId,
      ...(force ? { force: 1 } : {}),
      ...(params ? { params } : {}),
    }),
  /** 启用中的打印机逐台实时状态（下发确认框的选择器与设备徽标共用这一份）。 */
  printerStatus: () => get<PrinterStatusListResponse>('/api/admin/printers/status'),
  /** 下载订单文件。sizeBytes 用于计算超时：大文件在慢链路上 30 秒会被掐断。
   *  fileId 是**这一单里的哪一份**（一单多文件时必传；不传就是第一份 ——
   *  那是老链接的兼容口径，新的界面一律带着 fileId 下）。 */
  download: (id: number, filename: string, sizeBytes?: number, fileId?: number) =>
    download(
      `/api/order/${id}/download${fileId == null ? '' : `?file_id=${fileId}`}`,
      filename,
      sizeBytes,
    ),

  /* ---- 凭单号核对取件（柜台那一步）----
   *
   *  为什么单开两条接口，而不是复用「改成已取件」那颗按钮：
   *  ① 柜台核对只认「可取件」。改状态那个接口是给订单台推进流程用的，
   *     允许从「打印中」直接跳到「已取件」；而柜台拿到一个码、发现这单
   *     还在待打印，要的是被拦下来，不是把状态一把推到底 —— 纸都还没出来。
   *  ② 权限不一样：改状态是「只有接单人（或默认管理员）能动」，而柜台交件的人
   *     常常**不是**接单人（接单那个在里屋打印）。卡在这里的话，
   *     最该用这个功能的那个人反而用不了。服务端的留痕会写明「这是代谁交接的」。 */

  /** 按单号取一单，用于柜台核对。一位数、两位数都收，客户端不用补零
   *  （服务端会顺带试 4 位那一份）。找不到回 404。 */
  lookupPickup: (code: string) => get<PickupLookupResponse>('/api/order/pickup', { code }),
  /** 确认取件：把这一单置为「已取件」。只对「可取件」的单生效，
   *  其余情况服务端回 409 并说明卡在哪一步（已取走 / 还没计费 / 还没到那一步）。 */
  confirmPickup: (code: string) =>
    post<{ code: number; msg: string; order_id: number }>('/api/order/pickup', { code }),
  /** 把订单归入某条打印服务分组（传 null = 取消归类）。
   *
   *  这是「同一份文件的单子凑到一起」的另一半：下单时选了预设的单天然就在自己
   *  那一组里，而这个接口是给「没选预设、自己传了同一份表格」的订单补归类用的。 */
  setPresetGroup: (id: number, presetId: number | null) =>
    put<{
      code: number
      msg: string
      preset_group_id: number | null
      preset_group_content: string | null
    }>(`/api/order/${id}/preset-group`, { preset_id: presetId }),
}

/* 账号管理：管理端
 * 列表对**所有管理员**开放（普通管理员看不到默认管理员那一行，服务端过滤的）；
 * 下面那些写操作全部只对默认管理员开放，接口上都有 @roles_required(ROLE_SUPER)。
 * 也就是说：这里是不是渲染出了那个按钮，纯属界面礼貌，拦人在后端。 */
export const adminApi = {
  /** 列表。detail 要明文密码（服务端会强制审计留痕），includeClosed 带上已注销账号。
   *  两个参数的字段名跟后端保持一致：detail / include_closed。 */
  users: (detail = false, includeClosed = false) => {
    const params: Record<string, number> = {}
    if (detail) params.detail = 1
    if (includeClosed) params.include_closed = 1
    return get<AdminUsersResponse>(
      '/api/admin/users',
      Object.keys(params).length ? params : undefined,
    )
  },
  setRole: (id: number, role: Role) =>
    put<{ code: number; msg: string }>(`/api/admin/user/${id}/role`, { role }),
  setStatus: (id: number, status: 'active' | 'disabled') =>
    put<{ code: number; msg: string }>(`/api/admin/user/${id}/status`, { status }),
  /** 注销是 POST，不是 DELETE。数据一条都不会少 —— 账号只是登不进来了，
   *  订单和工单全部原样留着，所以「删除」这个动作在这个系统里根本不存在。 */
  closeUser: (id: number) =>
    post<{ code: number; msg: string }>(`/api/admin/user/${id}/close`),
  /** 恢复已注销的账号。昵称/学号被别人占了会被整体拒绝（409 + conflicts），
   *  这时失败信息里带着占用者是谁，界面上要能显示出来。 */
  restoreUser: (id: number) =>
    post<RestoreResponse>(`/api/admin/user/${id}/restore`),
  /** 改资料：昵称 / 姓名 / 学号 / 宿舍 / 联系方式，一次全量提交。
   *  学号是登录名，改完本人就得用新的学号登录。 */
  setProfile: (id: number, payload: AdminProfilePayload) =>
    put<{ code: number; msg: string }>(`/api/admin/user/${id}/profile`, payload),
  /** 重置密码。密码是**明文传一次**，由服务端做哈希与可逆加密 —— 
   *  客户端不做任何加工，也就不会在本地留下浮点式的那种「处理痕迹」。 */
  resetPassword: (id: number, password: string) =>
    put<{ code: number; msg: string }>(`/api/admin/user/${id}/password`, { password }),
  /** 代发工单：工单归属指定学生，正文以该学生名义入库（学生端能正常看到并追问）。 */
  ticketFor: (id: number, subject: string, body: string) =>
    post<{ code: number; msg: string; id: number }>(`/api/admin/user/${id}/ticket`, {
      subject,
      body,
    }),
  stats: () => get<DashboardStats>('/api/admin/stats'),
}

/** 改资料提交的字段。和注册表单是同一批字段、同一套校验规则
 *  （utils.validate_identity_fields 与这里的 validators.ts 互为镜像）。
 *
 *  QQ 单独一栏且必填，contact 那组（微信 / 邮箱）整组选填 ——
 *  与后端 utils.validate_qq / validate_other_contact 的分工一一对应。 */
export interface AdminProfilePayload {
  nickname: string
  real_name: string
  student_id: string
  dorm: string
  qq: string
  contact_type: OtherContactType | null
  contact: string | null
}

/* 打印选项：预设打印服务 + 纸张类型
 *
 * 两块东西共用一组接口（后端也在同一个 Blueprint 里），因为它们是同一个下拉框
 * 的两半：选了预设就不用传文件，而纸张两边都要选。
 *
 * 权限口径与账号管理不同：**下面这些写接口全部是 ROLE_ADMIN 起步，不是只给默认管理员**。
 * 「楼里现在有哪种纸」正是打印员自己最清楚的事，收进超管只会让这张表没人维护。
 * 界面上因此对所有管理员都开入口，见 views/staff/PrintOptionsView.vue 顶部那段说明。 */
export const printOptionsApi = {
  /** 学生下单页用：一次拿回**启用中的**预设 + 价目表（+ 遗留的纸张清单）。
   *  拆两个请求的话，下单页要处理「一个到了一个没到」的中间态，
   *  而那个中间态下无论画什么都是错的。 */
  load: () => get<PrintOptionsResponse>('/api/print-options'),
  /** 价目表本身（含说明文字）。下单页的「看价目表」弹窗用 ——
   *  与 load() 同一份数据，但那个接口不带说明。 */
  priceTable: () => get<PriceTableResponse>('/api/price-table'),
}

export const staffPrintOptionsApi = {
  presets: () => get<PrintPresetListResponse>('/api/admin/print-presets'),
  createPreset: (payload: PresetInput) =>
    post<{ code: number; msg: string; id: number }>('/api/admin/print-presets', payload),
  updatePreset: (id: number, payload: PresetInput) =>
    put<{ code: number; msg: string }>(`/api/admin/print-presets/${id}`, payload),
  setPresetActive: (id: number, active: boolean) =>
    put<{ code: number; msg: string }>(`/api/admin/print-presets/${id}/active`, { active }),
  removePreset: (id: number) => del<{ code: number; msg: string }>(`/api/admin/print-presets/${id}`),

  /** 传（或换一份）预设的附带文档。只收 pdf / jpg / png ——
   *  判据是「浏览器能不能原样渲染出来」，见后端 PRESET_DOC_EXTENSIONS。 */
  uploadPresetDoc: (id: number, file: File) => {
    const form = new FormData()
    form.append('file', file)
    return upload<{ code: number; msg: string; doc_name: string }>(
      `/api/admin/print-presets/${id}/doc`, form)
  },
  removePresetDoc: (id: number) =>
    del<{ code: number; msg: string }>(`/api/admin/print-presets/${id}/doc`),

  papers: () => get<PaperTypeListResponse>('/api/admin/paper-types'),
  /** price_delta 是「这种纸每页加价」（元/页），可以不传 —— 不传就保持原值。
   *  **不要因为界面上没填就传 0**：PUT 是全量覆盖，把管理员设过的加价悄悄清成 0，
   *  而列表里那一行看着还是原来的数字（后端 _parse_paper 兜了这一条）。 */
  createPaper: (payload: { name: string; remark: string; price_delta?: string }) =>
    post<{ code: number; msg: string; id: number }>('/api/admin/paper-types', payload),
  updatePaper: (id: number, payload: { name: string; remark: string; price_delta?: string }) =>
    put<{ code: number; msg: string }>(`/api/admin/paper-types/${id}`, payload),
  setPaperActive: (id: number, active: boolean) =>
    put<{ code: number; msg: string }>(`/api/admin/paper-types/${id}/active`, { active }),
  removePaper: (id: number) => del<{ code: number; msg: string }>(`/api/admin/paper-types/${id}`),
}

/** 打印机管理（数据库实体，有两台就配两台）。
 *  增删改启停的形状与上面的预设/纸张五件套完全同款；probe 是表单的
 *  「探测」按钮——给主机地址，回协议/端口/队列路径/型号供回填。 */
export const printersApi = {
  list: () => get<PrinterListResponse>('/api/admin/printers'),
  create: (payload: PrinterInput) =>
    post<{ code: number; msg: string; id: number }>('/api/admin/printers', payload),
  update: (id: number, payload: PrinterInput) =>
    put<{ code: number; msg: string }>(`/api/admin/printers/${id}`, payload),
  setActive: (id: number, active: boolean) =>
    put<{ code: number; msg: string }>(`/api/admin/printers/${id}/active`, { active }),
  remove: (id: number) => del<{ code: number; msg: string }>(`/api/admin/printers/${id}`),
  probe: (host: string) =>
    post<PrinterProbeResponse>('/api/admin/printers/probe', { host }),
}

/* 价目表（管理端）。
 *
 * ⚠️ 它只管**预估价**：最终金额永远由管理员在订单台自己确认（staffOrderApi.price）。
 * 所以写接口是 ROLE_ADMIN 起步（打印员自己就该能改价目表），
 * 而改完之后，**老订单的预估价不会跟着变** —— 那是下单那一刻算出来的快照。 */
export const priceTableApi = {
  /** 条目 + 全局系数 + 说明 + 各字段的长度上限（一屏要的东西一次给全） */
  load: () => get<PriceItemListResponse>('/api/admin/price-items'),
  createItem: (payload: PriceItemInput) =>
    post<{ code: number; msg: string; id: number }>('/api/admin/price-items', payload),
  updateItem: (id: number, payload: PriceItemInput) =>
    put<{ code: number; msg: string }>(`/api/admin/price-items/${id}`, payload),
  setItemActive: (id: number, active: boolean) =>
    put<{ code: number; msg: string }>(`/api/admin/price-items/${id}/active`, { active }),
  removeItem: (id: number) => del<{ code: number; msg: string }>(`/api/admin/price-items/${id}`),
  /** 全局系数（基础费 / 最低消费 / 自动估价开关）与价目表说明 */
  saveRules: (payload: PriceRulesInput) =>
    put<{ code: number; msg: string; rules: PriceRules; lines: string[] }>(
      '/api/admin/price-rules', payload),
  /** 试算。**必须走服务端**：公式只有一份（pricing.py），
   *  前端再镜像一遍必然漂移，而漂了不报错，只是页面上的数字开始说谎。 */
  preview: (payload: {
    pages: number
    copies: number
    duplex: Duplex
    price_item_id: number
  }) => post<PricePreviewResponse>('/api/admin/price-rules/preview', payload),
}

/* 公告 */
export interface AnnouncementPayload {
  content: string
  font_family: AnnounceFont
  font_size: number
  font_color: string
}

export const announcementApi = {
  current: () => get<AnnouncementResponse>('/api/announcement'),
  list: () => get<AnnouncementListResponse>('/api/admin/announcements'),
  create: (payload: AnnouncementPayload) =>
    post<{ code: number; msg: string; id: number }>('/api/admin/announcements', payload),
  update: (id: number, payload: AnnouncementPayload) =>
    put<{ code: number; msg: string }>(`/api/admin/announcements/${id}`, payload),
  setActive: (id: number, active: boolean) =>
    put<{ code: number; msg: string }>(`/api/admin/announcements/${id}/active`, { active }),
  remove: (id: number) => del<{ code: number; msg: string }>(`/api/admin/announcements/${id}`),
}

/* 工单 */
export const ticketApi = {
  list: (status?: string) => get<TicketListResponse>('/api/tickets', status ? { status } : undefined),
  detail: (id: number) => get<TicketDetailResponse>(`/api/tickets/${id}`),
  /** 只要比 sinceId 新的消息。没有新消息时返回空数组，且不会动已读时间。 */
  messagesSince: (id: number, sinceId: number) =>
    get<TicketMessagesResponse>(`/api/tickets/${id}/messages`, { since_id: sinceId }),
  create: (subject: string, body: string) =>
    post<{ code: number; msg: string; id: number }>('/api/tickets', { subject, body }),
  reply: (id: number, body: string) =>
    post<{ code: number; msg: string }>(`/api/tickets/${id}/messages`, { body }),
  setStatus: (id: number, status: TicketStatus) =>
    put<{ code: number; msg: string }>(`/api/tickets/${id}/status`, { status }),
}

/* 身份审核
 * 与「审计日志」无关：这里指的是「这个人是谁、该不该放他进来」。
 * submit / status 两个**未登录也能调**，所以后端频控卡得比别处紧（提交 3 次/小时）。 */
export const auditApi = {
  /** 提交申请。后端只会存「学号 + 姓名 + 联系方式 + 说明」，不收密码。 */
  submit: (payload: {
    student_id: string
    real_name: string
    contact_type: string
    contact: string
    note: string
  }) => post<{ code: number; msg: string; id: number }>('/api/audit-request', payload),
  /** 查进度。**学号和联系方式两个都得对**才给看 ——
   *  只凭学号可查的话，拿一串连号学号挨个试就能问出「谁申请过、通没通过」。 */
  status: (student_id: string, contact: string) =>
    get<AuditStatusResponse>('/api/audit-request/status', { student_id, contact }),
  /** 管理端列表。status 省略时后端默认只看待审核的 —— 那是个待办队列，不是档案库。 */
  staffList: (status?: AuditStatus) =>
    get<AuditListResponse>('/api/admin/audit-requests', status ? { status } : undefined),
  /** 批准或驳回。驳回必须带理由：申请人只看到「未通过」而不知道为什么，
   *  只会再找人来问一遍，一次处理变成两次。允许改判（调错、事后联系本人改主意）。 */
  review: (id: number, action: 'approve' | 'reject', note = '') =>
    post<{ code: number; msg: string }>(`/api/admin/audit-requests/${id}/review`, { action, note }),
}


/* QQ 机器人引导（悬浮窗）—— 出现规则由服务端算，见 routes/bot_hint.py 开头那段。 */
export const botHintApi = {
  /** 该不该显示、点过几次、有没有二维码 */
  get: () => get<BotHint & { code: number }>('/api/bot-hint'),
  /** 点一次「关闭」：计数 +1（次数只能由服务端加）。
   *  回的是 BotHintState，不是 BotHint —— 这条接口不给 max_clicks / has_qr。 */
  dismiss: () => post<BotHintState & { code: number }>('/api/bot-hint/dismiss'),
  /** 设置页的「重新显示引导」：计数归零。同样只回计数与收起状态。 */
  reset: () => post<BotHintState & { code: number }>('/api/bot-hint/reset'),
  /** 上传机器人二维码（超管）。换码之后 /api/bot-qr 立刻生效。 */
  uploadQr: (file: File) => {
    const form = new FormData()
    form.append('file', file)
    return upload<{ code: number; msg: string }>('/api/admin/bot-qr', form)
  },
  removeQr: () => del<{ code: number; msg: string }>('/api/admin/bot-qr'),
}

/* 站点取件信息（地点/时间）—— 存 site_assets，学生可取件卡片与取件邮件读同一处。
 * GET 给的是**库里实际存的值**（不套 env 兜底），表单回填才不会把兜底值存成数据。 */
export const sitePickupApi = {
  get: () => get<SitePickup & { code: number }>('/api/site-pickup'),
  save: (body: SitePickup) => put<SitePickup & { code: number; msg: string }>('/api/site-pickup', body),
}

/** 二维码原图地址。**同一个地址换码后立刻生效**（服务端 no-store），
 *  所以不需要带时间戳参数去破缓存。 */
export const BOT_QR_URL = '/api/bot-qr'


/* 预设打印服务的附带文档：**在线看**，不给下载。
 *
 * 后端那条 GET 只要求登录（学生也要看），返回 `Content-Disposition: inline`
 * 的原图；前端交给 PresetDocViewer 渲染。**它不是 DRM**，别把它当成权限边界 ——
 * 能看到的字节本来就在用户浏览器里，真正的边界是「只给登录用户」这一条。
 * 界面上没有下载入口，这就是「不提供下载选项」的全部含义。 */
export const presetDocApi = {
  /** 图片类型的原图地址（直接当 <img> 的 src 用，浏览器自己加载与缓存）。 */
  url: (presetId: number) => `/api/preset-doc/${presetId}`,
  /** 取回 PDF 的字节（交给 pdf.js 渲染到 canvas）。 */
  binary: (presetId: number) => getBinary(`/api/preset-doc/${presetId}`),
}

/* ---- 抽奖（v28 加，v30 起一期多奖品、可多期并存）：学生参与 + 管理端管理。----
 * 资格/结余/开奖口径见 routes/lottery.py 模块头；前端只照单显示，不复制口径。 */
export const lotteryApi = {
  /** 导航徽标探针：有没有在架活动、共有几期。布局每次路由切换都调，保持最轻。 */
  hint: () => get<LotteryHint & { code: number }>('/api/lottery/hint'),
  /** 全部在架活动 + 我的参与状态 + 参与人昵称。无在架活动回 exists:false。 */
  get: () => get<LotteryResponse>('/api/lottery'),
  /** 确认参与某一期（多期并存时**必须带 id**，否则后端会退回到列表第一期）。
   *  资格在服务端校验，403 = 近 30 天没有取件成功的订单。 */
  join: (lotteryId: number) =>
    post<{ code: number; msg: string; lottery_id: number }>(
      '/api/lottery/join',
      { lottery_id: lotteryId },
    ),
  /** 撤回参与（仅 open 且未到开奖时刻；409 = 已开奖/已截止） */
  withdraw: (lotteryId: number) =>
    del<{ code: number; msg: string; removed: number }>(
      '/api/lottery/join',
      { lottery_id: lotteryId },
    ),
  /** 某档奖品的配图（登录即可看）。
   *  ⚠️ 必须带 version（= 后端给的 image_version，也就是库里的文件名）：
   *  这条路的 URL 是固定路径，后端又给了 `max-age=86400`，不带版本号时
   *  管理员换完图学生端最长一天仍看旧图 —— 而且不报错，只是图不对。 */
  prizeImageUrl: (lotteryId: number, prizeId: number, version = '') => {
    const query = new URLSearchParams({ prize: String(prizeId) })
    if (version) query.set('v', version)
    return `/api/lottery/${lotteryId}/prize-image?${query.toString()}`
  },
  adminList: () => get<{ code: number; items: LotteryAdminItem[] }>('/api/admin/lotteries'),
  adminDetail: (id: number) =>
    get<LotteryAdminDetail & { code: number }>(`/api/admin/lotteries/${id}`),
  /** 表单的「上期同奖品结余」提示（奖品名是结余的钥匙，逐档查） */
  adminCarry: (prizeName: string) =>
    get<{ code: number; carry_in: number }>(
      `/api/admin/lotteries/carry?prize_name=${encodeURIComponent(prizeName)}`,
    ),
  adminCreate: (input: LotteryInput) =>
    post<{ code: number; msg: string; id: number; carry_in: number[] }>(
      '/api/admin/lotteries', input),
  /** 仅 open 可改；drawn 之后名单冻结，只有「立即归档」能继续 */
  adminUpdate: (id: number, input: LotteryInput) =>
    put<{ code: number; msg: string }>(`/api/admin/lotteries/${id}`, input),
  /** 立即开奖（可在设定时刻之前；开完不可改） */
  adminDraw: (id: number) =>
    post<{ code: number; msg: string }>(`/api/admin/lotteries/${id}/draw`),
  /** 立即归档（学生端从此隐藏，管理端历史保留） */
  adminArchive: (id: number) =>
    post<{ code: number; msg: string }>(`/api/admin/lotteries/${id}/archive`),
  adminDelete: (id: number) =>
    del<{ code: number; msg: string }>(`/api/admin/lotteries/${id}`),
  /** 换某一档的配图。prizeId 省略时后端落在第一档（老行为）。 */
  adminUploadImage: (id: number, file: File, prizeId?: number) => {
    const form = new FormData()
    form.append('file', file)
    if (prizeId) form.append('prize', String(prizeId))
    return upload<{ code: number; msg: string; image_version: string; prize_id: number }>(
      `/api/admin/lotteries/${id}/prize-image`,
      form,
    )
  },
}
