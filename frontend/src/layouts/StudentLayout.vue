<script setup lang="ts">
/** 学生端布局：手机优先 —— 顶部栏 + 内容区 + 底部标签栏，宽屏时标签栏挪到顶部。 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ClipboardList, LayoutDashboard, MessageSquare, TrendingUp, Upload } from '@lucide/vue'
import { NAlert } from 'naive-ui'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import DecorStrip from '@/components/DecorStrip.vue'
import MainChrome from '@/components/MainChrome.vue'
import AnnouncementBar from '@/components/AnnouncementBar.vue'
import BrandMark from '@/components/BrandMark.vue'
import BotHintCard from '@/components/BotHintCard.vue'
import RouteTransition from '@/components/RouteTransition.vue'
import UserMenu from '@/components/UserMenu.vue'
import { useAnnouncementStore } from '@/stores/announcement'
import { useAuthStore } from '@/stores/auth'
import { useNavSlider } from '@/composables/motion'
import { lotteryApi } from '@/api/endpoints'
import type { LotteryHint } from '@/api/types'

const route = useRoute()
const auth = useAuthStore()
const announcement = useAnnouncementStore()
const qqReminderDismissed = ref(false)

const needsQq = computed(
  () => auth.ready && auth.isLoggedIn && !!auth.user && !auth.user.qq?.trim(),
)

function qqReminderKey(userId: number): string {
  return `pod.missing-qq.${userId}`
}

function syncQqReminder(): void {
  const userId = auth.user?.id
  if (!userId) {
    qqReminderDismissed.value = false
    return
  }
  try {
    qqReminderDismissed.value = sessionStorage.getItem(qqReminderKey(userId)) === '1'
  } catch {
    // 隐私模式禁用 sessionStorage 时，提醒仍应正常显示。
    qqReminderDismissed.value = false
  }
}

function dismissQqReminder(): void {
  const userId = auth.user?.id
  if (userId) {
    try {
      sessionStorage.setItem(qqReminderKey(userId), '1')
    } catch {
      // 存储不可用时只在当前渲染周期内关闭，不影响资料保存。
    }
  }
  qqReminderDismissed.value = true
}

const showQqReminder = computed(
  () =>
    needsQq.value &&
    !qqReminderDismissed.value &&
    // 设置页自己有这条提醒（就贴在 QQ 号输入框上面），全站这条在那页是重复的第二遍。
    route.path !== '/settings',
)

const navItems = computed(() => [
  { to: '/upload', label: '下单打印', icon: Upload },
  { to: '/my-orders', label: '我的订单', icon: ClipboardList },
  // 「服务数据」排在中间：它是「看看大家的」那一类，跟两头的「我的」和「管理」分开
  { to: '/board', label: '服务数据', icon: TrendingUp },
  { to: '/tickets', label: '问题反馈', icon: MessageSquare },
  // 管理员也会走到学生端（比如自己下单测试），给他们一条回控制台的入口
  ...(auth.isStaff ? [{ to: '/staff/orders', label: '管理控制台', icon: LayoutDashboard }] : []),
])

const currentPath = computed(() => route.path)

/** 两套导航各自量自己的滑块；同一时刻只显示一套。 */
const topNav = ref<HTMLElement | null>(null)
const tabBar = ref<HTMLElement | null>(null)
useNavSlider(topNav, () => currentPath.value, { vertical: false })
useNavSlider(tabBar, () => currentPath.value, { vertical: false })

/** 顶栏不是按设备名切换，而是按品牌、实际栏目、抽奖徽标与账号区的真实宽度切换。
 * 空间不足时顶部导航仍保留一份不可见的测量布局，scrollWidth 因而始终可读；
 * 它自身 overflow:hidden，不会把页面撑出横向滚动。 */
const headerRow = ref<HTMLElement | null>(null)
const headerActions = ref<HTMLElement | null>(null)
const showTopNav = ref(false)
let fitObserver: ResizeObserver | undefined

function fitNavigation(): void {
  const row = headerRow.value
  const nav = topNav.value
  const actions = headerActions.value
  if (!row || !nav || !actions) return
  const brand = row.querySelector<HTMLElement>(':scope > a[href="/"]')
  const lottery = row.querySelector<HTMLElement>(':scope > a[href="/lottery"]')
  const fixedItems = [brand, lottery, actions].filter((el): el is HTMLElement => el !== null)
  const rowStyle = getComputedStyle(row)
  const gap = Number.parseFloat(rowStyle.columnGap) || 0
  const navMargin = Number.parseFloat(getComputedStyle(nav).marginLeft) || 0
  const fixedWidth = fixedItems.reduce((sum, el) => sum + el.getBoundingClientRect().width, 0)
  const required = fixedWidth + nav.scrollWidth + navMargin + gap * fixedItems.length
  const available = row.clientWidth
    - (Number.parseFloat(rowStyle.paddingLeft) || 0)
    - (Number.parseFloat(rowStyle.paddingRight) || 0)
  showTopNav.value = required <= available
  if (brand) fitObserver?.observe(brand)
  if (lottery) fitObserver?.observe(lottery)
}

