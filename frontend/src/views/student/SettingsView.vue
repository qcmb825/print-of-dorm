<script setup lang="ts">
/** 设置：账号资料、密码、存储用量、我的下单概况 —— 全部只关于自己。
 *
 *  数据来自 `GET /api/me/overview` 一个接口（见 routes/account.py: api_me_overview）：
 *  账号资料 + 我的订单概况 + 在盘用量。刻意不复用别的接口 ——
 *  /api/my-stats 是柱状图 + 分布的形状，挂进设置页等于多出一屏图表；
 *  /api/board 是公开口径，里面**没有金额**，而这里要显示「我自己花了多少」。
 *
 *  两处必须写清楚的地方：
 *  1. **学号和姓名不可改**。服务端从会话里取它们（PUT /api/me/profile 根本不读请求里
 *     这两个字段），所以这里做成只读文本而不是禁用输入框 ——
 *     灰掉的输入框会让人以为「充个值就能改」。
 *  2. **QQ 号必填**。取件提醒只能发到 <QQ 号>@qq.com，缺了它这个账号收不到任何通知。
 *     老库里当年填的是微信/邮箱，qq 列是空的（v14 才加的这一列），
 *     所以他们**改任何一个字段都会被这一栏挡住** —— 这是有意的，
 *     页面上必须显式说明，否则就成了「改个宿舍为什么老是保存失败」。
 *
 *  这一页调**两个**接口：/api/me/overview（资料 + 单数 + 用量）与 /api/me/prefs
 *  （通知 / 免打扰 / 默认打印参数 / 订单列表显示）。偏好刻意不并进 overview ——
 *  它是另一份真相（服务端 prefs.py，机器人「设置」命令读的也是它），
 *  并进去的结果是两个接口以后每次加字段都要一起改。
 *  除此之外仍然不拉别的东西：底部的工单入口只是个跳转，不顺手拉一遍工单数
 *  （未读回复在工单页自己带徽标），纸张列表也只在点开「默认纸张」那一栏时才拉。
 */
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import {
  BellRing,
  HardDrive,
  LogOut,
  Mail,
  MessageSquare,
  RefreshCw,
  Save,
  TriangleAlert,
  UserCog,
} from '@lucide/vue'
import {
  NAlert,
  NButton,
  NCollapseTransition,
  NInput,
  NInputNumber,
  NSelect,
  NSkeleton,
  NSwitch,
  NTimePicker,
} from 'naive-ui'
import { useRouter } from 'vue-router'
import BotSettingsPanel from '@/components/BotSettingsPanel.vue'
import PageHeader from '@/components/PageHeader.vue'
import PasswordChangePanel from '@/components/PasswordChangePanel.vue'
import StatCell from '@/components/StatCell.vue'
import { ApiError } from '@/api/client'
import { authApi, printOptionsApi } from '@/api/endpoints'
import { OTHER_CONTACT_LABELS } from '@/api/types'
import type { MeOverviewResponse, OtherContactType, UserPrefs } from '@/api/types'
import { confirmAction, notify } from '@/composables/feedback'
import {
  prefersReducedMotion,
  useBreakerTrip,
  useRollText,
  useValueTick,
  whenRevealed,
} from '@/composables/motion'
import { ackLine, afterAssembly, revealBlocks } from '@/composables/page-motion'
import { useAuthStore } from '@/stores/auth'
import { formatBytes, priceLabel, shortTime } from '@/utils/format'
import {
  COPIES_MAX,
  COPIES_MIN,
  NICKNAME_RE,
  OTHER_CONTACT_PLACEHOLDER,
  OTHER_CONTACT_TYPES,
  otherContactIssue,
  qqIssue,
} from '@/utils/validators'

const auth = useAuthStore()
// 退出登录之后要回登录页。留在 SPA 里跳转就够了 —— 会话已经在服务端清掉了，
// 不需要 location.assign 那种整页重载。
const router = useRouter()

const overview = ref<MeOverviewResponse | null>(null)
const loading = ref(true)
const savingProfile = ref(false)
const loggingOut = ref(false)
/** 保存失败的跳闸反馈：资料保存与偏好保存各挂一次（见 base.css 的 .trip）。
 *  读取出错不跳 —— 那一屏本来就空着，没有"这块面板刚刚出了事"可言。 */
const { tripped: profileTripped, trip: tripProfile } = useBreakerTrip()
const { tripped: prefsTripped, trip: tripPrefs } = useBreakerTrip()
const profilePanel = ref<HTMLElement | null>(null)
const prefsPanel = ref<HTMLElement | null>(null)

const account = computed(() => overview.value?.account)
const orders = computed(() => overview.value?.orders)
const usage = computed(() => overview.value?.usage)

/** 表单里的类型只能是微信 / 邮箱 —— QQ 已经独立成一栏了。
 *  选项**不**从 CONTACT_LABELS 反推：那份里含 QQ，
 *  两个地方都能填 QQ 的话，两边值不一样时谁也说不清信该发给哪一个。 */
const contactOptions = OTHER_CONTACT_TYPES.map((value) => ({
  label: OTHER_CONTACT_LABELS[value],
  value,
}))

const profileForm = reactive({
  nickname: '',
  dorm: '',
  qq: '',
  contact_type: null as OtherContactType | null,
  contact: '',
})

/** 后端那条记录 → 表单看到的形状。
 *
 *  老库里的旧值是 `contact_type='qq'` + `contact='123456'`（v14 之前 QQ 就是这么存的），
 *  迁移时已经把它抄进了 qq 列。读到这一组表单里就会出现「其他联系方式：QQ 号 123456」，
 *  而那一栏现在只认微信 / 邮箱 —— 用户会以为自己填的是微信。
 *  所以碰到旧值一律归到 QQ 那一栏、把这一组留空；保存时也就顺带把它清掉了。 */
function toForm(record: MeOverviewResponse['account']) {
  const legacyQq = record.contact_type === 'qq' ? (record.contact ?? '') : ''
  const otherType =
    record.contact_type === 'qq' ? null : (record.contact_type ?? null)
  return {
    nickname: record.nickname ?? '',
    dorm: record.dorm ?? '',
    qq: record.qq || legacyQq,
    contact_type: otherType as OtherContactType | null,
    contact: record.contact_type === 'qq' ? '' : (record.contact ?? ''),
  }
}

