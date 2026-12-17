/** 把 CSS 里的设计令牌翻译成 Naive UI 的 themeOverrides。
 *
 *  规则：**唯一事实来源是 tokens.css**。这里不写死任何主题相关的色值，
 *  一律在运行时从 :root 的 computed style 里读出来再映射过去，
 *  这样改令牌只需要动一个文件，也不会出现 CSS 和组件库两边对不上的情况。
 *
 *  只有两类例外，都留在这里算：hover/pressed 这类**派生色**（在 color.ts 里混合），
 *  以及纯 alpha 的**阴影**（不属于令牌体系，深浅两套写在本文件内）。
 */
import type { GlobalThemeOverrides } from 'naive-ui'
import { derive, mix } from './color'

export interface Tokens {
  background: string
  foreground: string
  card: string
  primary: string
  primaryForeground: string
  /** 强调色**当文字、图标、描边、细线、图表序列用**的深度。
   *
   *  与 primary 的分工不是审美选择，是测量结果：primary 是琥珀 #f5a800，
   *  压在暖纸底上只有 1.81:1 —— 当文字、当描边、当图表线都到不了非文本图形的 3:1。
   *  古铜 #7c4a00 与琥珀同属约 40° 色相，暖纸底上 6.68:1，线状用途一律走它。
   *
   *  **凡是「线」而不是「面」的用途都读它，不要读 primary。** primary 只用于
   *  可承载 primaryForeground 的大面积填充（主按钮、菜单/分页激活块）。 */
  accentText: string
  secondary: string
  secondaryForeground: string
  muted: string
  mutedForeground: string
  border: string
  /** 「物」的框：输入框、次级按钮、数据格。比 --border 重一档（墨线的最高档）。 */
  borderStrong: string
  borderSubtle: string
  textPrimary: string
  textSecondary: string
  textTertiary: string
  textQuaternary: string
  textDisabled: string
  ok: string
  err: string
  warn: string
  info: string
  /** 订单状态色。图表要的是真实色值 —— canvas 里用不了 var()，必须把 hex 取出来。 */
  statusUnpriced: string
  statusPending: string
  statusPrinting: string
  statusReady: string
  statusDone: string
  /** 「未取件」（v25：可取件超期自动转入）。第六个状态 —— 少了它，
   *  看板的状态分布饼图里这一块会掉进兜底色，吃到一个语义体系外的颜色。 */
  statusUnclaimed: string
  /** 控件与浮层的表面：必须不透明，否则浮层底下的内容会透上来 */
  surfaceOverlay: string
  surfaceTableHead: string
  surfaceInput: string
  surfaceTooltip: string
  /** 墨面与墨上的字（留黑）：表头、封条。脚下永远是墨，不能拿浅底的文字色垫上去 */
  surfaceInk: string
  surfaceInkHover: string
  onInk: string
  onInkMuted: string
  /** 淡琥珀两档的实底版：铺在白面上用，半透明的那两支会把面自己的白替换掉 */
  accentTintSolid: string
  accentTintSoftSolid: string
  stackBody: string
  stackHeading: string
  stackMono: string
}

const VAR_MAP: Record<
  keyof Omit<
    Tokens,
    'stackBody' | 'stackHeading' | 'stackMono'
  >,
  string
> = {
  background: '--background',
  foreground: '--foreground',
  card: '--card',
  primary: '--primary',
  primaryForeground: '--primary-foreground',
  accentText: '--accent-text',
  secondary: '--secondary',
  secondaryForeground: '--secondary-foreground',
  muted: '--muted',
  mutedForeground: '--muted-foreground',
  border: '--border',
  borderStrong: '--border-strong',
  borderSubtle: '--border-subtle',
  textPrimary: '--text-primary',
  textSecondary: '--text-secondary',
  textTertiary: '--text-tertiary',
  textQuaternary: '--text-quaternary',
  textDisabled: '--text-disabled',
  ok: '--ok',
  err: '--err',
  warn: '--warn',
  info: '--info',
  statusUnpriced: '--status-unpriced',
  statusPending: '--status-pending',
  statusPrinting: '--status-printing',
  statusReady: '--status-ready',
  statusDone: '--status-done',
  statusUnclaimed: '--status-unclaimed',
  surfaceOverlay: '--surface-overlay',
  surfaceTableHead: '--surface-table-head',
  surfaceInput: '--surface-input',
  surfaceTooltip: '--surface-tooltip',
  surfaceInk: '--surface-ink',
  surfaceInkHover: '--surface-ink-hover',
  onInk: '--on-ink',
  onInkMuted: '--on-ink-muted',
  accentTintSolid: '--accent-tint-solid',
  accentTintSoftSolid: '--accent-tint-soft-solid',
}