onBeforeUnmount(() => fitObserver?.disconnect())

/** 页码读数：`P.02/05`。它是**导航序号**，不是虚构的文档页码 ——
 *  学生端这一栏就是终端里的五个视图，读数说的是"你在第几个"。
 *  当前路径不在导航里时给 `--/--`（比如从别处落到某个学生路由），
 *  不猜一个数字出来。 */
const pageNo = computed(() => {
  const index = navItems.value.findIndex((item) => item.to === currentPath.value)
  if (index < 0) return '--/--'
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${pad(index + 1)}/${pad(navItems.value.length)}`
})

// 缺 QQ 号的提醒（main 带过来的）：账号一换就重算一次。
watch(() => auth.user?.id, syncQqReminder, { immediate: true })

// 抽奖徽标：挂载时查一次、每次换页轻刷一次（接口只有一条小查询，
// 见 routes/lottery.py 的 api_lottery_hint —— 别在这里加重它）。
const lotteryHint = ref<LotteryHint | null>(null)

async function loadLotteryHint(): Promise<void> {
  if (!auth.isLoggedIn) {
    lotteryHint.value = null
    return
  }
  try {
    lotteryHint.value = await lotteryApi.hint()
  } catch {
    // 徽标是锦上添花：拉不到就当没有，不打断导航。
    lotteryHint.value = null
  }
}

watch(() => route.path, loadLotteryHint)
watch([navItems, lotteryHint], () => { void nextTick(fitNavigation) })
onMounted(() => {
  if (typeof ResizeObserver !== 'undefined') {
    fitObserver = new ResizeObserver(fitNavigation)
    if (headerRow.value) fitObserver.observe(headerRow.value)
    if (topNav.value) fitObserver.observe(topNav.value)
    if (headerActions.value) fitObserver.observe(headerActions.value)
  }
  fitNavigation()
  void document.fonts?.ready.then(fitNavigation)
  void announcement.load()
  void loadLotteryHint()
})
</script>

<template>
  <!-- 安全区：viewport-fit=cover 之下页面会铺到刘海/圆角/home 指示条底下，
       所以顶部与左右两边的内边距交给环境变量。底部标签栏那条在它自己身上。
       data-shell：只有这一端的窄屏有固定底栏，所以「页面底下那一角要留给谁」是按外壳
       分的（见 base.css 的 .watermark）。 -->
  <div
    class="flex min-h-full flex-col"
    data-shell="student"
    style="
      padding-left: env(safe-area-inset-left);
      padding-right: env(safe-area-inset-right);
    "
  >
    <header
      class="sticky top-0 z-20 border-b"
      style="
        background-color: color-mix(in srgb, var(--background) 96%, transparent);
        border-color: var(--border);
        padding-top: env(safe-area-inset-top);
      "
    >
      <div ref="headerRow" class="mx-auto flex h-14 max-w-6xl items-center gap-3 px-3 sm:h-16 sm:px-5">
        <BrandMark />
        <!-- 抽奖徽标：有在架活动才出现（hint.active 由服务端说了算，见 lotteryApi.hint）。
             多期并存时后面缀期数（「抽奖 · 2」）—— 学生要知道自己有两期可以看，
             只写「抽奖」会让他以为点进去只有一件事。
             open→「抽奖」、drawn→「开奖」；归档后它自己消失，不留一格死入口。
             放在品牌右侧而不是导航里：它是"这一阵子有的事"，不是常驻栏目 ——
             活动一归档，塞进导航的那一格就成了要专门拆的遗留。 -->
        <RouterLink
          v-if="lotteryHint?.active"
          to="/lottery"
          class="tech-label tech-label--cn inline-flex shrink-0 items-center gap-1 border px-2 py-1 text-xs font-bold no-underline transition-colors duration-[var(--motion-dur-fast)]"
          :style="{
            borderColor: 'var(--accent-tint-border)',
            backgroundColor: 'var(--accent-tint-soft)',
            color: 'var(--accent-text)',
          }"
          :aria-label="lotteryHint.status === 'drawn' ? '查看开奖结果' : '参与抽奖'"
        >
          {{ lotteryHint.status === 'drawn' ? '开奖' : '抽奖' }}
          <span v-if="lotteryHint.count > 1" class="readout">{{ lotteryHint.count }}</span>
        </RouterLink>
        <!-- fitNavigation 按真实内容宽度整组切换；不可见时仅保留测量布局。 -->
        <nav
          ref="topNav"
          class="ml-4 items-center gap-1"
          :class="showTopNav
            ? 'relative flex'
            : 'absolute invisible pointer-events-none left-0 flex w-0 overflow-hidden'"
          data-nav-slider
          aria-label="主导航"
        >
          <RouterLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="nav-link flex shrink-0 items-center gap-2 px-4 py-2.5 text-base font-semibold whitespace-nowrap no-underline"
            :class="currentPath === item.to && 'nav-link--active'"
            :style="
              currentPath === item.to
                ? { backgroundColor: 'var(--muted)', color: 'var(--foreground)' }
                : { color: 'var(--text-tertiary)' }
            "
          >
            <component :is="item.icon" :size="17" />
            {{ item.label }}
          </RouterLink>
        </nav>
        <div ref="headerActions" class="ml-auto flex shrink-0 items-center gap-2">
          <!-- 纯装饰的终端读数只在超宽屏出现，不与功能导航抢空间。 -->
          <span class="readout hidden 2xl:inline" aria-hidden="true">STUDENT TERMINAL</span>
          <UserMenu v-if="auth.isLoggedIn" />
        </div>
      </div>
    </header>

    <AnnouncementBar />

    <Transition
      enter-active-class="transition duration-[var(--motion-dur-base)] ease-out"
      enter-from-class="opacity-0 -translate-y-1"
      leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
      leave-to-class="opacity-0 -translate-y-1"
    >
      <div v-if="showQqReminder" class="mx-auto w-full max-w-6xl px-3 pt-3 sm:px-5 sm:pt-4">
        <NAlert type="warning" :bordered="false" closable @close="dismissQqReminder">
          账号未填 QQ 号 · 取件提醒无法送达；补充 QQ 后，其他资料才能保存。
          <RouterLink
            :to="{ name: 'student-settings' }"
            class="ml-1 font-semibold underline underline-offset-2"
            style="color: var(--warn)"
          >
            前往设置补充
          </RouterLink>
        </NAlert>
      </div>
    </Transition>

    <!-- min-w-0 不能省：main 是 flex 子项，默认的 min-width:auto 会让它被内部
         min-content 顶宽（窄屏下表现为整页多出 24px 横向滚动），必须显式允许收缩。 -->
    <main
      class="sheet relative mx-auto w-full min-w-0 max-w-6xl flex-1 overflow-x-clip px-4 pt-6 sm:px-8 sm:pt-10"
      :class="showTopNav ? 'pb-14' : 'pb-24'"
    >
      <!-- 装饰四件套（括角/竖刻度/读数沟/幽灵字）见 MainChrome.vue。 -->
      <MainChrome />
      <!-- profile="inline"：这一层 stage 只包 <main> 里的页面组件，本站唯一的 fixed
           （下面那条底部标签栏）与各条 sticky 顶栏都在它之外，所以可以接回横向接入语汇。
           换场覆盖层的档位由它决定：子页档短、缝窄，外壳档（App.vue）拉满。 -->
      <!-- ⚠️ **页面内容本体不参与视差**（`data-parallax` 已经从这一层摘掉）。
           它原先带着 `--depth: 5px`，整张页面（下单表单、订单列表）跟着鼠标每帧
           translate3d 平移——与 2026-09-21 管理端「页面有点抽搐」是同一个问题，
           当时只摘了管理端这一侧，学生端是分支合并时漏掉的。
           视差只留给**空壳装饰件**（括角 / 竖刻度 / 读数沟 / 水印 / 网格层）。
           要在这一层加回视差之前，先问一句「这里面有没有会重排或重绘的东西」。 -->
      <div>
        <RouterView v-slot="{ Component }">
          <RouteTransition :transition-key="currentPath" profile="inline">
            <component :is="Component" />
          </RouteTransition>
        </RouterView>
      </div>
          <!-- 底部状态带：一块**状态栏**，不是一行页码装饰。
           三件事各自对上一个真实的量：状态灯对"已登录的会话"（这一整层本来就在
           路由守卫后面，能渲染出来就是活的）、编号对当前页、P.nn/NN 对导航序号。
           之所以把它做成这个形状：纸上的页脚是静止的（页码、版号），
           而屏幕上的页脚是**活的**（连接、进度、时间）—— 一只会呼吸的灯
           比任何纹理都更快地说明"这是一块屏"。 -->
            <!-- 状态带留在文档流里（随页面滚动）。**它也不参与视差了** ——
           原先它跟着内容层一起动（"同属这一页的纸"），但状态带里全是**文字**
           （灯 + 读数 + 导航序号），逐帧位移同样会把它糊掉；而内容层已经摘掉视差，
           留它一个单独动，看着反倒像这一页在晃。要动一起动、要不一起不动，
           所以两边一起摘。曾经把它做成 sticky 浮在视口底部，那会压住滚动中的内容
           （要实底），而且窄屏还要躲开固定标签栏 —— 代价大于收益，退回文档流。 -->
      <div
        class="mt-8 flex items-center gap-3 border-t pt-1.5"
        style="border-color: var(--border)"
      >
        <!-- 灯与它的标签整块 aria-hidden：这是一块**状态栏装饰**，
             不是一条要读的信息（"已登录"从页面本身就看得出）——
             而会呼吸的读数进朗读流只会变成噪声。 -->
        <span class="flex shrink-0 items-center gap-1.5" aria-hidden="true">
          <span class="status-led" />
          <span class="readout">SESSION ACTIVE</span>
        </span>
        <span class="readout hidden shrink-0 sm:inline">
          {{ route.meta.code ?? '--' }} // PRINT SERVICE
        </span>
        <span class="ticks min-w-8 flex-1" aria-hidden="true" />
        <span class="readout hidden shrink-0 sm:inline" aria-hidden="true">P.{{ pageNo }}</span>
      </div>
      <!-- 装饰条：危险斜纹块 + 半调网点 + 括角坐标框 + 版号读数。
           放在文档流末尾，所以永远不会压到内容上。 -->
      <DecorStrip :code="route.meta.code" />

      <!-- 左下角的斜切色块：四角里唯一"没有功能"的一角，用一块平行四边形压住空处。
           它贴在左下、尺寸很小，且不载任何文字，所以不碰"纹理压文字"那条红线。 -->
      <span
        class="cut pointer-events-none absolute bottom-6 left-0 h-3.5 w-10 bg-[var(--accent-tint)]"
        data-parallax
style="--depth: 6px"
        aria-hidden="true"
      />
    </main>

    <!-- 底部标签栏与顶部导航由同一个 fitNavigation 结果互斥；内容区底部留白也跟随它。
         列数跟着导航项走，管理员会多一条"管理控制台"

         这一栏的字是全站最小的一档，所以两态都得按小字的 4.5:1 来选色：
         激活态读 --accent-text（古铜，暖纸底 6.68:1），未激活态读
         --text-tertiary（66% 墨，5.41:1）。
         这一栏没有色条/下划线，激活态本来就只靠颜色区分，因此必须真的过 AA。
         上面那排横向导航不同：它的文字是 --foreground，本来就合格，不动。 -->
    <!-- 高度写死（含安全区），而不是让内容把它撑出来：它读 tokens.css 的 --chrome-tabbar-h，
         页面右下角那枚编号水印的让位距离读的也是它。栏高由内容撑的话，这一对角上的两件
         东西就各自漂了 —— 而漂开的表现只是"水印被切掉半截"，没人会想到是这里。 -->
    <nav
      ref="tabBar"
      class="fixed inset-x-0 bottom-0 z-20 border-t"
      :class="showTopNav ? 'hidden' : 'grid'"
      data-nav-slider
      :style="{
        gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
        backgroundColor: 'color-mix(in srgb, var(--background) 96%, transparent)',
        borderColor: 'var(--border)',
        height: 'calc(var(--chrome-tabbar-h) + env(safe-area-inset-bottom))',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }"
      aria-label="主导航"
    >
      <!-- 顶边刻度带：与页面里的刻度尺同一套节奏，让标签栏也属于这份"文件"。 -->
      <span class="ticks pointer-events-none absolute inset-x-0 top-0" aria-hidden="true" />
      <RouterLink
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        class="nav-link relative flex flex-col items-center gap-1 py-2.5 no-underline"
        :class="currentPath === item.to && 'nav-link--active'"
        :style="
          currentPath === item.to
            ? { color: 'var(--accent-text)' }
            : { color: 'var(--text-tertiary)' }
        "
      >
        <!-- 激活记号由共享滑块接管（见 composables/motion.ts 的 useNavSlider）：
             原来这里是一小段斜切色条，现在改成一条横贯整格的指示器滑过来。
             滑块由 JS 插进 nav，data-nav-slider 让它把逐项记号让位（见 base.css）。 -->
        <component :is="item.icon" :size="20" />
        <!-- w-full + truncate 是给「管理员看学生端」那种情形兜底的：
             他的标签栏比别人多一格（6 列），320px 屏上每列只剩 ~52px，
             「管理控制台」五个字放不下。不加的话是硬溢出，会把整页顶出横向滚动条，
             而截断只是这几个字变成「管理控…」—— 图标还在，认得出是哪个入口。 -->
        <span class="w-full truncate text-center text-xs font-semibold">{{ item.label }}</span>
      </RouterLink>
    </nav>

    <!-- QQ 机器人引导：右下角悬浮（学生端每一页都有）。
         放在布局里而不是每个页面各挂一次 —— 页面会漏，布局不会。 -->
    <BotHintCard />
  </div>
</template>