/** 服务端当前那份（已归一化）。脏值判定和回填都以它为准 ——
 *  两处各写一遍归一化，改一处漏一处就会出现「什么都没改，保存按钮却是亮的」。 */
const savedForm = computed(() => (account.value ? toForm(account.value) : null))

function fillForm(): void {
  const saved = savedForm.value
  if (!saved) return
  profileForm.nickname = saved.nickname
  profileForm.dorm = saved.dorm
  profileForm.qq = saved.qq
  profileForm.contact_type = saved.contact_type
  profileForm.contact = saved.contact
}

const profileIssue = computed<string | null>(() => {
  if (!NICKNAME_RE.test(profileForm.nickname.trim())) {
    return '昵称 2-20 位 · 中文 / 字母 / 数字 / 下划线'
  }
  const dorm = profileForm.dorm.trim()
  if (dorm.length < 2 || dorm.length > 50) return '宿舍位置 2-50 字符 · 写到门牌号'
  const qqBad = qqIssue(profileForm.qq)
  if (qqBad) return qqBad
  return otherContactIssue(profileForm.contact_type, profileForm.contact)
})

/** 有没有真的改动。没改就不发请求：空跑一次写接口会在审计日志里留一条
 *  「变更=(无变化)」，翻日志的人得先读懂这句才知道没出事。 */
const profileDirty = computed(() => {
  const saved = savedForm.value
  if (!saved) return false
  return (
    profileForm.nickname.trim() !== saved.nickname ||
    profileForm.dorm.trim() !== saved.dorm ||
    profileForm.qq.trim() !== saved.qq ||
    profileForm.contact_type !== saved.contact_type ||
    profileForm.contact.trim() !== saved.contact
  )
})

/** 配额占用百分比。quota_bytes 为 0 时回 0 而不是除出 NaN ——
 *  NaN 会让那根进度条的 width 变成 `NaN%`，浏览器静默忽略，
 *  于是条子永远空着，看起来像「一点没用」，而真相是没读到配额。 */
const quotaPercent = computed(() => {
  const snapshot = usage.value
  if (!snapshot || !snapshot.quota_bytes) return 0
  return Math.min(100, Math.round((snapshot.used_bytes / snapshot.quota_bytes) * 100))
})

/** 快满了要变色：这根条子是「还能不能传文件」的唯一提示，
 *  一直用主色的话，剩 100MB 和剩 5GB 长得一模一样。 */
const quotaColor = computed(() => {
  const percent = quotaPercent.value
  if (percent >= 95) return 'var(--err)'
  if (percent >= 80) return 'var(--warn)'
  return 'var(--accent-text)'
})

/** 老账号没补 QQ：这条提示比别的都靠前，因为它直接决定收不收得到取件邮件。 */
const needsQq = computed(() => !!account.value && !account.value.qq)

/* ---------- 存储用量的读数（走纸）----------
 * 用量与件数都走读数滚动（useRollText，与上面四格同一套）：首次从零摆到读数，
 * 换场里挂上来时等面板让开再摆。formatBytes 的结果（「12.3 MB」）是一个裸的量 ——
 * 数值前后只有单位记号，所以滚得起来。写在句子里的数只把那一个数单独滚：
 * 「未完成的上传」里的已用片数滚，上限（n / m 里的 m）是配额、不滚。 */
const usedText = useRollText(() => (usage.value ? formatBytes(usage.value.used_bytes) : '—'), {
  wait: whenRevealed,
})
const quotaText = useRollText(() => (usage.value ? formatBytes(usage.value.quota_bytes) : '—'), {
  wait: whenRevealed,
})
const ordersCountText = useRollText(() => usage.value?.orders_count ?? 0, { wait: whenRevealed })
const ordersBytesText = useRollText(
  () => (usage.value ? formatBytes(usage.value.orders_bytes) : '—'),
  { wait: whenRevealed },
)
const chunksCountText = useRollText(() => usage.value?.chunks_count ?? 0, { wait: whenRevealed })
const chunksBytesText = useRollText(
  () => (usage.value ? formatBytes(usage.value.chunks_bytes) : '—'),
  { wait: whenRevealed },
)
/** 手点刷新之后用量变了：总用量那一格亮一下（口径与「我的订单」的四格相同）。 */
const tickUsed = useValueTick(() => usage.value?.used_bytes)

/** 配额条露面时从零充到读数。条的宽度由 quotaShown 给：数据到了它先停在 0，
 *  等这一块露面之后再把真值交给它 —— 中间那一程走的是 transition（曲线取走纸那一支）。
 *  「露面」有两种：换场里挂上来的，等面板让开、再等装着它的这块面板落定（afterAssembly）；
 *  就地刷新的，立刻跟着变。减少动效下直接给终值：条子的长短是信息，充填的过程才是动效。 */
const quotaShown = ref(0)
const quotaFill = ref<HTMLElement | null>(null)
/** 页面根节点：四格读数按标记从它上面找。 */
const pageEl = ref<HTMLElement | null>(null)
let quotaRevealed = false

/** 四格读数的入位：排在装配序列里时由装配负责（数据在面板让开之前就到），
 *  晚于装配到的时候才在这里依次入位 —— 所以等露面、等 DOM 画出来之后再找它们。 */
watch(
  () => overview.value !== null,
  (has) => {
    if (!has || !pageEl.value) return
    void whenRevealed().then(() => {
      void nextTick(() => revealBlocks(pageEl.value, '[data-cell]'))
    })
  },
)

watch(usage, (snapshot) => {
  if (!snapshot) return
  if (quotaRevealed || prefersReducedMotion.value) {
    quotaRevealed = true
    quotaShown.value = quotaPercent.value
    return
  }
  quotaRevealed = true
  void whenRevealed()
    .then(async (waited): Promise<number> => {
      if (!waited) return 0
      // 这个观察者在 DOM 更新之前跑：此时面板还没画出来，等下一拍才问得到它在序列里排第几。
      await nextTick()
      return afterAssembly(quotaFill.value)
    })
    .then((delay) => {
      window.setTimeout(() => {
        quotaShown.value = quotaPercent.value
      }, delay)
    })
})

async function load(resetForm = true): Promise<void> {
  loading.value = true
  overviewError.value = false
  try {
    const data = await authApi.overview()
    overview.value = data
    //    「不回填」要在**响应到达这一刻**再判一次：调用方传进来的 resetForm 是
    //    发请求之前算的，用户在这几百毫秒里改过的字段照样会被冲掉（前端审计）。
    if (resetForm && !profileDirty.value) fillForm()
  } catch (error) {
    overviewError.value = true
    notify.error(error instanceof ApiError ? error.message : '设置读取失败')
  } finally {
    loading.value = false
  }
}