export function readTokens(): Tokens {
  const cs = getComputedStyle(document.documentElement)
  const out = {} as Tokens
  for (const [key, cssVar] of Object.entries(VAR_MAP)) {
    ;(out as unknown as Record<string, string>)[key] = cs.getPropertyValue(cssVar).trim()
  }
  out.stackBody = cs.getPropertyValue('--stack-body').trim()
  out.stackHeading = cs.getPropertyValue('--stack-heading').trim()
  out.stackMono = cs.getPropertyValue('--stack-mono').trim()
  return out
}

/** 浮层必须是不透明的，否则底下内容会透上来。
 *  具体值来自 --surface-overlay 令牌。 */

export function buildOverrides(t: Tokens): GlobalThemeOverrides {
  const p = derive(t.primary)
  /* 「线」用途的派生色。强调色的描边/细线一律走 --accent-text，不走 primary —— 理由见
   * Tokens.accentText 的注释。 */
  const at = derive(t.accentText)
  const panel = t.surfaceOverlay
  const ink = t.surfaceInk
  const inkHover = t.surfaceInkHover
  const brandFont = '19px'
  /* 下沉面（tonal 次级按钮、quaternary 按钮的底）被指着 / 按下时向墨靠一档。
   * Naive 自带的是一组冷灰（rgba(46,51,56,.05/.09/.13)），与这套暖色底不是一个色温。 */
  const sunkHover = mix(t.muted, t.foreground, 0.1)
  const sunkPressed = mix(t.muted, t.foreground, 0.18)
  /* 聚焦光晕。原先是写死的 #d4a01726 / #ffd00026，等于把 primary 的 hex 抄了一份 ——
   * 强调色一换它就静默漂移。改成从令牌派生的 color-mix。 */
  /* 聚焦提示：**2px 实心环**，不是柔和光晕。
   * 这套语言里没有模糊光晕，但焦点指示属于必须保留的无障碍信号（WCAG 2.4.11 要 3:1）。
   * 实心环既符合硬边语汇，实测又够：浅色 #756a00 压白底 5.22:1、深色 #fffa00 压 #050505 18.4:1。 */
  const focusRing = `0 0 0 2px ${t.accentText}`

  return {
    common: {
      primaryColor: p.base,
      primaryColorHover: p.hover,
      primaryColorPressed: p.pressed,
      primaryColorSuppl: p.suppl,
      infoColor: t.info,
      infoColorHover: derive(t.info).hover,
      infoColorPressed: derive(t.info).pressed,
      infoColorSuppl: derive(t.info).suppl,
      successColor: t.ok,
      successColorHover: derive(t.ok).hover,
      successColorPressed: derive(t.ok).pressed,
      successColorSuppl: derive(t.ok).suppl,
      warningColor: t.warn,
      warningColorHover: derive(t.warn).hover,
      warningColorPressed: derive(t.warn).pressed,
      warningColorSuppl: derive(t.warn).suppl,
      errorColor: t.err,
      errorColorHover: derive(t.err).hover,
      errorColorPressed: derive(t.err).pressed,
      errorColorSuppl: derive(t.err).suppl,

      textColorBase: t.foreground,
      textColor1: t.textPrimary,
      textColor2: t.textSecondary,
      textColor3: t.textTertiary,
      textColorDisabled: t.textDisabled,
      /* 输入框占位符不能用 textQuaternary（45% 墨，不到 3:1）—— 占位符是**要读的**
       * 提示文字，不是装饰。mutedForeground 是现成的合格值（暖纸底上过 AA）。
       *
       * 禁用态的占位符同理取三级墨：禁用的输入框里那句「先选类型 · 或留空」是在
       * 告诉人下一步去哪，读不出来这条路就等于没有。「不可用」由框退掉来表达
       * （见下面 inputColorDisabled 与 Input / InternalSelection 的 borderDisabled），
       * 不由字变淡来表达。 */
      placeholderColor: t.mutedForeground,
      placeholderColorDisabled: t.textTertiary,
      iconColor: t.textTertiary,
      iconColorHover: t.textSecondary,
      iconColorPressed: t.textPrimary,
      iconColorDisabled: t.textDisabled,

      bodyColor: t.background,
      cardColor: panel,
      modalColor: panel,
      popoverColor: panel,
      tableColor: 'transparent',
      tableHeaderColor: t.surfaceTableHead,
      tableColorHover: '#00000005',
      tableColorStriped: '#00000002',
      inputColor: t.surfaceInput,
      /* 禁用的输入框**比可用的更轻**。
       * 原先是 --muted：一块米灰压在白底输入框旁边，反而比可用态更深更重，
       * 明重关系是反的（注册页那张截图里最抢眼的正是那个不能打的格子）。
       * 可用 = 白面 + 墨框；禁用 = 不铺面（底下是什么就是什么）+ 发丝线框，
       * 重量只落在线上，线退了，整格就退了。 */
      inputColorDisabled: 'transparent',
      actionColor: t.muted,
      tagColor: t.muted,
      avatarColor: t.muted,
      progressRailColor: t.muted,
      railColor: t.muted,
      scrollbarColor: '#00000026',
      scrollbarColorHover: '#00000040',
      dividerColor: t.border,
      borderColor: t.border,
      closeIconColor: t.textTertiary,
      closeIconColorHover: t.textSecondary,
      closeIconColorPressed: t.textPrimary,
      clearColor: t.textTertiary,
      clearColorHover: t.textSecondary,
      clearColorPressed: t.textPrimary,
      hoverColor: t.muted,

      fontFamily: t.stackBody,
      fontFamilyMono: t.stackMono,
      /* 字号对齐 tokens.css 的 --text-* 阶梯（落差即层级，2026-11-22 整体上移一档）。
       * 改这里之前先看 tokens.css 里那张阶梯表。 */
      fontSize: '16px',
      fontSizeMini: '12px',
      fontSizeTiny: '13px',
      fontSizeSmall: '14px',
      fontSizeMedium: '16px',
      fontSizeLarge: '18px',
      fontSizeHuge: '22px',
      lineHeight: '1.6',

      // 参考站的面板圆角是 12px、主按钮是方角；这里圆角给中等值，
      // 主按钮的方角在各自组件上单独覆盖。
      /* 圆角全局归零。这一条与下一行足够 —— 已验证 button / card / dialog / input /
       * tag / tooltip / popover / menu / alert / upload / drawer / switch / pagination /
       * tabs / notification / message / radio / slider 的圆角都从这两个 common 变量派生，
       * 所以各组件块里那些重复的 borderRadius 键已一并删除。
       * 例外只有三处，都不归 common 管、必须单独处理：checkbox 走 borderRadiusSmall（这里也归零了）、
       * NProgress 是组件 prop（UploadView 里两处已改 0）、NBadge 的计数泡硬编码 9px（见 base.css 末尾）。 */
      borderRadius: '0',
      borderRadiusSmall: '0',
      heightMini: '26px',
      heightTiny: '30px',
      heightSmall: '36px',
      heightMedium: '42px',
      heightLarge: '48px',
      heightHuge: '54px',
      /* 三级投影全部置 none。这套语言用黑色半透明遮罩（--scrim-*）压暗下层来分层，
       * 不给上层加投影 —— 实测鹰角官网主 CSS 里 box-shadow 总共只出现一次。
       * 弹层因此失去与背景的分离手段，所以 base.css 末尾给它们补了 1px 硬描边。 */
      boxShadow1: 'none',
      boxShadow2: 'none',
      boxShadow3: 'none',
    },
    Card: {
      color: panel,
      borderColor: t.border,
      titleFontSizeMedium: brandFont,
      titleFontWeight: '700',
    },
    Button: {
      fontWeight: '700',
      fontWeightStrong: '700',
      paddingMedium: '0 22px',
      /* ── 主按钮（琥珀面）：不变。它是页面上唯一的大面积琥珀。 ── */
      textColorPrimary: t.primaryForeground,
      textColorHoverPrimary: t.primaryForeground,
      textColorPressedPrimary: t.primaryForeground,
      textColorFocusPrimary: t.primaryForeground,

      /* ── 次级按钮（default 型）：白面 + 1px 墨框 ──
       * 原先是「透明 + 沙色发丝线」，与禁用的主按钮（一块米灰平涂）分量几乎一样，
       * 能点的和不能点的分不开。现在三类实心按钮各有一副看得出的样子：
       *   主      琥珀面；
       *   次级    白面 + 墨框 + 一级墨 —— 框说「这是一件可以按的东西」；
       *   tonal   下沉面（secondary 属性），**没有框** —— Naive 不给 secondary / tertiary /
       *           quaternary / text 这几类渲染边框层，这里的 border* 管不到它们，
       *           所以它比白面低一级，也别指望给它加框。
       * 悬停 = 淡琥珀面 + 古铜框，与工单行、强调格是同一个「被指着」的回应。
       * 聚焦的面与悬停取同一支：聚焦若是白面，一点下去面会先闪回白再变，
       * 看起来像没点上。键盘焦点另有 2px 外环（base.css，Naive 自己把 outline 关了）。 */
      color: t.surfaceInput,
      colorHover: t.accentTintSolid,
      colorPressed: t.accentTintSoftSolid,
      colorFocus: t.accentTintSolid,
      textColor: t.textPrimary,
      textColorHover: t.textPrimary,
      textColorPressed: t.textPrimary,
      textColorFocus: t.textPrimary,
      border: `1px solid ${t.borderStrong}`,
      borderHover: `1px solid ${t.accentText}`,
      borderPressed: `1px solid ${at.pressed}`,
      borderFocus: `1px solid ${t.accentText}`,
      colorSecondary: t.muted,
      colorSecondaryHover: sunkHover,
      colorSecondaryPressed: sunkPressed,
      colorTertiary: t.muted,
      colorTertiaryHover: sunkHover,
      colorTertiaryPressed: sunkPressed,
      colorQuaternaryHover: t.muted,
      colorQuaternaryPressed: sunkHover,

      /* ── 禁用态（任何类型）：面退成一块平的中性底、框消失、字退一档 ──
       * Naive 的默认是「主按钮仍然黄底，字换成 baseColor（浅色下就是白）」，
       * 再乘一层整体透明度 —— 实测 1.03:1，浅色下那颗禁用的「提交订单」
       * 整个读不出来（用户截图报的就是它）。
       * 「不可点」由颜色不再冒充动作来表达，不由看不清来表达。 */
      colorDisabled: t.muted,
      textColorDisabled: t.textTertiary,
      borderDisabled: '1px solid transparent',
      colorDisabledPrimary: t.muted,
      textColorDisabledPrimary: t.textTertiary,
      borderDisabledPrimary: '1px solid transparent',
      colorDisabledError: t.muted,
      textColorDisabledError: t.textTertiary,
      borderDisabledError: '1px solid transparent',
      /* 文字型 / quaternary 按钮的禁用态走同一支。仓库里有几颗「禁用但保留可见 + title 写明
       * 原因」的按钮（我的订单那颗「撤回」就是）——那种标签是特意留着给人读的，
       * 掉到 2.5:1 等于白留。 */
      textColorTextDisabled: t.textTertiary,
      textColorGhostDisabled: t.textTertiary,
    },
    Radio: {
      /* 选中态。Naive 的默认是 buttonColorActive=baseColor（白）、buttonTextColorActive=
       * primaryColor —— 也就是「白底 + 荧光黄的字」，浅色下 1.11:1，「黑白」「单面」这些
       * 选项名直接看不见（配色的老规矩：primary 只做能承载深色内容的面，从来不当字用）。
       * 改成「黄底 + 深色内容」，与导航激活项、主按钮同一条规矩。 */
      buttonColorActive: t.primary,
      buttonTextColorActive: t.primaryForeground,
      buttonBorderColorActive: t.primary,
      /* 悬停态 Naive 同样给 primaryColor 当字，铺在白底上同样读不出。 */
      buttonTextColorHover: t.accentText,
      /* 焦点环也是它给的 primaryColor —— 荧光黄当环只有约 1.05:1，
       * 键盘用户看不到焦点落在哪个选项上（WCAG 2.4.11）。 */
      buttonBoxShadowFocus: `inset 0 0 0 1px ${t.accentText}, 0 0 0 2px ${t.border}`,
      boxShadowFocus: `inset 0 0 0 1px ${t.accentText}, 0 0 0 2px ${t.border}`,
      /* 圆点型（NRadio）虽然眼下没用，但同样的坑：黄点在白底上不可见。 */
      dotColorActive: t.accentText,
      /* 按钮型的框走墨线的最高档：一排单选按钮就是一排可以按的格子，与次级按钮同一副框
       * （原先是 --border，一排格里只有被选中的那颗看得清边界）。
       * 注意这里只能给颜色、不能给 `1px solid …` 简写 —— Naive 自己写死了线宽，
       * 简写会拼成一条无效声明，静默退回默认的灰。 */
      buttonBorderColor: t.borderStrong,
      buttonBorderColorHover: t.borderStrong,
      /* 禁用但仍是选项名（「使用预设打印服务」在没有预设时），读得出来才知道有这条路。 */
      textColorDisabled: t.textTertiary,
    },
    DataTable: {
      borderColor: t.border,
      /* ── 表头是一块墨面（留黑）──
       * 全站仅有的三处结构性墨块之一（另两处：页脚带、侧栏封条）。
       * 表头是「框架」，行是「数据」：黑是框架、白是数据，靠这一条黑带分开。
       * 墨上的字只能用 on-ink 一组：三级墨铺在墨上会直接消失，古铜只有约 2.4:1。
       * 弹层里的表（Modal / Popover 两套变量）一并改写，否则表格进了弹窗就退回浅表头、
       * 字却还是浅的 —— 那是「墨底白字」反过来，整个读不出来。 */
      thColor: ink,
      thColorHover: inkHover,
      thColorSorting: inkHover,
      thColorModal: ink,
      thColorHoverModal: inkHover,
      thColorSortingModal: inkHover,
      thColorPopover: ink,
      thColorHoverPopover: inkHover,
      thColorSortingPopover: inkHover,
      thTextColor: t.onInk,
      thIconColor: t.onInkMuted,
      /* 激活的排序图标走琥珀：墨面上唯一够分量的强调（压墨 8.75:1）。 */
      thIconColorActive: p.base,
      thButtonColorHover: 'transparent',
      thFontWeight: '700',
      tdColorHover: '#00000005',
      tdColorStriped: '#00000002',
      /* 横向内边距从 16 收到 12：订单台有九列，1440 视口里表格可用宽约 1040，
         左右 16px 一列就吃掉 32、九列 288 —— 被挤扁的正是「单面/双面」和接单人
         （实测 7 行里 6 行把单双面裁掉 4~7px）。拿错单双面是要在柜台出事的错，
         不该靠悬停补救，所以先从 padding 里把宽度要回来。 */
      thPaddingMedium: '12px 12px',
      tdPaddingMedium: '15px 12px',
      fontSizeMedium: '14px',
    },
    Input: {
      color: t.surfaceInput,
      colorDisabled: 'transparent',
      border: `1px solid ${t.borderStrong}`,
      /* 悬停 / 聚焦：框转古铜。墨框已经是线的最高档，悬停没法「再深」，只能换色。
       * 悬停就是聚焦的样子少一圈环 —— 鼠标与键盘看到的是同一个「进来了」的形。 */
      borderHover: `1px solid ${t.accentText}`,
      borderFocus: `1px solid ${t.accentText}`,
      /* 禁用的框退成发丝线：可用 = 墨框，禁用 = 发丝框，轻重关系一眼可辨。 */
      borderDisabled: `1px solid ${t.borderSubtle}`,
      boxShadowFocus: focusRing,
    },
    InternalSelection: {
      color: t.surfaceInput,
      colorDisabled: 'transparent',
      border: `1px solid ${t.borderStrong}`,
      /* 下拉选择没有「面」可换（Naive 不给它悬停面，唯一能动的是那圈 state-border），
       * 所以它与输入框用同一个信号：框转古铜。 */
      borderHover: `1px solid ${t.accentText}`,
      borderFocus: `1px solid ${t.accentText}`,
      borderActive: `1px solid ${t.accentText}`,
      /* 禁用态的框这里给不了：Naive 的 InternalSelection 主题没有 borderDisabled 这个键，
         写了不报错、也只是被静默忽略。禁用的发丝框在 base.css 里按类名补。 */
      boxShadowFocus: focusRing,
      boxShadowActive: focusRing,
    },
    Tag: {
      heightMedium: '28px',
      fontWeightStrong: '700',
      colorBordered: 'transparent',
    },
    Menu: {
      itemTextColorActive: t.primaryForeground,
      itemColorActive: p.base,
      itemColorActiveHover: p.hover,
      itemTextColorActiveHover: t.primaryForeground,
      itemTextColorActiveHoverHorizontal: t.primaryForeground,
      itemHeight: '46px',
    },
    Tabs: {
      tabTextColorActiveLine: t.foreground,
      tabTextColorHoverLine: t.foreground,
      /* 标签指示条是「线」不是「面」，走 accentText —— 荧光黄当线在浅色下 1.05:1，会消失。 */
      barColor: t.accentText,
      tabFontWeightActive: '700',
      tabFontWeight: '600',
    },
    Dialog: {
      color: panel,
      titleFontSize: '19px',
      titleFontWeight: '700',
    },
    Upload: {
      /* 拖拽区铺白面：它是一块「等着被放东西的托盘」，直接摆在纸上，
         不铺底的话右下角的幽灵字会从「点击选择文件」那行字底下透上来。 */
      draggerColor: t.surfaceInput,
      draggerBorder: `1px dashed ${t.border}`,
      draggerBorderHover: `1px dashed ${t.accentText}`,
    },
    Statistic: {
      /* 指标值是全站字号落差的顶端（正文 16、面板小标题 12，这里是 52）。
       * 目标风格靠这种极端落差建立层级，而不是靠卡片与阴影。 */
      valueFontSize: '52px',
      labelFontSize: '13px',
      labelTextColor: t.textTertiary,
      valueTextColor: t.textPrimary,
    },
    Switch: {
      /* 轨道与按钮的圆角**默认是从轨道高度算出来的**（18/2=9px、14/2=7px），走的是
       * 「round 为真则取高度一半」那条路 —— 和 Button 的 circle 属性同一个机制，
       * 所以光把 common.borderRadius 置 0 不够，每个 <NSwitch> 还得显式传 :round="false"
       * （界面上的 7 处已经都传了）。
       * 这里再显式置 0 是为了让「圆角归零」在主题里也留个痕 —— 否则后人看到 Switch 没有
       * 任何圆角配置，会以为我们漏了它。 */
      railBorderRadiusSmall: '0',
      railBorderRadiusMedium: '0',
      railBorderRadiusLarge: '0',
      buttonBorderRadiusSmall: '0',
      buttonBorderRadiusMedium: '0',
      buttonBorderRadiusLarge: '0',
      /* 旋钮的投影是 naive 里**硬编码**的 `0 1px 4px rgba(0,0,0,.3)`，
       * 不派生自 boxShadow1/2/3 —— 所以只把那三支置 none 是不够的，实测这处会漏网。 */
      buttonBoxShadow: 'none',
      /* 聚焦同样改成 2px 实心环，与 Input / InternalSelection 一致。 */
      boxShadowFocus: focusRing,
    },
    Pagination: {
      itemTextColorActive: t.primaryForeground,
      itemColorActive: p.base,
    },
    Tooltip: {
      color: t.surfaceTooltip,
      // 提示框底在深浅主题下都是深色，所以文字固定用白色，不跟着主题走
      textColor: '#ffffff',
    },
    Message: {
      colorInfo: panel,
      colorSuccess: panel,
      colorWarning: panel,
      colorError: panel,
      textColorInfo: t.textPrimary,
      textColorSuccess: t.textPrimary,
      textColorWarning: t.textPrimary,
      textColorError: t.textPrimary,
      boxShadow: 'none',
    },
    Form: {
      labelFontWeight: '600',
      labelTextColor: t.textSecondary,
      feedbackHeightMedium: '24px',
    },
    Empty: {
      /* 空态的插图是「图形」，WCAG 要 3:1；textQuaternary 只有 2.61:1。 */
      iconColor: t.textTertiary,
      textColor: t.textTertiary,
    },
  }
}
