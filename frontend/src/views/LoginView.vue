<script setup lang="ts">
/** 登录 / 注册。同一个页面用标签切换，登录成功按角色分流。 */
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ArrowLeft, ArrowRight, CircleAlert, CircleCheck, Loader2, MessageCircle, Printer } from '@lucide/vue'
import {
  NButton,
  NForm,
  NFormItem,
  NInput,
  NSelect,
  NTabPane,
  NTabs,
  useMessage,
  type FormInst,
  type FormRules,
  type InputInst,
} from 'naive-ui'
import { useRoute, useRouter } from 'vue-router'
import AuditRequestDialog from '@/components/AuditRequestDialog.vue'
import BlueprintSheet from '@/components/BlueprintSheet.vue'
import ForgotPasswordDialog from '@/components/ForgotPasswordDialog.vue'
import { ApiError } from '@/api/client'
import BotHintCard from '@/components/BotHintCard.vue'
import { ADMIN_QQ as ADMIN_QQ_CONTACT } from '@/config/contact'
import { copyText } from '@/composables/clipboard'
import { prefersReducedMotion, useBreakerTrip } from '@/composables/motion'
import BootSequence from '@/components/BootSequence.vue'
import { useClock } from '@/composables/clock'
import {
  OTHER_CONTACT_LABELS,
  type ContactType,
  type OtherContactType,
} from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import {
  NICKNAME_RE,
  OTHER_CONTACT_HINT,
  OTHER_CONTACT_PLACEHOLDER,
  OTHER_CONTACT_TYPES,
  REALNAME_RE,
  STUDENT_ID_RE,
  otherContactIssue,
  passwordIssue,
  qqIssue,
} from '@/utils/validators'

const auth = useAuthStore()
const router = useRouter()
const route = useRoute()
const message = useMessage()
/** 请求失败的跳闸反馈（见 base.css 的 .trip）。 */
const { tripped: breakerTripped, trip: tripBreaker } = useBreakerTrip()
/** 登录卡本体：跳闸的边框闪要打在它身上（见 useBreakerTrip 的 host 参数）。 */
const loginCard = ref<HTMLElement | null>(null)

/** 手机先把左侧服务海报完整展示出来，再主动进入凭据表单；lg 以上由响应式类保持双栏。 */
const mobileIntro = ref(true)
const introHeading = ref<HTMLElement | null>(null)
const formHeading = ref<HTMLElement | null>(null)

async function showMobileForm(): Promise<void> {
  mobileIntro.value = false
  await nextTick()
  formHeading.value?.focus({ preventScroll: true })
}

async function showMobileIntro(): Promise<void> {
  mobileIntro.value = true
  await nextTick()
  introHeading.value?.focus({ preventScroll: true })
}

/** 开机自检：登录成功后、跳转前演一场。
 *
 *  返回值是一个 Promise，由组件的 done 事件兑现 —— 但**它永远会兑现**：
 *  组件自己有 3s 看门狗、减少动效下直接交棒、卸载时也会走同一个出口。
 *  所以调用方不需要 try/finally，也不该把它当成"能否进站"的判据。
 *  目标外壳名与学生端/管理端的口径一致（登录后只会进这三者之一）。 */
const bootActive = ref(false)
const bootTarget = ref('STUDENT')
let bootDone: (() => void) | null = null

/** 模板里不能直接 `bootDone?.()`：那是在渲染时读一个会被函数改写的普通 let，
 *  模板类型收窄看到的是初值 null。包一层函数，读写都发生在运行时。 */
function finishBoot(): void {
  bootDone?.()
}

function runBootSequence(target: string): Promise<void> {
  bootTarget.value = target.startsWith('/staff') ? 'STAFF' : 'STUDENT'
  bootActive.value = true
  return new Promise((resolve) => {
    bootDone = () => {
      // 先解引用再改状态：bootActive=false 会触发组件卸载，
      // 而卸载路径里还会再 emit 一次 done —— 顺序反了就是一次重入。
      bootDone = null
      bootActive.value = false
      resolve()
    }
  })
}

const tab = ref<'login' | 'register'>('login')
const submitting = ref(false)
/** 后端 /hello 的探活结果，用来在页面上显示"系统就绪" */
const online = ref<boolean | null>(null)

const loginForm = reactive({ identifier: '', password: '' })
const loginRef = ref<FormInst | null>(null)
/** 登录密码框。密码重置成功后把焦点送到这里 —— 用户下一步就是拿新密码登录。 */
const passwordInput = ref<InputInst | null>(null)

/** 找回密码弹窗。它是「登录失败之后的补救路径」：不占页签（第三个页签会让每天正常登录的人
 *  多做一次选择），只从密码框下面那一行小字进去。 */
const forgotOpen = ref(false)

const registerForm = reactive({
  nickname: '',
  real_name: '',
  student_id: '',
  dorm: '',
  // QQ 号是单列的**必填**项，其他联系方式（微信 / 邮箱）整组选填。
  // 这里刻意不再给 contact_type 一个 'wechat' 默认值：默认选中微信会让人
  // 以为「必须留一个联系方式」，于是随手填个微信号 —— 而他真正需要填的是 QQ，
  // 因为取件邮件只能发到 <QQ号>@qq.com（见后端 utils.validate_qq 的说明）。
  qq: '',
  contact_type: null as OtherContactType | null,
  contact: '',
  password: '',
  confirm_password: '',
})
const registerRef = ref<FormInst | null>(null)

/** 注册这一栏的 DOM 根。校验失败时要**在它里面**找第一个红字并滚过去 ——
 *  按整页 `document.querySelector` 取的话，会摸到隔壁登录栏的错误行。 */
const registerPaneEl = ref<HTMLElement | null>(null)

/** 站长的 QQ —— 注册卡住时唯一的求助入口。号码与「为什么放前端常量」的
 *  理由都在 config/contact.ts（Print3DView 用同一个号），这里不复制第二份。 */
const ADMIN_QQ = ADMIN_QQ_CONTACT
const copiedQq = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | null = null

/** 点一下就复制 QQ 号：复制动作与 execCommand 兜底在 composables/clipboard.ts。
 *  这里只管「已复制」的回显 —— 复制不了也不挡路，号就写在按钮上。 */
async function copyAdminQq(): Promise<void> {
  //    **按返回值决定文案**：原先无条件置 true，复制失败也显示「已复制」——
  //    学生以为粘进 QQ 了，实际剪贴板里是空的（Print3DView 那一处是对的）。
  const ok = await copyText(ADMIN_QQ)
  if (!ok) {
    message.error('复制失败 · 选中号码手动复制')
    return
  }
  copiedQq.value = true
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => { copiedQq.value = false }, 2200)
}

/** 「帮忙宣传」的顺手动件：一键复制站内链接。复制的文案比光说「帮忙宣传」
 *  多给一样能直接发出去的东西。与 QQ 按钮同一回显模式，也因此同一套纪律：
 *  按 copyText 的返回值决定文案（失败也说失败），定时器在卸载时收掉。 */
const copiedLink = ref(false)
let copiedLinkTimer: ReturnType<typeof setTimeout> | null = null