/** 手点刷新只为了看用量和单数。表单里有没保存的改动时**不回填** ——
 *  把用户正改着的东西悄悄冲掉，比不刷新难受得多。 */
function refresh(): void {
  void load(!profileDirty.value)
  if (!prefsDirty.value) void loadPrefs()
}

async function saveProfile(): Promise<void> {
  if (profileIssue.value || savingProfile.value) return
  savingProfile.value = true
  try {
    const otherType = profileForm.contact_type
    const otherValue = profileForm.contact.trim()
    const response = await authApi.updateProfile({
      nickname: profileForm.nickname.trim(),
      dorm: profileForm.dorm.trim(),
      qq: profileForm.qq.trim(),
      contact_type: otherType,
      // 类型空着就必须回 null，不能回空串：空串在库里和「填了个空白」分不开，
      // 而且会让「这一组留空」变成第三种状态。
      contact: otherType ? otherValue : null,
    })
    auth.applyProfile(response.user)
    // 本地那份 overview 也要跟着更新：脏值判定拿它当基准，
    // 不更新的话保存按钮一直亮着，用户会以为没保存上、再点一次。
    if (overview.value) {
      overview.value.account.nickname = response.user.nickname
      overview.value.account.dorm = response.user.dorm
      overview.value.account.qq = response.user.qq
      overview.value.account.contact_type = response.user.contact_type
      overview.value.account.contact = response.user.contact
    }
    notify.success('资料已更新')
    // 办成了：面板上缘自左向右亮一条合闸线（与保存失败的跳闸是同一块面板顶边的两半）。
    ackLine(profilePanel.value)
  } catch (error) {
    tripProfile(profilePanel.value)
    notify.error(error instanceof ApiError ? error.message : '资料未写入 · 稍后重试')
  } finally {
    savingProfile.value = false
  }
}

/** 去「问题反馈」页。用路由名而不是写死 /tickets：路径改了这里跟着走，
 *  写死的字符串只会静默掉进 404 兜底页（而兜底页会把人送回首页）。 */
function goTickets(): void {
  void router.push({ name: 'student-tickets' })
}

/* ---------- 偏好（通知 / 免打扰 / 默认打印参数 / 订单列表） ----------
 *
 *  这份与机器人「设置」命令读写的是**同一份**（服务端 prefs.py）。所以：
 *  ① 页面不再自己拼解释文案，`prefsLines` 直接显示服务端翻好的那几句 ——
 *     两边各写一套话术的话，改一处另一处就留在旧说法上，而且不报错；
 *  ② 保存走**整块一起提交**（和上面的「账号资料」一样有脏值判定），
 *     而不是每个开关立刻发一次请求：开关多了以后那种「点一下一个请求」的写法
 *     一旦有一发失败，界面上那颗开关已经翻过去了，用户看到的是假状态。
 */

/** 表单里的形状：时间用两个独立字段，但界面上是一个「免打扰」开关 + 两个时间。
 *  只给一头时间是**非法**的（后端会 400）—— 那一头等于没设，用户却以为设上了。 */
const prefsForm = reactive({
  notify_qq: true,
  notify_mail: true,
  quietOn: false,
  quiet_from: '22:00',
  quiet_to: '08:00',
  hide_done_orders: false,
  card_replies: true,
  orders_page_size: 5,
  default_duplex: '',
  default_copies: null as number | null,
  default_price_item_id: null as number | null,
})

/** 服务端当前那份（已归一化）。脏值判定与回填都以它为准。 */
const savedPrefs = ref<UserPrefs | null>(null)
const prefsLines = ref<string[]>([])
const savingPrefs = ref(false)
/** 资料/用量没拉到。原先只有一条 toast，页面本身空白 —— 用户不知道能重试。 */
const overviewError = ref(false)
/** 偏好没拉到（网络/接口错）。区分「正在载入」与「没拉到」——
 *  两者在界面上长得一样的话，用户只能干等一个永远不会来的响应。 */
const prefsError = ref(false)

function fillPrefs(next: UserPrefs): void {
  savedPrefs.value = next
  prefsForm.notify_qq = next.notify_qq
  prefsForm.notify_mail = next.notify_mail
  // 两头都有才算「开着免打扰」。数据库里存的是空串（不是 NULL），
  // 所以这里判空串 —— 判 null 会永远判不出关闭状态。
  prefsForm.quietOn = !!(next.quiet_from && next.quiet_to)
  prefsForm.quiet_from = next.quiet_from || '22:00'
  prefsForm.quiet_to = next.quiet_to || '08:00'
  prefsForm.hide_done_orders = next.hide_done_orders
  prefsForm.card_replies = next.card_replies
  prefsForm.orders_page_size = next.orders_page_size
  prefsForm.default_duplex = next.default_duplex
  prefsForm.default_copies = next.default_copies
  prefsForm.default_price_item_id = next.default_price_item_id
}

async function loadPrefs(): Promise<void> {
  prefsError.value = false
  try {
    const response = await authApi.prefs()
    // 到达时再查一次脏标记：refresh() 发请求前的判断只代表出发那一刻，
    // 这一个来回里翻动的开关不能被悄悄冲回旧值 —— 资料表单的 load()
    // 防的就是同一手。整份丢弃，别只丢表单：lines 与表单是同一次响应的
    // 两半，各收一半会让两处对不上。
    if (prefsDirty.value) return
    fillPrefs(response.prefs)
    prefsLines.value = response.lines
  } catch (error) {
    prefsError.value = true
    notify.error(error instanceof ApiError ? error.message : '偏好读取失败')
  }
}

/** 要提交的那一份。免打扰关掉时**必须回空串**（而不是把两个时间留在表单里）——
 *  留着的话用户以为关了，服务端那边还开着，夜里照旧不推送。 */
function prefsPayload(): Partial<UserPrefs> {
  return {
    notify_qq: prefsForm.notify_qq,
    notify_mail: prefsForm.notify_mail,
    quiet_from: prefsForm.quietOn ? prefsForm.quiet_from : '',
    quiet_to: prefsForm.quietOn ? prefsForm.quiet_to : '',
    hide_done_orders: prefsForm.hide_done_orders,
    card_replies: prefsForm.card_replies,
    orders_page_size: prefsForm.orders_page_size,
    default_duplex: prefsForm.default_duplex,
    default_copies: prefsForm.default_copies,
    default_price_item_id: prefsForm.default_price_item_id,
  }
}