async function copySiteLink(): Promise<void> {
  const ok = await copyText(window.location.origin)
  if (!ok) {
    message.error('复制失败 · 选中地址栏手动复制')
    return
  }
  copiedLink.value = true
  if (copiedLinkTimer) clearTimeout(copiedLinkTimer)
  copiedLinkTimer = setTimeout(() => { copiedLink.value = false }, 2200)
}

// 组件卸载时把两处「已复制」的定时器收掉：LoginView 在登录/注册两栏间切换会整个卸载，
// 定时器到点仍会写回显状态 —— 不报错，但与全站「计时器在卸载时清掉」的口径
// （ForgotPasswordDialog 那条注释）不一致。
onBeforeUnmount(() => {
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = null
  if (copiedLinkTimer) clearTimeout(copiedLinkTimer)
  copiedLinkTimer = null
})


const contactOptions = OTHER_CONTACT_TYPES.map((value) => ({
  label: OTHER_CONTACT_LABELS[value],
  value,
}))

/** 品牌行的随机问候（2026-11-23 由「一串喵」改为问候语池，每次刷新抽一条）。
 *
 *  猫娘语气是全站唯一不走简报体的例外（主人点名），每条以「喵」收尾；
 *  两段式配色与页头巨题一致：前段墨色、后段古铜 —— 斜梁从字脚下骑过去。
 *
 *  为什么在本地掷骰子、不向服务端要：它是纯装饰，一次刷新变一条就是它全部的意义，
 *  为它多跑一个请求反而会让打开页面时抖一下。
 *
 *  ⚠️ 加新条目时数一下前段有几个字：前段要**独占一行**，而左栏一行放得下的是九个字宽
 *  （含标点，字号见模板）；池子里现在最长的是九个字宽。更长的前段只能折在标点之后
 *  （样式不许它在字与字之间折），没有标点的长句没处可断 —— 那种别加。 */
const GREETINGS: ReadonlyArray<readonly [string, string]> = [
  ['今天想印点什么', '喵？'],
  ['资料发来，人去上课', '喵'],
  ['讲义错题论文，都印', '喵'],
  ['你发文件，我开机器', '喵'],
  ['下课顺路取件', '喵'],
  ['考前救命，平时省心', '喵'],
  ['少跑腿，多睡觉', '喵'],
  ['又见面了，欢迎回来', '喵'],
  ['新来的？注册一分钟', '喵'],
  ['印好了就喊你', '喵'],
  ['取件别忘看单号', '喵'],
]

/** 彩蛋位：整句只有「喵~」一个词。它不按「前段 / 猫叫」拆 —— 前段本身就是猫叫，
 *  拆成「墨色的喵 + 古铜的 ~」是把一个词剪成两截。整句走古铜、独占标题的第一行。
 *  中签率仍是十二分之一（原来它混在池底，池子一共十二条）。 */
const GREETING_SOLO: readonly [string, string] = ['喵', '~']

const greetingSolo = Math.random() * (GREETINGS.length + 1) < 1
const greeting = greetingSolo
  ? GREETING_SOLO
  : GREETINGS[Math.floor(Math.random() * GREETINGS.length)]

/** 前段按标点切成几截，标点留在前一截的末尾；模板在截与截之间放 <wbr>。
 *  这是「前段只许在标点后折行」的机关之一（另一半是样式里的 word-break: keep-all）。
 *  手写循环而不用正则的后行断言：那条语法老 Safari 不认，而它是整段脚本一起解析的。 */
function splitAfterPunctuation(text: string): string[] {
  const parts: string[] = []
  let current = ''
  for (const char of text) {
    current += char
    if ('，。？！；：、'.includes(char)) {
      parts.push(current)
      current = ''
    }
  }
  if (current) parts.push(current)
  return parts
}

const greetingFrontParts = splitAfterPunctuation(greeting[0])

/** 品牌区那三条流程说明。编号写死在这里而不是从路由取：它们描述的是**服务流程**，
 *  不是页面 —— 与导航栏那几项没有一一对应关系，混用会让以后改导航的人莫名背锅。 */
const flowRows = [
  { code: '01', label: '在线提交', detail: '上传需要打印的文件' },
  { code: '02', label: '进度查询', detail: '查看接单与打印进度' },
  { code: '03', label: '凭单号取件', detail: '印好后按单号取件' },
]

/** 认证告示上的三行范围读数。三行都对应真实存在的东西：运维者是计院学生
 *  （上面身份块的机读版）、服务范围是校内代打印、进页面时会话尚未建立。
 *  **不写"机密/绝密"一类的分级** —— 这个系统没有分类分级制度，
 *  编一个出来是扮演；学那套版式就够了，密级那一栏留空。 */
const scopeRows = [
  { key: 'OPERATOR', value: '计院学生（课余运维）' },
  { key: 'SCOPE', value: '校园代打印 · 校内' },
  { key: 'SESSION', value: '未建立 · PENDING' },
]

/** 面板底行的同步读数：与页面头部的 SYNC 同一件东西 —— 纸上的表单是静止的，
 *  而这块面板在"接入"这个动作发生之前就该是活的。 */
const clock = useClock()

const loginRules: FormRules = {
  // 登录只用学号（后端也拿 STUDENT_ID_RE 卡一道）。这里不再提「昵称」：
  // 提示文案里写着昵称、后端又不收，用户会先把昵称输一遍才被告知不行。
  identifier: [{ required: true, message: '学号为必填', trigger: ['blur', 'input'] }],
  password: [{ required: true, message: '密码为必填', trigger: ['blur', 'input'] }],
}

/** 注册表单的校验。
 *
 *  ⚠️ **每个字段只挂一条 rule**（不是「required + 格式」两条）。
 *  这是一个实测出来的显示 bug：Naive 的 form-item 反馈区只按一条错误的高度预留，
 *  两条同时亮时后一条会**压在前一条上面** —— 截图里「QQ 号为必填」与
 *  「5-12 位数字 · 不以 0 开头」叠成一团字，密码那格更是三条压在一起。
 *  一屏 6 个字段都这样，用户看到的是一坨红字，既不知道错在哪、也不知道改哪个，
 *  最后反馈出来就是「点了注册没反应」。
 *  所以把「空」与「格式不对」收进同一个 validator，一次只回一句话；
 *  文案仍然取自 validators.ts 那一份（不在这里另抄，改一处就够）。
 */
const registerRules = computed<FormRules>(() => ({
  nickname: [{
    validator: (_rule, value: string) => {
      const text = (value ?? '').trim()
      if (!text) return new Error('昵称为必填')
      if (!NICKNAME_RE.test(text)) return new Error('昵称 2-20 位 · 可含中文、字母、数字、下划线')
      return true
    },
    trigger: ['blur', 'input'],
  }],
  real_name: [{
    validator: (_rule, value: string) => {
      const text = (value ?? '').trim()
      if (!text) return new Error('姓名为必填')
      if (!REALNAME_RE.test(text)) return new Error('姓名 2-20 位 · 中文或字母')
      return true
    },
    trigger: ['blur', 'input'],
  }],
  student_id: [{
    validator: (_rule, value: string) => {
      const text = (value ?? '').trim()
      if (!text) return new Error('学号为必填')
      if (!STUDENT_ID_RE.test(text)) return new Error('学号 4-20 位数字')
      return true
    },
    trigger: ['blur', 'input'],
  }],
  dorm: [{
    validator: (_rule, value: string) => {
      const text = (value ?? '').trim()
      if (!text) return new Error('宿舍为必填')
      if (text.length < 2 || text.length > 50) return new Error('宿舍 2-50 字符 · 写到门牌号')
      return true
    },
    trigger: ['blur', 'input'],
  }],
  qq: [{
    // 文案直接取 qqIssue 的那一句，别在这里另抄一遍：
    // 提示语抄两份时，改一处就会出现「框里说 5-12 位、红字说别的」。
    validator: (_rule, value: string) => {
      const issue = qqIssue(value ?? '')
      return issue ? new Error(issue) : true
    },
    trigger: ['blur', 'input'],
  }],
  contact: [{
    // 这一栏整组选填，所以**没有必填**：QQ 才是必填的那个。
    // 但填了一半要拦住 —— 只选类型不填号码，库里会留下一个说不清是什么的东西。
    validator: (_rule, value: string) => {
      const issue = otherContactIssue(registerForm.contact_type, value ?? '')
      return issue ? new Error(issue) : true
    },
    trigger: ['blur', 'input'],
  }],
  password: [{
    validator: (_rule, value: string) => {
      const text = value ?? ''
      if (!text) return new Error('密码为必填')
      const issue = passwordIssue(text)
      if (issue) return new Error(issue)
      const nickname = registerForm.nickname.trim()
      const studentId = registerForm.student_id.trim()
      if ((nickname && text === nickname) || (studentId && text === studentId)) {
        return new Error('密码不能与昵称或学号相同')
      }
      return true
    },
    trigger: ['blur', 'input'],
  }],
  confirm_password: [{
    validator: (_rule, value: string) => {
      const text = value ?? ''
      if (!text) return new Error('确认密码为必填')
      if (text !== registerForm.password) return new Error('两次密码不一致')
      return true
    },
    trigger: ['blur', 'input'],
  }],
}))

function landingPath(): string {
  // 只在 redirect 与当前角色的界面一致时才采用它。
  // 注意 redirect 参数可能来自守卫内部的重定向（访问 "/" 会先跳到 /upload 再被拦下），
  // 那不是用户的真实目标；管理员照办就会被带到学生端，所以必须按角色过滤。
  const redirect = route.query.redirect
  // `//` 开头的值（/login?redirect=//evil.com）同样满足 startsWith('/')。
  // 现在它出不了站是靠 vue-router 的兜底路由和 URL 构造方式兜着的 ——
  // 合法的站内路径从来不会以 // 开头，在这里就拒掉，不指望下游。
  if (typeof redirect === 'string' && redirect.startsWith('/') && !redirect.startsWith('//')) {
    const isStaffPath = redirect.startsWith('/staff')
    if (isStaffPath === auth.isStaff) return redirect
  }
  return auth.isStaff ? '/staff/orders' : '/upload'
}

async function submitLogin(): Promise<void> {
  // 重入保护。这个函数有三个触发点：表单 submit、密码框 keydown.enter、按钮 click ——
  // 在密码框里敲回车会同时走前两条，于是同一份凭据连发两次登录请求
  // （第二次带着第一次刚换掉的会话，用户看到的是「登录成功、紧接着又被打回去」）。
  if (submitting.value) return
  try {
    await loginRef.value?.validate()
  } catch {
    //    校验没过必须有一句全局的话：红字挂在字段下方，而手机点底部按钮时
    //    那些字段可能全在屏幕外 ——「点了没反应」是最难自查的一种反馈。
    message.warning('学号与密码填好再登录')
    return
  }
  submitting.value = true
  try {
    await auth.login(loginForm.identifier.trim(), loginForm.password)
    const target = landingPath()
    // 登录成功不再走"通用回执"：这一下是整站唯一一次**上电**，
    // 让机器自报一遍（components/BootSequence.vue）比一张成功条更贴这套语言。
    // 自检只演不决策：它在看门狗/减少动效/正常演完三条路径上都会 resolve，
    // 之后照常跳转 —— 它永远不是"能不能进站"的判据。
    if (!prefersReducedMotion.value) {
      await runBootSequence(target)
    }
    await router.replace(target)
  } catch (error) {
    // 跳闸只给**服务端拒绝**这一种失败（凭据错、服务没起来）。
    // 前端校验失败不跳：那不是"机器坏了"，是"东西没填对"，字段下方的红字已经说清。
    tripBreaker(loginCard.value)
    message.error(error instanceof ApiError ? error.message : '登录未完成 · 稍后重试')
  } finally {
    submitting.value = false
  }
}

/** 密码重置成功之后只做四件事：关弹窗、切回登录页签、把学号填进登录框、说一句怎么走。
 *
 *  ⚠️ **绝不自动登录。** 服务端在重置密码时已经让这个账号的所有会话失效 —— 包括当前这个
 *  浏览器的 Cookie，它现在是一张废票。所以「重置成功」不等于「已登录」，
 *  唯一可信的状态是用新密码再走一次 /api/login。若这里偷偷调 auth.login，
 *  用户看到的会是「密码改好了，人却被踢回登录页」，还以为是重置把他搞坏了。
 *
 *  清掉密码框是有意的：那一格里是**旧**密码，留着它，用户一点「登录」就又失败一次。 */
async function onPasswordReset(studentId: string): Promise<void> {
  forgotOpen.value = false
  tab.value = 'login'
  loginForm.identifier = studentId
  loginForm.password = ''
  message.success('密码已重置，用新密码登录')
  await nextTick()
  passwordInput.value?.focus()
}

async function submitRegister(): Promise<void> {
  try {
    await registerRef.value?.validate()
  } catch {
    //    同上：7 个字段的红字可能全在屏幕外，点完按钮像是什么都没发生。
    //    这句话是「注册并登录点了没反应」这类反馈的直接答案。
    message.warning('还有几项没填对 · 看标红的字段')
    //    Naive 的 validate 第二个参数是「过滤哪些字段」，不是滚动选项，
    //    所以滚到第一个错误项要自己做；feedback 行是校验之后才渲染的，
    //    必须等一个 tick 再找。这里查的是**注册这一栏**的 DOM（registerPaneEl），
    //    不是整页第一个红字 —— 登录表单就在隔壁，按整页取会滚到别人那一栏去。
    void nextTick(() => {
      registerPaneEl.value
        ?.querySelector('.n-form-item-feedback__line')
        ?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    })
    return
  }
  submitting.value = true
  try {
    await auth.register({
      nickname: registerForm.nickname.trim(),
      real_name: registerForm.real_name.trim(),
      student_id: registerForm.student_id.trim(),
      dorm: registerForm.dorm.trim(),
      qq: registerForm.qq.trim(),
      contact_type: registerForm.contact_type,
      // 类型空着就必须回 null（整组留空的唯一表达方式）。空串在库里
      // 和「填了个空白」分不开，而已选的类型配空号码后端会直接判 400。
      contact: registerForm.contact_type ? registerForm.contact.trim() : null,
      password: registerForm.password,
      confirm_password: registerForm.confirm_password,
    })
    message.success('账号已创建 · 已登录')
    await router.replace('/upload')
  } catch (error) {
    // 学号不在名单上时后端回 409 + need_audit，意思是「这次不行，但有正经出路」。
    // 坐实这个标记（ApiError.needAudit）而不是比对那句话的意思：
    // 拿中文提示当开关的话，后端改一个标点，这个入口就静默消失了。
    if (error instanceof ApiError && error.needAudit) {
      // 先把被拦下的原因说清楚，否则用户看到的就只是一个没来由的弹窗
      message.warning(error.message)
      auditOpen.value = true
    } else {
      message.error(error instanceof ApiError ? error.message : '注册未完成 · 稍后重试')
    }
  } finally {
    submitting.value = false
  }
}