const prefsDirty = computed(() => {
  const saved = savedPrefs.value
  if (!saved) return false
  const next = prefsPayload()
  return (Object.keys(next) as (keyof UserPrefs)[]).some((key) => {
    const mine = next[key]
    const theirs = saved[key]
    // 份数那一栏空着时是 null，而输入框清空给的是 null —— 但比较前再归一一次
    // （'' 与 null 都算「没设」），免得清空后按钮一直亮着、点了又说没变化。
    const norm = (v: unknown) => (v === '' || v === undefined ? null : v)
    return norm(mine) !== norm(theirs)
  })
})

/** 免打扰的两个时间点必须是 'HH:MM' —— 后端也校验，这里提前拦是为了
 *  不让用户点了保存才知道格式不对（NTimePicker 基本只会给出合法值，
 *  但它是可清空的：清空后是 null，直接发过去会被后端 400）。 */
const quietIssue = computed<string | null>(() => {
  if (!prefsForm.quietOn) return null
  const ok = (v: unknown) => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v)
  if (!ok(prefsForm.quiet_from) || !ok(prefsForm.quiet_to)) {
    return '免打扰需起止两个时间 · 或关闭该开关'
  }
  if (prefsForm.quiet_from === prefsForm.quiet_to) {
    return '开始与结束时间不能相同 · 等于没有免打扰'
  }
  return null
})

async function savePrefs(): Promise<void> {
  if (savingPrefs.value || quietIssue.value || !prefsDirty.value) return
  savingPrefs.value = true
  try {
    const response = await authApi.savePrefs(prefsPayload())
    // 用服务端回来的那一份回填，而不是拿本地表单当结果：份数/每页条数
    // 服务端会**夹到范围内**，不回填的话界面显示 25、库里存的是 20。
    fillPrefs(response.prefs)
    prefsLines.value = response.lines
    notify.success('偏好已保存')
    ackLine(prefsPanel.value)
  } catch (error) {
    tripPrefs(prefsPanel.value)
    notify.error(error instanceof ApiError ? error.message : '偏好未写入 · 稍后重试')
  } finally {
    savingPrefs.value = false
  }
}

/** 价目表按需拉：设置页平时只调两个接口，而价目表只在**点开那一栏**时才有用。
 *  不点就不拉，省掉一次没人看的往返（价目表是管理员维护的，改得很少）。 */
const itemOptions = ref<{ label: string; value: number }[]>([])
const itemLoading = ref(false)
async function loadPriceItems(): Promise<void> {
  if (itemOptions.value.length || itemLoading.value) {
    return
  }
  itemLoading.value = true
  try {
    const response = await printOptionsApi.load()
    itemOptions.value = response.price_items.map((item) => ({
      //    单价写进标签：设默认值的时候正是要挑"常打的那一档"，
      //    而挑的时候一定要看价格（价目表本身是另一处，来回跳很烦）。
      label: `${item.paper} · ${item.kind}（单面 ¥${item.price_single.toFixed(2)}）`,
      value: item.id,
    }))
  } catch {
    // 拉不到就当这一栏没有可选项：默认价目项本来就是个可选项，
    // 为它弹一个错误反而像是下单失败了。
    itemOptions.value = []
  } finally {
    itemLoading.value = false
  }
}

/** 「每次问我」与「没设过」是同一个状态：空串 / null。
 *  **没有「默认颜色」**（v20 起）：颜色由价目项决定，再留一个默认颜色会与它打架。 */
const duplexOptions = [
  { label: '每次问我', value: '' },
  { label: '单面', value: 'single' },
  { label: '双面', value: 'double' },
]

/** 退出登录。
 *
 *  **必须走 auth.logout()，不能直接调 authApi.logout()**：store 那一步除了清 user，
 *  还要把「高级视图」复位（它存在 sessionStorage，登出不会自己消失）——
 *  少了它，换个账号登进来会带着上一个账号的高级视图状态。
 *
 *  新令牌由 client.ts 的响应拦截器统一收下（/api/logout 的响应体里带 csrf），
 *  这里不用手动处理，否则「退出后再登录」这条最短路径必定 403。 */
async function doLogout(): Promise<void> {
  if (loggingOut.value) return
  const ok = await confirmAction({
    title: '退出登录',
    content: '退出后需要重新用学号和密码登录。',
    positiveText: '退出',
  })
  if (!ok) return
  loggingOut.value = true
  try {
    await auth.logout()
  } catch (error) {
    // auth.logout() 的 finally 一定会把本地 user 清掉，所以走到这里时
    // 界面其实已经算「未登录」了，只是服务端那个会话可能没断干净。
    // 提示一句再照常回登录页 —— 停在这一页更糟：用户会看到一个已经登出、
    // 却还显示着设置页的界面，比直接走更让人困惑。
    notify.error(error instanceof ApiError ? error.message : '退出登录未完成 · 重新登录确认')
  } finally {
    loggingOut.value = false
    // replace 而不是 push：退出之后按浏览器后退键不该再回到设置页。
    // 路由守卫会把它弹回登录页，但地址栏闪一下 /settings 仍会让人以为没退干净。
    await router.replace({ name: 'login' })
  }
}

onMounted(() => {
  void load()
  // 偏好单独一次请求：它与 /api/me/overview 是两份真相（服务端 prefs.py 是权威），
  // 硬塞进 overview 会让两个接口以后都要改。这一页因此是**两个**请求，
  // 但仍不拉工单数 / 打印选项那些「顺手就能拿」的东西（纸张列表只在点开时按需拉）。
  void loadPrefs()
})
</script>