/** 审核申请弹窗。预填注册表单里的四样东西 —— 用户刚要提交的正是这些，
 *  让他重新输一遍没有道理（尤其学号，输错一位就得等管理员打回来）。
 *
 *  ⚠️ 这里**不能带 QQ 那一段**：申请表单走的是老的「联系方式三选一」
 *  （微信 / QQ / 邮箱，见 AuditRequestDialog 与 utils.validate_contact），
 *  因为它服务的是「名单里根本没有的人」，那种人完全可能只有微信号。
 *  所以只把用户已经选好的那一组带过去；没选就留空、让他自己定 ——
 *  硬塞一个空的 contact_type 会把申请表单的下拉框顶成空白选项。 */
const auditOpen = ref(false)
const auditPrefill = computed(() => ({
  student_id: registerForm.student_id.trim(),
  real_name: registerForm.real_name.trim(),
  ...(registerForm.contact_type
    ? {
        contact_type: registerForm.contact_type as ContactType,
        contact: registerForm.contact.trim(),
      }
    : {}),
}))

onMounted(async () => {
  try {
    const response = await fetch('/hello')
    online.value = response.ok
  } catch {
    online.value = false
  }
})
</script>

<template>
  <!-- 图纸底图：整页那么大，框住四边，内容浮在它上面。
       它是 position:absolute 的，所以这一层容器必须是 relative（下面的 relative 不能删）。 -->
  <BlueprintSheet />
  <!-- 左缘竖排巨字：纸上的「另一层版」。9% 墨，允许与图纸笔画相交（两层都是装饰）。 -->
  <span class="login-rail-ghost hidden xl:block" aria-hidden="true">NEKO PRINT</span>
  <!-- min-h-dvh 而不是 min-h-full：min-h-full 是 min-height:100%，而它的父链上
       （.route-stage）高度是 auto，百分比解析不出结果 —— 实测外壳只有 673px 高、
       内容贴在顶上，下面留一大片空。dvh 直接对视口取高度，不依赖父链，
       且移动端地址栏收放时不会像 vh 那样跳（换场覆盖层用的是同一个单位）。 -->
  <div class="login-shell relative grid min-h-dvh place-items-center overflow-hidden px-4 py-5 sm:px-6 sm:py-8 xl:pt-12 xl:pb-26">
    <!-- **页面内容不参与视差**：跟着指针走的只有装饰件（图纸、左缘巨字），两栏内容是静止的。
         原先两栏各挂了一层 data-parallax（8px / 10px）：它们装着整段文字与表单，
         每帧都要跟着位移重栅格化，鼠标掠过输入框边界时悬停目标还会随位移翻转 ——
         那是站内的红线（见 base.css 里 [data-parallax] 上方那段）。
         内容静止之后，「图从板子底下滑过」这一层纵深并没有丢：看到的只是两者之间的相对位移，
         原先是「内容走 8–10px、图纸走 3–5px」，相差 3–7px；现在只剩图纸自己在走，幅度相当。
         xl 的上下内边距给图纸的上下两条边带留位置（它们挂在内容区的上下缘，见 .login-margin--*）；
         余量按「内容撑满一屏」的那一档算，那一档下图框离内容最近。 -->
    <div class="login-layout relative z-10 grid w-full max-w-[960px] grid-cols-[minmax(0,1fr)] items-center gap-x-10 gap-y-7 lg:grid-cols-[minmax(0,1fr)_440px] lg:gap-x-16 lg:gap-y-0">
      <!-- 图纸的上下两条边带：挂在**内容区**的上缘与下缘，不画在铺满整页的那张图里
           （理由见 BlueprintSheet.vue 顶部）。只在图纸显示的断点出现；纯装饰。 -->
      <svg
        class="login-margin login-margin--top hidden xl:block"
        viewBox="0 0 1008 8"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <!-- 图廓线：点划线，三处刻度指向内容区的左缘、中点、右缘（两端各探出 24px）。 -->
        <g stroke="var(--blueprint-ink-fine)" vector-effect="non-scaling-stroke">
          <path d="M0 .5h1008" stroke-width="0.75" stroke-dasharray="14 5 3 5" />
          <path d="M24 .5v6M504 .5v6M984 .5v6" stroke-width="0.75" />
        </g>
      </svg>
      <svg
        class="login-margin login-margin--bottom hidden xl:block"
        viewBox="0 0 1008 64"
        fill="none"
        aria-hidden="true"
        focusable="false"
      >
        <!-- 下边带：地形剖面（地表线 + 基线 + 高程短尺），挂两个钻孔柱状。
             比例沿用原先画在整页那张图里的那一段，只是改成按内容区的宽度来画。 -->
        <g stroke="var(--blueprint-ink-fine)" stroke-width="0.75" vector-effect="non-scaling-stroke">
          <!-- 剖面点划线（图幅中线）：只走左半幅，右半幅让给钻孔上方的地表起伏 -->
          <path d="M0 1.5h697" stroke-dasharray="12 3 2 3" />
          <!-- 高程短尺：从基线向上的不等长竖刻 -->
          <path d="M56 62v-9M168 62v-15M280 62v-8M392 62v-13M504 62v-9M616 62v-17M728 62v-8M840 62v-11M952 62v-9" />
        </g>
        <!-- 地表线：折线即剖面，起伏刻意不规则 —— 等距正弦读起来是"画的波浪"，不是地形 -->
        <path
          d="M0 34l80-8 99 11 120-22 99 15 100-26 99 20 100-13 99 23 100-11 112 16"
          stroke="var(--blueprint-ink)"
          stroke-width="1.5"
          vector-effect="non-scaling-stroke"
        />
        <!-- 钻孔柱状：顶面接在地表线上（地质剖面的画法），内部一道 / 两道分层 -->
        <g stroke="var(--blueprint-ink)" stroke-width="1" vector-effect="non-scaling-stroke">
          <path d="M344 22h30v40h-30zM344 38h30" />
          <path d="M542 10h30v52h-30zM542 22h30M542 36h30" />
        </g>
        <path d="M0 62h1008" stroke="var(--blueprint-ink)" stroke-width="2" vector-effect="non-scaling-stroke" />
      </svg>
      <!-- 桌面左栏保持原来的**核验告示**（实验/临床设备那套语汇）：一枚目镜（同心环 +
           准星 + 六边形）、一行密级铭牌、三条读数列、底部斜切色带与刻度尺。
           与右侧"凭据核验"面板是同一件事的两半：左边说明这是哪里、能拿到什么，
           右边才是那道闸门。手机使用上方独立的取件联构图。

           配色上这里刻意让**青色当主角**（--secondary），黄色留给"动作"（登录按钮）。
           这是全站唯一一处这样分工的地方，理由写在面板顶部：认证这件事本身是
           "仪器在读数"，不是"按钮在喊"；而一旦进入业务区，动作仍然只有一种颜色。 -->
      <!-- 手机首屏是一张独立的「校园取件联」，不是桌面核验告示的缩略版。
           品牌 / 主标题 / 主按钮先构成第一视觉三角，三步流程与学生自建说明沿纸面向下展开；
           桌面仍使用下面原来的双栏，二者只共享事实文案与切换动作。 -->
      <section
        v-if="mobileIntro"
        class="login-mobile-intro login-mobile-enter lg:hidden"
        aria-labelledby="mobile-login-title"
      >
        <header class="login-mobile-masthead">
          <span class="login-mobile-brand">
            <span class="login-mobile-brand__mark" aria-hidden="true">
              <Printer :size="23" :stroke-width="1.7" />
            </span>
            <span class="login-mobile-brand__name">
              <strong>猫娘打印服务</strong>
              <span>NEKO PRINT</span>
            </span>
          </span>
          <span class="login-mobile-edition" aria-hidden="true">SERVICE<br />NO. 00</span>
        </header>

        <div class="login-mobile-hero">
          <div class="login-mobile-hero__copy">
            <p class="login-mobile-kicker">
              <span>校园代打印</span>
              <span aria-hidden="true">CAMPUS PRINT / 00</span>
            </p>
            <h1 id="mobile-login-title" ref="introHeading" tabindex="-1" class="login-mobile-title">
              资料发来<br /><span>下课取走</span>
            </h1>
          </div>

          <!-- 静态印刷机线稿：琥珀只落在出纸，青色只做套准标记。
               图形占自己的网格列，不压标题，也不拦截触摸。 -->
          <svg
            class="login-mobile-printer"
            viewBox="0 0 112 140"
            fill="none"
            aria-hidden="true"
            focusable="false"
          >
            <g stroke="var(--foreground)" stroke-width="1.5" vector-effect="non-scaling-stroke">
              <path d="M30 9h52v45H30z" />
              <path d="M38 20h36M38 28h27M38 36h32" opacity="0.42" />
              <path d="M13 50h86v58H13z" fill="var(--surface-overlay)" />
              <path d="M13 66h86M25 83h62v45H25z" />
              <path d="M25 83l8-9h46l8 9" />
            </g>
            <path d="M31 90h50v32H31z" fill="var(--primary)" />
            <g stroke="var(--foreground)" stroke-width="1.2" vector-effect="non-scaling-stroke">
              <path d="M39 99h34M39 106h25" />
            </g>
            <circle cx="85" cy="59" r="3" fill="var(--secondary)" />
            <g stroke="var(--secondary)" stroke-width="1.5" vector-effect="non-scaling-stroke">
              <path d="M5 42V29h13M99 29h8v13M5 116v13h13M99 129h8v-13" />
            </g>
            <path d="M45 115h22" stroke="var(--foreground)" stroke-width="2" />
          </svg>
        </div>

        <p class="login-mobile-summary">
          上传文件，在线查看进度；印好后凭单号取件。<br />让打印这件事，少占一点课余时间。
        </p>
        <p class="login-mobile-greeting">{{ greeting[0] }}{{ greeting[1] }}</p>

        <button type="button" class="login-mobile-cta" @click="showMobileForm">
          <span>登录 / 注册</span>
          <ArrowRight :size="23" :stroke-width="1.8" aria-hidden="true" />
        </button>
        <p class="login-mobile-cta-note">已有账号直接登录 · 新同学注册后即可下单</p>

        <section class="login-mobile-flow" aria-labelledby="mobile-flow-title">
          <div class="login-mobile-section-head">
            <h2 id="mobile-flow-title">三步拿到印件</h2>
            <span aria-hidden="true">PROCESS / 01—03</span>
          </div>
          <ol>
            <li v-for="item in flowRows" :key="item.code">
              <span class="login-mobile-flow__code">{{ item.code }}</span>
              <span class="login-mobile-flow__text">
                <strong>{{ item.label }}</strong>
                <span>{{ item.detail }}</span>
              </span>
            </li>
          </ol>
        </section>
        <!-- 学生自建说明、分享入口与收尾的刻度不在这一屏里：它们在下面那块共用的页脚里
             （手机首屏与手机表单用的是同一块，位置与观感跟原来一样）。 -->
      </section>

      <!-- 左栏在桌面上占满两行：第二行是右栏下面的页脚，左栏相对「表单 + 页脚」整体居中。 -->
      <section class="hidden lg:block lg:row-span-2">
        <div
          class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b pb-1.5"
          style="border-color: var(--border)"
        >
          <!-- 机读段走 .readout（等宽、大字距、12px），汉字那一段走中文标签：
               .readout 的字距是按拉丁字母定的，套在汉字上会把字拉散，12px 也低于中文小标签的下限。 -->
          <span class="flex flex-wrap items-baseline gap-x-2">
            <span class="readout">NEKO PRINT //</span>
            <span class="tech-label tech-label--cn text-xs text-ink-3">校园代打印服务站</span>
          </span>
          <span class="readout">REV 2.006 / HFUT-CS</span>
        </div>

        <div class="mt-5">
          <!-- 眉题：黑块编号 + 方括号机读段（与页头同一语汇）。登录页是全站的 00 号闸机。 -->
          <span class="title-eyebrow">
            <span class="title-eyebrow__code">00</span>
            <span> // [GATE]</span>
          </span>
          <!-- 品牌行：随机问候（猫娘语气，以「喵」收尾），每次刷新抽一条。
               两行，断行是语义的：前段独占一行，猫叫收尾占第二行 ——
               原先整句交给宽度硬折，折出来的是「讲义错题论 / 文，都印喵」这种把词拆开的断法。
               前段墨色、猫叫古铜，与页头巨题同一签名。

               字号取 4xl：左栏一行放得下九个字宽，池子里前段最长就是九个字宽。
               原先的 5xl 一行只放得下六个字，前段必然要折，而折在哪里由宽度说了算。

               第二行除了猫叫还载着那句服务流程。它原先单独占标题下面一行，而琥珀梁是与第一行
               等宽的：第二行只有一两个字，梁的右半边是空的。现在这一行有内容，梁托得住。 -->
          <div class="login-title font-heading text-4xl leading-[1.1] font-bold tracking-[-0.04em]">
            <!-- 标点之后的 <wbr> 是一道保险：哪天有人加了比一栏更长的前段，它折在标点后，
                 而不是把词拆开（样式里另有一条不许它在字与字之间折）。 -->
            <p class="login-title__front m-0">
              <span v-if="greetingSolo" style="color: var(--accent-text)">{{ greeting[0] }}{{ greeting[1] }}</span>
              <template v-else>
                <template v-for="(part, index) in greetingFrontParts" :key="index">
                  {{ part }}<wbr v-if="index < greetingFrontParts.length - 1" />
                </template>
              </template>
            </p>
            <!-- 第二行：琥珀梁垫底，猫叫与服务流程都骑在梁上（z-10 把字抬到梁上）。
                 梁挂在**这一行**上，随这一行的宽度走；厚度由样式给（登录页这一道比页头的厚）。 -->
            <p class="login-title__signoff relative m-0 flex items-end gap-5">
              <span class="title-beam" aria-hidden="true" />
              <span v-if="!greetingSolo" class="relative z-10" style="color: var(--accent-text)">{{ greeting[1] }}</span>
              <span class="login-title__lead relative z-10" :class="greetingSolo && 'login-title__lead--solo'">
                上传文件 → 接单打印 → 凭单号取件
              </span>
            </p>
          </div>
        </div>

        <!-- 这个站是谁在跑：学生自建这件事要说在明处 —— 它不是官方服务，
             也不该让人误以为是官方服务。淡琥珀面 + 古铜框 + 竖标，与站内其它「要你知道一件事」
             的提示同一语法；最后一行是唯一的「请求」：帮忙宣传。
             这是桌面上唯一一处说这件事的地方：下面那块页脚里的同一条说明只在左栏不可见时出现。 -->
        <div
          class="mt-4 flex max-w-md items-center gap-3 border px-4 py-2.5 sm:mt-5"
          style="border-color: var(--accent-text); background-color: var(--accent-tint-soft-solid)"
        >
          <span class="h-11 w-[2px] shrink-0" style="background: var(--accent)" aria-hidden="true" />
          <div class="min-w-0 leading-snug">
            <p class="text-sm font-bold text-ink-1">
              合肥工业大学 · 计院学生自行搭建的代打印服务站
            </p>
            <p class="mt-0.5 text-xs text-ink-3">
              课余时间搭建与运维 · 非学校官方服务
            </p>
            <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-bold" style="color: var(--accent-text)">
              <span>觉得好用，欢迎告诉身边的同学 —— 帮忙宣传就是最大的支持</span>
              <!-- 文案是汉字，字号取 13px 的那一档（text-xs）：12px 是纯拉丁小字的下限，汉字不走那一档。 -->
              <button
                type="button"
                class="tnum border px-1.5 py-0.5 text-xs font-bold transition-colors duration-[var(--motion-dur-fast)]"
                :style="copiedLink
                  ? 'color: var(--secondary-foreground); background: var(--secondary); border-color: var(--secondary)'
                  : 'color: var(--accent-foreground); background: var(--accent); border-color: var(--accent)'"
                aria-live="polite"
                @click="copySiteLink"
              >
                {{ copiedLink ? '已复制' : '复制链接' }}
              </button>
            </p>
          </div>
        </div>

        <!-- 三条流程说明用**字段行**排（等宽标签 + 点线引导），而不是三个格子：
             它是"这份服务的规格表"，不是三块卖点卡片 —— 页面里的信息越像记录，
             越不像广告。 -->
        <div class="mt-4 grid max-w-md sm:mt-5 gap-2.5">
          <span v-for="item in flowRows" :key="item.code" class="field">
            <span class="field__k">{{ item.code }}</span>
            <span class="field__lead" />
            <span class="field__v">{{ item.label }}</span>
          </span>
        </div>

        <!-- 核验范围读数：这三行说的是"这道闸门后面是什么"，用的都是真话 ——
             本页只开放普通用户权限（页面底部也写着同一件事），这里是同一信息的
             机读版本。**刻意不写"机密/绝密"分级**：这个系统没有分级制度，
             编一个出来是扮演，不是设计；学它的版式就够了，密级那一栏留空。 -->
        <div class="mt-4 grid max-w-md sm:mt-5 gap-2.5 border-t pt-3.5" style="border-color: var(--border)">
          <span v-for="row in scopeRows" :key="row.key" class="field">
            <span class="field__k">{{ row.key }}</span>
            <span class="field__lead" />
            <span class="field__v">{{ row.value }}</span>
          </span>
        </div>

        <!-- 收尾：斜切色带 + 刻度尺 + 大号读数。告示底部那一排印刷标记。 -->
        <div class="mt-4 flex items-end gap-5 sm:mt-6" aria-hidden="true">
          <span class="decor-band h-10 w-36 shrink-0" />
          <span class="ticks mb-1 flex-1" />
        </div>
        <!-- 只写名字，不写营业时间或取件点：那些是管理员在公告里维护的内容，
             写死在海报上就等于抄了一份会过期的副本。 -->
        <p class="readout-lg mt-3">NEKO PRINT SERVICE / HFUT</p>
      </section>

      <div
        class="login-mobile-form w-full"
        :class="mobileIntro ? 'hidden lg:block' : 'block login-mobile-enter'"
      >
      <div class="login-form-header mb-5 flex items-center justify-between gap-3">
        <span class="flex items-center gap-2.5">
          <span
            class="grid size-9 place-items-center border"
            style="
              background-color: var(--accent-tint-soft-solid);
              border-color: var(--accent-text);
              color: var(--accent-text);
            "
            aria-hidden="true"
          >
            <Printer :size="18" />
          </span>
          <span class="flex flex-col leading-none">
            <span class="font-heading text-base font-bold">猫娘打印服务</span>
            <span class="tech-label mt-0.5 text-ink-3 text-2xs">Neko Print</span>
          </span>
        </span>
        <button
          type="button"
          class="inline-flex min-h-11 shrink-0 items-center gap-1.5 px-2 text-xs font-bold text-ink-3 underline decoration-dotted underline-offset-4 hover:text-ink-2 lg:hidden"
          @click="showMobileIntro"
        >
          <ArrowLeft :size="14" />
          服务介绍
        </button>
      </div>

      <!-- 表单面板做成一块**凭据核验终端**：顶部铭牌行（编号 + 服务状态）、
           一条"需要授权"的斜纹提示带、中部表单、底部状态行（会话灯 + 同步时钟 + 光标）。
           三行的存在理由不是装饰 —— 登录页是唯一一个"什么都还没发生"的页面，
           它需要自己说明"这块屏在跑、服务在、你接下来要做的是核验身份"。

           配色分工（全站唯一一处）：这里让青色主导（仪器/核验语汇），
           黄色只留给**动作**（登录按钮、强调数）。进到业务区仍然只有一种强调色，
           所以这条分工不会渗出去。 -->
      <!-- 这一层不挂视差：里面是整张表单（见最外层 .login-shell 上方的注释）。
           relative 不能省：琥珀衬板是绝对定位的，要以它为包含块。 -->
      <div class="relative min-w-0">
        <!-- 琥珀衬板：卡的「另一版」，旋转 1.8° 错开（叠印感）。纯装饰。 -->
        <span class="login-card__sheet" aria-hidden="true" />
        <div
          ref="loginCard"
          class="panel login-card relative"
          :class="breakerTripped && 'trip trip--on'"
        >
        <div
          class="flex items-center justify-between gap-3 border-b px-5 py-2"
          style="border-color: var(--border)"
        >
          <!-- 编号是机读段、名字是汉字：分两个标签（理由见左栏顶上那一行）。 -->
          <span class="flex items-baseline gap-2">
            <span class="readout">00 //</span>
            <span class="tech-label tech-label--cn text-xs text-ink-3">凭据核验</span>
          </span>
          <!-- 服务状态：直接打后端的 /hello，让用户一眼看出是不是服务没起来。
               它属于铭牌行：这是"终端"自己的状态，不是表单的一部分。 -->
          <span
            class="tech-label inline-flex items-center gap-1.5 px-2 py-0.5 tech-label--cn text-xs"
            :style="{
              color: online === false ? 'var(--err)' : 'var(--secondary)',
              backgroundColor: online === false ? 'var(--err-bg)' : 'var(--role-user-bg)',
            }"
          >
            <component
              :is="online === null ? Loader2 : online ? CircleCheck : CircleAlert"
              :size="12"
              :class="online === null && 'animate-spin'"
            />
            {{ online === null ? '正在连接' : online ? '服务在线' : '服务不可用' }}
          </span>
        </div>

        <!-- 授权提示带：斜纹只占 5px 窄条，文字用 padding 让开 ——
             这一条是整页唯一"有攻击性"的记号，它标的是"这里是一道闸门"。
             文案只说真实的事：本页需要凭据，未通过核验就进不去后面的页面。 -->
        <div
          class="hazard-left flex items-center gap-2 border-b py-1.5 pr-5 pl-5"
          style="border-color: var(--border)"
        >
          <span class="readout">AUTHORIZATION REQUIRED</span>
          <span class="tech-label tech-label--cn text-xs text-ink-3 ml-auto hidden sm:inline">核验通过后进入</span>
        </div>

        <div class="p-5 sm:p-6">
        <h1 ref="formHeading" tabindex="-1" class="login-form-title font-heading text-2xl leading-tight font-bold">
          {{ tab === 'login' ? '登录账号' : '注册账号' }}
        </h1>
        <p class="mt-1.5 mb-5 text-sm text-ink-3">
          {{
            tab === 'login'
              ? '用学号登录 · 提交文件后凭单号取件。'
              : '注册后即可下单 · 名单外学号可提交审核申请。'
          }}
        </p>

        <NTabs v-model:value="tab" type="line" animated>
          <NTabPane name="login" tab="登录">
            <NForm
              ref="loginRef"
              :model="loginForm"
              :rules="loginRules"
              label-placement="top"
              :show-require-mark="false"
              @submit.prevent="submitLogin"
            >
              <NFormItem label="学号" path="identifier">
                <NInput
                  v-model:value="loginForm.identifier"
                  placeholder="4-20 位数字"
                  autocomplete="username"
                  :input-props="{ autocapitalize: 'off', autocorrect: 'off' }"
                />
              </NFormItem>
              <NFormItem label="密码" path="password">
                <NInput
                  ref="passwordInput"
                  v-model:value="loginForm.password"
                  type="password"
                  show-password-on="click"
                  placeholder="登录密码"
                  autocomplete="current-password"
                  @keydown.enter="submitLogin"
                />
              </NFormItem>
              <!-- 「忘记密码」贴着密码框下方、右对齐、小字：
                   它属于**密码这一栏的补救路径**，所以物理上就挨着密码框；
                   放到「登录」按钮下面会和页脚那条「名单外学号 · 申请人工审核」并列成两个页脚选项，
                   还会把视线从主按钮上拽走。右对齐是为了让「输入框 → 主按钮」这条竖线不被打断。
                   NFormItem 自带下边距，-mt-2 把这条小字往上收一点，免得它悬在两栏中间。 -->
              <div class="-mt-2 mb-2 flex justify-end">
                <button
                  type="button"
                  class="login-form-recovery text-xs text-ink-3 underline decoration-dotted underline-offset-2 hover:text-ink-2"
                  @click="forgotOpen = true"
                >
                  忘记密码？
                </button>
              </div>
              <NButton
                type="primary"
                block
                size="large"
                :loading="submitting"
                class="mt-1 !font-bold"
                @click="submitLogin"
              >
                登录
                <template #icon><ArrowRight :size="16" /></template>
              </NButton>
            </NForm>
          </NTabPane>

          <NTabPane name="register" tab="注册">
            <div ref="registerPaneEl">
            <NForm
              ref="registerRef"
              :model="registerForm"
              :rules="registerRules"
              label-placement="top"
              :show-require-mark="false"
              @submit.prevent="submitRegister"
            >
              <div class="grid gap-x-3 gap-y-1 sm:grid-cols-2">
                <NFormItem label="昵称" path="nickname">
                  <NInput v-model:value="registerForm.nickname" placeholder="显示名 · 2-20 位" />
                </NFormItem>
                <NFormItem label="姓名" path="real_name">
                  <NInput v-model:value="registerForm.real_name" placeholder="真实姓名" />
                </NFormItem>
                <NFormItem label="学号" path="student_id">
                  <NInput v-model:value="registerForm.student_id" placeholder="4-20 位数字" />
                </NFormItem>
                <NFormItem label="宿舍位置" path="dorm">
                  <NInput v-model:value="registerForm.dorm" placeholder="例：3 号楼 502" />
                </NFormItem>
              </div>

              <!-- QQ 号单列、必填、放在联系方式上面：取件提醒是发邮件到
                   <QQ号>@qq.com，缺了它这个账号一条通知都收不到。
                   所以它跟「姓名 / 学号」是一个级别的东西，不该混在选填的那一组里。 -->
              <NFormItem label="QQ 号（取件提醒用）" path="qq">
                <!-- 提示语放在**表单项内部**，不要用 -mt-3 的负边距贴到外面去：
                     负边距把它的位置钉死了，而校验失败时 form-item 会长出一行红字，
                     两者就叠在一起（截图里「QQ 号为必填」压在「取件提醒发往…」上）。
                     放进 blank 里之后，红字在提示下方自然展开。 -->
                <div class="w-full">
                  <NInput
                    v-model:value="registerForm.qq"
                    :maxlength="12"
                    placeholder="5-12 位数字 · 不以 0 开头"
                  />
                  <p class="mt-1 text-xs text-ink-3">
                    取件提醒发往这个 QQ 邮箱 · 微信号推不出邮箱地址，不能替代。
                  </p>
                </div>
              </NFormItem>

              <NFormItem label="其他联系方式（选填）" path="contact">
                <div class="w-full">
                <div class="flex w-full gap-2">
                  <!-- 可以清空回「不填」：这一组整组选填，没有退路的必选下拉
                       会让「只留 QQ」变成存不进来的状态。 -->
                  <NSelect
                    v-model:value="registerForm.contact_type"
                    :options="contactOptions"
                    class="!w-[112px] shrink-0"
                    clearable
                    placeholder="不填"
                    :consistent-menu-width="false"
                  />
                  <NInput
                    v-model:value="registerForm.contact"
                    :disabled="!registerForm.contact_type"
                    :placeholder="
                      registerForm.contact_type
                        ? OTHER_CONTACT_PLACEHOLDER[registerForm.contact_type]
                        : '先选类型 · 或留空'
                    "
                    class="min-w-0 flex-1"
                  />
                </div>
                  <!-- 同 QQ 那一栏：提示放在表单项内部，别用负边距贴到外面。 -->
                  <p class="mt-1 text-xs text-ink-3">
                    <template v-if="registerForm.contact_type">
                      {{ OTHER_CONTACT_HINT[registerForm.contact_type] }}
                    </template>
                    <template v-else>微信 / 邮箱为备用线索 · 可留空；QQ 号为必填。</template>
                  </p>
                </div>
              </NFormItem>

              <div class="grid gap-x-3 gap-y-1 sm:grid-cols-2">
                <NFormItem label="密码" path="password">
                  <NInput
                    v-model:value="registerForm.password"
                    type="password"
                    show-password-on="click"
                    placeholder="8-64 位 · 需同时含字母与数字"
                    autocomplete="new-password"
                  />
                </NFormItem>
                <NFormItem label="确认密码" path="confirm_password">
                  <NInput
                    v-model:value="registerForm.confirm_password"
                    type="password"
                    show-password-on="click"
                    placeholder="再次输入"
                    autocomplete="new-password"
                    @keydown.enter="submitRegister"
                  />
                </NFormItem>
              </div>

              <NButton
                type="primary"
                block
                size="large"
                :loading="submitting"
                class="!font-bold"
                @click="submitRegister"
              >
                注册并登录
              </NButton>

              <!-- 卡住的时候找谁：站长 QQ。
                   放在按钮**下面**而不是页面顶部 —— 人是在「点了没反应」的那一刻
                   才需要它的，而那一刻他的视线就在按钮上。
                   整块用淡琥珀面 + 古铜框 + 一条竖标，和页面里其它「要你做点什么」
                   的提示同一语法；QQ 号本身是实心黄块（全页最亮的东西之一），
                   点一下复制 —— 不挂 mqqwpa:// 那种「桌面点了没反应」的协议。 -->
              <!-- 窄屏放不下「图标 + 两行字 + 按钮」时，按钮整颗换到下一行（flex-wrap）。
                   为此文字栏有一个下限宽度：第一行十二个字连字距排成一行约 160px，这里取 164px。
                   没有下限的话它会先被压扁 —— 按字宽算，390 宽下只剩约 141px，第一行折出只有一个字的第二行
                   （「……直接找站 / 长」）。下限写像素而不写 em：这一层的字号是从外面继承来的，em 不等于那行字的字宽。
                   这一块的三行字都是汉字，所以都是 13px（text-xs），不走 12px 那一档。 -->
              <div
                class="mt-3 flex flex-wrap items-center gap-2.5 border px-3 py-2"
                style="border-color: var(--accent-text); background-color: var(--accent-tint-soft-solid)"
              >
                <span
                  class="h-7 w-[2px] shrink-0"
                  style="background: var(--accent)"
                  aria-hidden="true"
                />
                <MessageCircle :size="16" class="shrink-0" style="color: var(--secondary)" />
                <div class="min-w-[164px] flex-1 leading-tight">
                  <p class="text-xs font-bold tracking-wide text-ink-2">
                    注册遇到问题？直接找站长
                  </p>
                  <!-- 第一次写的是「学号不在名单 · 账号被拦 · 收不到提醒」，
                       430px 下折成两行、最后只剩一个「醒」字。文案收到 12 个字，
                       窄屏也能一行放下；多出来的情况本来也归「直接找站长」。 -->
                  <p class="mt-0.5 line-clamp-2 text-xs leading-snug text-ink-3">
                    学号不在名单 · 收不到提醒
                  </p>
                </div>
                <button
                  type="button"
                  class="login-qq-copy tnum shrink-0 border px-2 py-1 text-xs font-bold transition-colors duration-[var(--motion-dur-fast)]"
                  :style="copiedQq
                    ? 'color: var(--secondary-foreground); background: var(--secondary); border-color: var(--secondary)'
                    : 'color: var(--accent-foreground); background: var(--accent); border-color: var(--accent)'"
                  :title="`点击复制 QQ 号 ${ADMIN_QQ}`"
                  aria-live="polite"
                  @click="copyAdminQq"
                >
                  {{ copiedQq ? '已复制' : `QQ ${ADMIN_QQ}` }}
                </button>
              </div>
            </NForm>
            </div>
          </NTabPane>
        </NTabs>
        </div>

        <!-- 面板底行：一只会话灯 + 同步时钟 + 页码范围读数。
             登录页没有页面头部，这一行就是"这块屏在跑"的唯一证据。 -->
        <div
          class="login-card__statusbar flex items-center gap-3 border-t px-5 py-2"
          style="border-color: var(--border)"
          aria-hidden="true"
        >
          <span class="flex shrink-0 items-center gap-1.5">
            <span class="status-led" />
            <span class="readout">SESSION —</span>
          </span>
          <span class="ticks min-w-8 flex-1" />
          <span class="readout shrink-0">SYNC {{ clock || '--:--:--' }}</span>
          <span class="caret" />
        </div>
        </div>
      </div>
      </div>

      <!-- 页脚块：登录页的三种状态（手机首屏、手机表单、桌面右栏）共用这一块，
           哪几行出现由断点与当前状态决定 —— 理由见样式里的 .login-colophon。
           · 学生自建说明与分享入口：左栏（桌面）不可见时才出现。桌面上左栏已经有一块身份提示，
             那里再说一遍就是同一句话说两遍；而窄屏看不到左栏，这两样必须在这里。
           · 开通规则与「名单外学号」入口：表单在场时才有意义，所以手机首屏不出现。
           relative z-10 不能省：卡的琥珀衬板是绝对定位的，画在不定位的流内文字之上；
           页脚与它万一相叠，被盖掉一截的不该是字。 -->
      <footer class="login-colophon relative z-10 lg:col-start-2 lg:mt-10">
        <aside class="login-mobile-student-note lg:hidden">
          <span class="login-mobile-student-note__label">STUDENT RUN</span>
          <p>
            <strong>学生自行搭建，非学校官方。</strong>
            合工大计院学生利用课余时间搭建与运维。
          </p>
        </aside>

        <button
          type="button"
          class="login-mobile-share lg:hidden"
          aria-live="polite"
          @click="copySiteLink"
        >
          <span>{{ copiedLink ? '链接已复制，可以发给同学了' : '觉得好用？复制链接告诉身边的同学' }}</span>
          <ArrowRight :size="16" aria-hidden="true" />
        </button>

        <div class="login-colophon__notes mt-5 lg:mt-0" :class="mobileIntro ? 'hidden lg:flex' : 'flex'">
          <p class="login-colophon__note">管理员账号由管理端开通，注册一律为普通用户。</p>
          <button type="button" class="login-colophon__action" @click="auditOpen = true">
            名单外学号 · 申请人工审核
            <ArrowRight :size="14" aria-hidden="true" />
          </button>
        </div>

        <div class="login-mobile-colophon lg:hidden" aria-hidden="true">
          <span class="ticks" />
          <span>NEKO PRINT / HFUT-CS</span>
        </div>
      </footer>
    </div>
  </div>

  <AuditRequestDialog v-model:show="auditOpen" :prefill="auditPrefill" />

  <!-- 开机自检：只在登录成功、跳转之前出现一次（见 runBootSequence 的注释）。
       它自己 Teleport 到 body，所以放在这里不会影响登录页的布局与层叠。 -->
  <BootSequence v-if="bootActive" :target="bootTarget" @done="finishBoot" />

  <!-- 找回密码：两步（学号 → 验证码 + 新密码）。把登录框里已填的学号带进去 ——
       会点这个入口的人，通常已经先在学号栏里输好了。成功回调用的是 onPasswordReset。 -->
  <ForgotPasswordDialog
    v-model:show="forgotOpen"
    :prefill="loginForm.identifier"
    @success="onPasswordReset"
  />

  <!-- 登录页也放一份，但 **guest**：这里没有账号可记，关掉只对本次会话有效
       （注册页与它同在一屏）。引导的目的正是把还没用机器人下单的人拉过去，
       对陌生人"永久关掉"没意义。 -->
  <BotHintCard guest />
</template>