<template>
  <!-- 不套自己的居中容器：栏宽由外壳给（.shell-column），页头与读数格的左右缘
       才和公告条、顶栏落在同一条线上。往下几块都是表单，各自用 .measure 左对齐地
       收窄到好读的宽度，右边空出的一栏留给幽灵字。 -->
  <div ref="pageEl">
    <PageHeader
      heading="md"
      title="设置"
      subtitle="账号资料 / 密码 / 取件提醒 / 通知与默认参数 / 存储用量"
    >
      <template #actions>
        <NButton size="small" quaternary :loading="loading" @click="refresh()">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <div v-if="loading && !overview" class="flex flex-col gap-3">
      <NSkeleton v-for="index in 4" :key="index" height="120px" :sharp="false" />
    </div>

    <!-- 资料/用量没拉到：给一个明确的「再试一次」。
         只弹一条 toast 的话，页面是空白的，用户只能刷新整页。 -->
    <div v-else-if="overviewError && !overview" class="grid place-items-center py-8">
      <div class="bracket-lg w-full max-w-md px-6 py-8 text-center" style="--bracket-arm: 22px">
        <p class="m-0 text-sm font-semibold">资料读取失败</p>
        <p class="mt-1 mb-3 text-xs text-ink-3">可能是网络或服务临时异常。</p>
        <NButton size="small" :loading="loading" @click="refresh()">重试</NButton>
      </div>
    </div>

    <template v-else-if="overview">
      <!-- 缺 QQ 的提醒排在最前：它决定这个人收不收得到取件邮件，
           而缺了它连「改个宿舍」都保存不了（见下面那句说明）。 -->
      <NAlert v-if="needsQq" type="warning" :bordered="false" class="mb-3">
        <template #icon><TriangleAlert :size="16" /></template>
        QQ 号未填：<strong>收不到取件邮件提醒</strong>，资料也无法保存。
        在下方「QQ 号」一栏补填（5-12 位数字）。
      </NAlert>

      <!-- 我的下单概况：统一走 StatCell（刻度轨小读数格，此处原先把刻度轨弄丢了）。
           入位：排在装配序列里时由装配负责，晚于装配到的时候由 revealBlocks 依次入位。 -->
      <section class="mb-3 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        <StatCell label="我的单数" :value="orders?.total ?? 0" data-cell />
        <StatCell label="进行中" :value="orders?.in_progress ?? 0" data-cell />
        <StatCell label="待取件" :value="orders?.ready ?? 0" accent data-cell />
        <!-- 金额走 format.ts 的 priceLabel，不在模板里 toFixed：
             同一个数在别处显示成另一种写法时，没人会去查是哪一处写的。 -->
        <StatCell label="累计花费" :value="orders ? priceLabel(orders.spent) : '—'" data-cell />
      </section>

      <!-- 存储用量 -->
      <section class="panel panel-raised measure mb-3 p-3.5 sm:p-4">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 class="flex items-center gap-1.5 font-heading text-base font-bold">
            <HardDrive :size="15"  />
            存储用量
          </h2>
          <!-- 读数滚动 + 变化亮一下（见 usedText / tickUsed）。 -->
          <span
            class="value-tick tnum text-xs text-ink-3"
            :class="tickUsed && 'value-tick--on'"
          >
            {{ usedText }} /
            {{ quotaText }}
          </span>
        </div>

        <div class="mt-2.5 h-2 w-full overflow-hidden" style="background-color: var(--muted)">
          <!-- 宽度条：露面时从零充到读数（quotaShown），重新拉取数据时也会从旧值滑到新值，
               所以这条 transition 不能省。
               时长/曲线一律走 --motion-* 令牌（项目规矩：组件里不写裸毫秒和 cubic-bezier）；
               曲线取走纸那一支 —— 条子是「充起来的」，不是「长出来的」。
               .transitions 这种工具类本仓并不存在 —— 写了不报错，只是没有任何效果。
               减少动效：全局兜底把过渡压到零，quotaShown 也直接给终值（见那里的注释）。 -->
          <div
            ref="quotaFill"
            class="h-full"
            :style="{
              width: `${quotaShown}%`,
              backgroundColor: quotaColor,
              transition: 'width var(--motion-dur-rack) var(--motion-ease-feed), background-color var(--motion-dur-base) var(--motion-ease-out)',
            }"
          />
        </div>

        <dl class="mt-3 grid gap-2 text-xs sm:grid-cols-2">
          <div class="px-2.5 py-2" style="background-color: var(--muted)">
            <dt class="tech-label text-ink-3 tech-label--cn text-xs">订单里的文件</dt>
            <dd class="mt-1 mb-0 text-ink-2">
              {{ ordersCountText }} 个 ·
              <span class="tnum">{{ ordersBytesText }}</span>
              <span class="mt-0.5 block text-ink-3">未完成订单的文件需保留给打印员</span>
            </dd>
          </div>
          <div class="px-2.5 py-2" style="background-color: var(--muted)">
            <dt class="tech-label text-ink-3 tech-label--cn text-xs">未完成的上传</dt>
            <dd class="mt-1 mb-0 text-ink-2">
              {{ chunksCountText }} / {{ usage?.chunks_max ?? 0 }} 个 ·
              <span class="tnum">{{ chunksBytesText }}</span>
              <span class="mt-0.5 block text-ink-3">上传中断留下的临时数据 · 重传或终止即可</span>
            </dd>
          </div>
        </dl>

        <p class="mt-3 mb-0 text-xs leading-5 text-ink-3">
          两类都计入配额 · 都占磁盘空间。快满时先处理第二类：终止未完成的上传即可释放。
        </p>
      </section>

      <!-- 账号资料 -->
      <section
        ref="profilePanel"
        class="panel panel-raised measure relative mb-3 p-3.5 sm:p-4"
        :class="profileTripped && 'trip trip--on'"
      >
        <h2 class="mb-3 flex items-center gap-1.5 font-heading text-base font-bold">
          <UserCog :size="15"  />
          账号资料
        </h2>

        <!-- 只读的四项账号事实：与全站的规格行同一个形状（键 ···· 值），不再是实线下划线的旧样式。
             外层仍是 dl —— 键是 dt、值是 dd，读屏软件照旧按「术语 — 描述」读出。
             点线引导也做成一个 dd：dl 的分组里只放得下 dt / dd，而它又必须是 .field 的
             直接子元素，才能跟着 base.css 里 .field 的改动一起变。它不承载内容，对读屏隐藏。
             学号、姓名是身份，值保持加粗；两个时间是查证用的读数，取等宽、常规字重。 -->
        <dl class="mb-3 grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
          <div class="field field--cn">
            <dt class="field__k">学号（登录名）</dt>
            <dd class="field__lead m-0" aria-hidden="true" />
            <dd class="field__v m-0 !font-mono font-semibold">{{ account?.student_id }}</dd>
          </div>
          <div class="field field--cn">
            <dt class="field__k">姓名</dt>
            <dd class="field__lead m-0" aria-hidden="true" />
            <dd class="field__v m-0 font-semibold">{{ account?.real_name }}</dd>
          </div>
          <div class="field field--cn">
            <dt class="field__k">注册时间</dt>
            <dd class="field__lead m-0" aria-hidden="true" />
            <dd class="field__v m-0 !font-mono">{{ shortTime(account?.create_time) }}</dd>
          </div>
          <div class="field field--cn">
            <dt class="field__k">上次登录</dt>
            <dd class="field__lead m-0" aria-hidden="true" />
            <dd class="field__v m-0 !font-mono">{{ shortTime(account?.last_login) }}</dd>
          </div>
        </dl>

        <div class="flex flex-col gap-3">
          <label class="flex flex-col gap-1">
            <span class="tech-label text-ink-3 tech-label--cn text-xs">昵称</span>
            <NInput
              v-model:value="profileForm.nickname"
              :maxlength="20"
              placeholder="2-20 位 · 中文 / 字母 / 数字 / 下划线"
            />
          </label>
          <label class="flex flex-col gap-1">
            <span class="tech-label text-ink-3 tech-label--cn text-xs">宿舍</span>
            <NInput
              v-model:value="profileForm.dorm"
              :maxlength="50"
              placeholder="写到门牌号 · 例 3 号楼 502"
            />
          </label>
          <label class="flex flex-col gap-1">
            <span class="tech-label text-ink-3 tech-label--cn text-xs">
              QQ 号
              <span class="ml-1 font-normal">（取件提醒用，必填）</span>
            </span>
            <NInput
              v-model:value="profileForm.qq"
              :maxlength="12"
              placeholder="5-12 位数字 · 不以 0 开头"
            />
          </label>
          <label class="flex flex-col gap-1">
            <span class="tech-label text-ink-3 tech-label--cn text-xs">
              其他联系方式
              <span class="ml-1 font-normal">（选填，可整组留空）</span>
            </span>
            <div class="flex gap-2">
              <!-- 类型可以清空回「不填」：这一组是整组选填的，
                   没有退路的必选下拉会让「这人只留了 QQ」变成存不进来的状态。 -->
              <NSelect
                v-model:value="profileForm.contact_type"
                :options="contactOptions"
                class="!w-[110px] shrink-0"
                clearable
                placeholder="不填"
                :consistent-menu-width="false"
              />
              <NInput
                v-model:value="profileForm.contact"
                class="min-w-0 flex-1"
                :disabled="!profileForm.contact_type"
                :placeholder="
                  profileForm.contact_type
                    ? OTHER_CONTACT_PLACEHOLDER[profileForm.contact_type]
                    : '—'
                "
              />
            </div>
          </label>
        </div>

        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <p class="m-0 text-xs leading-5 text-ink-3">
            <template v-if="profileIssue">{{ profileIssue }}</template>
            <template v-else-if="profileDirty">有未保存的改动。</template>
            <template v-else>学号和姓名由管理员核实，本人改不了；其余随改随生效。</template>
          </p>
          <NButton
            type="primary"
            :loading="savingProfile"
            :disabled="!!profileIssue || !profileDirty"
            @click="saveProfile"
          >
            <template #icon><Save :size="15" /></template>
            保存资料
          </NButton>
        </div>
      </section>

      <!-- 取件提醒。单独成块而不是塞在「账号资料」末尾一行小字：
           这一栏是学生唯一会关心的通知渠道，而他要知道的是
           「信发到哪、什么时候发、没收到找谁」这三件事，
           塞在表单底下会被当成又一段免责声明直接跳过去。 -->
      <section class="panel panel-raised measure mb-3 p-3.5 sm:p-4">
        <h2 class="mb-1 flex items-center gap-1.5 font-heading text-base font-bold">
          <Mail :size="15"  />
          取件提醒
        </h2>
        <p class="mb-3 text-xs leading-5 text-ink-3">
          状态变为「可取件」时自动发邮件：标题带单号，正文带取件地点与付款方式。
          不必反复刷新网页。
        </p>

        <dl class="grid gap-2 text-sm sm:grid-cols-2">
          <div class="px-2.5 py-2" style="background-color: var(--muted)">
            <dt class="tech-label text-ink-3 tech-label--cn text-xs">收件邮箱</dt>
            <dd class="mt-1 mb-0 text-ink-2">
              <template v-if="account?.qq">
                <span class="tnum font-semibold">&lt;{{ account.qq }}&gt;@qq.com</span>
                <span class="mt-0.5 block text-ink-3">
                  由上方「QQ 号」自动拼出 · 无需单独填写邮箱
                </span>
              </template>
              <template v-else>
                <span style="color: var(--warn)">QQ 号未填 · 收不到提醒</span>
                <span class="mt-0.5 block text-ink-3">在「QQ 号」一栏补填即可</span>
              </template>
            </dd>
          </div>
          <div class="px-2.5 py-2" style="background-color: var(--muted)">
            <dt class="tech-label text-ink-3 tech-label--cn text-xs">发送时机</dt>
            <dd class="mt-1 mb-0 text-ink-2">
              订单状态变为「可取件」时
              <span class="mt-0.5 block text-ink-3">
                每单只发一次 · 改价与改状态不重复发送
              </span>
            </dd>
          </div>
        </dl>

        <!-- 排查那一段改成规格行：原先三件事（只认什么、什么只是备用、没收到按什么顺序查）
             连成四行字，读的人要把 ①②③ 从句子中间挑出来。现在一条事实一行，
             顺序落在键的编号上 —— 顺序本身就是这里的信息。 -->
        <div class="mt-3 flex flex-col gap-1.5">
          <div class="field field--cn">
            <span class="field__k">只认 QQ</span>
            <span class="field__lead" />
            <span class="field__v">微信号推不出邮箱</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">「其他联系方式」里的邮箱</span>
            <span class="field__lead" />
            <span class="field__v"><strong>仅为备用</strong></span>
          </div>
          <div class="field field--cn">
            <span class="field__k">未收到时</span>
            <span class="field__lead" />
            <span class="field__v">按此顺序排查</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">01</span>
            <span class="field__lead" />
            <span class="field__v">查 QQ 邮箱的<strong>垃圾箱</strong>与「未读邮件」</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">02</span>
            <span class="field__lead" />
            <span class="field__v">核对上面那栏 QQ 号 · 地址是 <span class="tnum">&lt;QQ号&gt;@qq.com</span>，填错一位即寄给他人</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">03</span>
            <span class="field__lead" />
            <span class="field__v">仍未收到就在「问题反馈」里留言，管理员可查看订单</span>
          </div>
        </div>
      </section>

      <!-- 通知与偏好。放在「取件提醒」后面是有意的顺序：上一块讲「信怎么发」，
           这一块讲「要不要发、什么时候发、列表给我看什么」——
           两个问题挨着，人才不会以为上一块那些设置改不了。 -->
      <section
        ref="prefsPanel"
        class="panel panel-raised measure relative mb-3 p-3.5 sm:p-4"
        :class="prefsTripped && 'trip trip--on'"
      >
        <h2 class="mb-1 flex items-center gap-1.5 font-heading text-base font-bold">
          <BellRing :size="15" />
          通知与偏好
        </h2>
        <p class="mb-3 text-xs leading-5 text-ink-3">
          QQ 机器人「设置」命令改的是<strong>同一份</strong> · 改一边另一边同步。
        </p>

        <div v-if="!savedPrefs && prefsError" class="flex flex-wrap items-center gap-2 text-xs">
          <span style="color: var(--warn)">偏好读取失败 · 可能是网络或服务临时异常。</span>
          <NButton size="tiny" @click="loadPrefs">重试</NButton>
        </div>
        <div v-else-if="!savedPrefs" class="text-xs text-ink-3">读取中</div>

        <template v-else>
          <!-- ① 通知渠道 -->
          <div class="grid gap-2 sm:grid-cols-2">
            <!-- 点击处理挂在**文字**上，不挂外层这一圈 div。
                 Naive 的 NSwitch 点击后不 stopPropagation：外层再翻一次就成了
                 「开关自己翻 + 事件冒泡又翻」，两次抵消，净效果为零 ——
                 鼠标点开关永远不生效，只有点旁边的文字才行。
                 口径与 OrdersView 筛选栏那颗「隐藏已取件」一致。 -->
            <div
              class="flex items-center justify-between gap-3 px-2.5 py-2"
              style="background-color: var(--muted)"
            >
              <span class="cursor-pointer" @click="prefsForm.notify_qq = !prefsForm.notify_qq">
                <span class="block text-sm font-semibold">QQ 推送</span>
                <span class="mt-0.5 block text-xs text-ink-3">可取件时通过 QQ 提醒 · 需先填写 QQ 号</span>
              </span>
              <NSwitch v-model:value="prefsForm.notify_qq" :round="false" size="small" aria-label="QQ 推送" />
            </div>
            <!-- 口径同上：文字可点、开关走自己的 v-model，各自只生效一次 -->
            <div
              class="flex items-center justify-between gap-3 px-2.5 py-2"
              style="background-color: var(--muted)"
            >
              <span class="cursor-pointer" @click="prefsForm.notify_mail = !prefsForm.notify_mail">
                <span class="block text-sm font-semibold">邮件提醒</span>
                <!-- 说清边界：值班类提醒（有人等你接单、有人需要人工联系）不走这个开关，
                     不然管理员会以为自己夜里什么都不会收到（邮件审计的结论） -->
                <span class="mt-0.5 block text-xs text-ink-3">
                  可取件时发一封到 &lt;QQ号&gt;@qq.com · 仅限本人的取件提醒
                </span>
              </span>
              <NSwitch v-model:value="prefsForm.notify_mail" :round="false" size="small" aria-label="邮件提醒" />
            </div>
            <!-- 口径同上：文字可点、开关走自己的 v-model，各自只生效一次 -->
            <div
              class="flex items-center justify-between gap-3 px-2.5 py-2"
              style="background-color: var(--muted)"
            >
              <span
                class="cursor-pointer"
                @click="prefsForm.hide_done_orders = !prefsForm.hide_done_orders"
              >
                <span class="block text-sm font-semibold">隐藏已取件的单</span>
                <span class="mt-0.5 block text-xs text-ink-3">「我的订单」与机器人「订单」均不再列出</span>
              </span>
              <NSwitch v-model:value="prefsForm.hide_done_orders" :round="false" size="small" aria-label="隐藏已取件的单" />
            </div>
            <!-- 口径同上：文字可点、开关走自己的 v-model，各自只生效一次 -->
            <div
              class="flex items-center justify-between gap-3 px-2.5 py-2"
              style="background-color: var(--muted)"
            >
              <span class="cursor-pointer" @click="prefsForm.card_replies = !prefsForm.card_replies">
                <span class="block text-sm font-semibold">机器人用卡片回</span>
                <span class="mt-0.5 block text-xs text-ink-3">停用后订单 / 工单查询改为纯文字 · 省流量</span>
              </span>
              <NSwitch v-model:value="prefsForm.card_replies" :round="false" size="small" aria-label="机器人用卡片回" />
            </div>
          </div>

          <!-- ② 免打扰。跨零点（22:00-08:00）是常态，所以两个时间点不设约束：
               谁前谁后由服务端判定（见 prefs.in_quiet_hours）。 -->
          <div class="mt-3 px-2.5 py-2.5" style="background-color: var(--muted)">
            <!-- 口径同上：文字可点、开关走自己的 v-model，各自只生效一次 -->
            <div
              class="flex items-center justify-between gap-3"
            >
              <span class="cursor-pointer" @click="prefsForm.quietOn = !prefsForm.quietOn">
                <span class="block text-sm font-semibold">免打扰时段</span>
                <span class="mt-0.5 block text-xs text-ink-3">
                  时段内的提醒<strong>不丢失</strong> · 攒到时段结束后再推。单号有时效，夜里静音不等于不需要
                </span>
              </span>
              <NSwitch v-model:value="prefsForm.quietOn" :round="false" size="small" aria-label="免打扰时段" />
            </div>
            <NCollapseTransition>
              <div v-if="prefsForm.quietOn" class="mt-2.5 flex flex-wrap items-center gap-2">
                <NTimePicker
                  v-model:formatted-value="prefsForm.quiet_from"
                  format="HH:mm"
                  value-format="HH:mm"
                  size="small"
                  class="w-28"
                  :clearable="false"
                />
                <span class="text-xs text-ink-3">到</span>
                <NTimePicker
                  v-model:formatted-value="prefsForm.quiet_to"
                  format="HH:mm"
                  value-format="HH:mm"
                  size="small"
                  class="w-28"
                  :clearable="false"
                />
                <span class="text-xs text-ink-3">（跨零点有效 · 22:00 → 08:00 即一夜）</span>
              </div>
            </NCollapseTransition>
          </div>

          <!-- ③ 默认打印参数与订单每页条数 -->
          <div class="mt-3 grid gap-2.5 sm:grid-cols-2">
            <!-- 默认价目项：**取代了从前的「默认打印方式」与「默认纸张」两项** ——
                 纸张、颜色、单价现在都在价目项这一条里（v20），再留那两个下拉，
                 就会出现「默认颜色=彩色、默认价目项=黑白」这种自相矛盾的组合。 -->
            <label class="flex flex-col gap-1">
              <span class="tech-label text-ink-3 tech-label--cn text-xs">默认价目项</span>
              <NSelect
                v-model:value="prefsForm.default_price_item_id"
                :options="itemOptions"
                :loading="itemLoading"
                size="small"
                clearable
                placeholder="每次问我"
                @update:show="(shown: boolean) => shown && loadPriceItems()"
              />
            </label>
            <label class="flex flex-col gap-1">
              <span class="tech-label text-ink-3 tech-label--cn text-xs">默认单双面</span>
              <NSelect v-model:value="prefsForm.default_duplex" :options="duplexOptions" size="small" />
            </label>
            <label class="flex flex-col gap-1">
              <span class="tech-label text-ink-3 tech-label--cn text-xs">默认份数</span>
              <!-- 清空 = 「没设过」= 每次下单都问。不写 1 当兜底：
                   1 是个**决定**，代替用户决定「就打一份」是最不该做的默认值。 -->
              <!-- 上下限与下单接口同一套常量：这里放宽到 99 的话，
                   存进去的默认值会把下单页预填成一个「提交必被 400」的数 -->
              <NInputNumber
                v-model:value="prefsForm.default_copies"
                size="small"
                :min="COPIES_MIN"
                :max="COPIES_MAX"
                clearable
                placeholder="每次问我"
              />
            </label>
            <label class="flex flex-col gap-1">
              <span class="tech-label text-ink-3 tech-label--cn text-xs">机器人「订单」每页条数</span>
              <NInputNumber
                v-model:value="prefsForm.orders_page_size"
                size="small"
                :min="3"
                :max="20"
              />
            </label>
          </div>

          <!-- 服务端翻好的那几句：不在这里另写一套解释，否则改一处就与机器人那边对不上。 -->
          <ul v-if="prefsLines.length" class="mt-3 mb-0 list-none space-y-1 p-0 text-xs text-ink-3">
            <li v-for="line in prefsLines" :key="line" class="flex gap-1.5">
              <span aria-hidden="true">·</span>
              <span>{{ line }}</span>
            </li>
          </ul>

          <!-- 这一屏只留一颗主按钮（「账号资料」的保存资料）。偏好与密码各有各的保存，
               三颗都做成琥珀的话，同屏会出现三块黄面，分不出哪一颗是这一屏要你按的；
               默认按钮的白面 + 墨框照样说明「这一颗可以按」。 -->
          <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p class="m-0 text-xs leading-5" :class="quietIssue && 'text-[var(--err)]'">
              <template v-if="quietIssue">{{ quietIssue }}</template>
              <template v-else-if="prefsDirty">有未保存的改动。</template>
              <template v-else>默认参数仅用于预填下单表单 · 下单时可随时修改。</template>
            </p>
            <NButton
              size="small"
              :loading="savingPrefs"
              :disabled="!prefsDirty || !!quietIssue"
              @click="savePrefs"
            >
              <template #icon><Save :size="15" /></template>
              保存偏好
            </NButton>
          </div>
        </template>
      </section>

      <BotSettingsPanel :can-manage-qr="auth.advancedAllowed" />

      <PasswordChangePanel
        :nickname="account?.nickname ?? ''"
        :student-id="account?.student_id ?? ''"
      />

      <!-- 账号与其他。收尾的一块：前四块都是「改自己的东西」，
           这一块是「离开 / 找人说事」，混进上面任何一块都会让那一块的标题变味。 -->
      <section class="panel panel-raised measure p-3.5 sm:p-4">
        <h2 class="mb-1 flex items-center gap-1.5 font-heading text-base font-bold">
          <MessageSquare :size="15"  />
          账号与其他
        </h2>
        <!-- 上下两段说明各自改成规格行：每行的键取原句里的那个名词（退出登录、注销账号…），
             值是原句剩下的半句。原先一段话里并排说着四五件事，读的人要自己断句。
             第一组顶上留一段：原来那段话是 p，靠浏览器默认的上外边距与标题隔开。 -->
        <div class="mb-3 mt-3 flex flex-col gap-1.5">
          <div class="field field--cn">
            <span class="field__k">与订单无关的问题</span>
            <span class="field__lead" />
            <span class="field__v">打印出错、退款、账号异常 · 走工单</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">管理员</span>
            <span class="field__lead" />
            <span class="field__v">能看到订单情况</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">退出登录</span>
            <span class="field__lead" />
            <span class="field__v">只影响当前设备</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">其他设备</span>
            <span class="field__lead" />
            <span class="field__v">需改密码才会下线</span>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- 工单入口用普通按钮而不是 RouterLink：这里是「设置页里的一个动作」，
               和旁边那颗退出登录长得一致更清楚；用 <a> 还要自己处理键盘与样式。 -->
          <NButton size="small" @click="goTickets">
            <template #icon><MessageSquare :size="15" /></template>
            我的工单
          </NButton>
          <NButton size="small" :loading="loggingOut" @click="doLogout">
            <template #icon><LogOut :size="15" /></template>
            退出登录
          </NButton>
        </div>

        <div class="mt-3 flex flex-col gap-1.5">
          <div class="field field--cn">
            <span class="field__k">注销账号</span>
            <span class="field__lead" />
            <span class="field__v">退学、毕业不再使用 · <strong>不在这里</strong></span>
          </div>
          <div class="field field--cn">
            <span class="field__k">昵称与学号</span>
            <span class="field__lead" />
            <span class="field__v">注销后会被让出 · 他人可注册同名</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">本人</span>
            <span class="field__lead" />
            <span class="field__v">做不了 · 必须由管理员在账号管理里确认</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">我的工单</span>
            <span class="field__lead" />
            <span class="field__v">需要注销就在这里说明学号 · 管理员核实后处理</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">订单与工单记录</span>
            <span class="field__lead" />
            <span class="field__v">都会保留 · 必要时可以恢复</span>
          </div>
        </div>
      </section>
    </template>
  </div>
</template>
