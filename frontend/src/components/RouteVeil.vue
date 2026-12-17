<script setup lang="ts">
/** 换场覆盖层：**闸板闭锁 → 路由牌 → 滑出**。
 *
 *  闭锁（出相位）：一排上下相叠的暗色闸板，带着琥珀边与热核，从「来处」那一侧合上来，
 *  正好在旧页离场结束的那一帧盖严 —— 那一帧就是 DOM 换手帧。
 *  路由牌（盖住的那一段）：屏幕正中报出「从哪到哪」—— 一条从起点铺到终点的轨迹线、
 *  逐字装上去的目的地巨词、落章一样的中文页名。它每次都不一样：去向、来处、方向
 *  都写在这块牌上，所以它是一张**路由牌**，不是同一张「跳转中」的卡片。
 *  滑出（入相位）：盖着停留一段之后，同一块板顺着**原来的方向**继续走、从另一侧离屏，
 *  像被抽走的一块板；新页在它殿后的琥珀色斜边后面露出来。合上来与滑出去是同一个动作的
 *  前后两半，往回走时整个镜像。
 *
 *  方向由状态机按「来处 → 去向」在站内的位置算（见 route-veil.ts），这里只把它写成一个
 *  data-dir 属性：+1 往前走、−1 往回走，斜切、行程、轨迹线、字的浮出方向全部由它镜像。
 *
 *  全站只有一个实例，挂在 App.vue 里 <RouterView> 的兄弟位置，并 Teleport 到 body。
 *  三个约束共同决定了它必须在这儿，一个都不能松：
 *
 *  1. 不能放进任何 .route-stage。stage 上有 isolation:isolate，层叠上下文会把 z-index
 *     关在里面 —— 写 z-index: 99999 也压不住 stage 外那三条 z-20 的 sticky/fixed 导航；
 *     而且 stage 一旦被加了 transform，fixed 底栏的包含块就变了。
 *  2. 不能放进 <Transition> 的被交换节点里。out-in 在离场结束时销毁旧节点，
 *     覆盖层会跟着旧树一起消失，面板在换场演到一半时凭空不见，比不做还糟。
 *  3. 必须挂到 body，不在 #app 内：这样它不受 app 里任何 transform/filter 影响，
 *     同时又能继承 html 上的令牌。哪天有人把令牌容器改挂到 #app，面板的 --veil-mat
 *     会静默退回默认值。
 *
 *  z-index: 100 —— 正好落在 (布局 chrome 的 20, Naive 弹层最低的 2000) 之间。
 *  高过 2000 会盖住 NDrawer/NDialog（vdirs 的 z-index 从 2000 递增）、loading bar(5999)、
 *  message(6000)，用户就看不到「下单成功」和「确认退出」了，这是功能性事故。
 *
 *  这一层永远挂在 DOM 里，靠 [data-phase] 切状态、靠 visibility 收掉。
 *  不用 v-if：一是 v-if 每次重挂都拿不到「从屏外合上来」的那条过渡（初始样式即终态，
 *  不产生 transition）；二是快速连点时重建节点会让闸板跳回屏外重播，
 *  而过渡是从当前计算值续上的，天然不会跳。也不能用 display:none —— 那会让过渡彻底不跑。
 */
import { computed } from 'vue'
import { useRouteVeil, VEIL_BLADES } from '@/composables/route-veil'

// 解构出来是顶层 ref，模板里自动解包；readonly 的那几个只读不写。
const { phase, profile, target, from, dir, reentrant } = useRouteVeil()

/** 闸板的片号。片数与 tokens.css 的 --motion-route-blades 是同一个数（那里写了为什么要两处）。
 *  片数只决定每片多高；闭锁与滑出时所有片的位移、曲线、时长完全相同，读出来是一整块板。 */
const BLADES = Array.from({ length: VEIL_BLADES }, (_, index) => index)

/** 三角阵列的八个格子：两行 × 四列，**第七格刻意空着**（理由见 base.css 的 .route-veil__tri）。
 *  写成数据而不是复制八份 <i>：位置与格子数一一对应，改阵列形状只要改这一行。 */
const TRI_CELLS = [true, true, true, true, true, true, false, true]

/** 目的地巨词拆成单个字符：装配时逐字落上去（按码点拆，不把一个字拆成两半）。 */
const letters = computed(() => Array.from(target.value.word))

/** 轨迹线两端写的编号：子页档的两端都是「SECTOR 0X」，重复的前缀去掉，只留把两端分开的那一段。 */
function nodeLabel(code: string): string {
  return code.replace(/^SECTOR\s+/i, '')
}

/** 引导行说的是三件不同的事：同一外壳里往前走、往回走，以及换一个外壳。
 *  换场里「方向」这件事，靠这一行字说清楚。 */
const lead = computed(() => {
  if (from.value === null) return 'ROUTING TO:'
  if (from.value.rank !== target.value.rank) return 'HANDOVER TO:'
  return dir.value === 1 ? 'ADVANCE TO:' : 'RETURN TO:'
})
</script>

<template>
  <Teleport to="body">
    <div
      class="route-veil"
      :data-phase="phase"
      :data-profile="profile"
      :data-run="reentrant ? 're' : 'first'"
      :data-dir="dir === 1 ? 'fwd' : 'back'"
      aria-hidden="true"
    >
      <!-- 黄层写在闸板**之前**：同一层叠层下 DOM 顺序就是绘制顺序，它必须垫在闸板下面。
           盖着的那一帧它整块藏在闸板后面；滑出时它跟在闸板后面，新页从这条琥珀色的斜边后面露出来。 -->
      <span class="route-veil__under" />

      <!-- 闸板：闭锁与滑出都是所有片共用同一段位移，读作一整块板。
           每片的两条伪元素是它两侧的边带，只有朝行进方向的那一条会出（合上来时的热边），
           哪一侧出由 --veil-dir 决定（见样式）。 -->
      <span class="route-veil__blades">
        <i
          v-for="index in BLADES"
          :key="index"
          class="route-veil__blade"
          :style="{ '--blade-i': index }"
        />
      </span>

      <!-- 路由牌：一个**固定在屏幕上的版面**（中心 + 右下角两块），自己不跟闸板走。 -->
      <span class="route-veil__hud">
        <span class="route-veil__read">
          <span class="hazard route-veil__hazard" />

          <!-- 轨迹：起点编号 → 铺过去的线 → 终点编号。没有来处（第一次换场）时只报终点。 -->
          <span class="route-veil__trace">
            <span v-if="from" class="route-veil__node">{{ nodeLabel(from.code) }}</span>
            <span v-if="from" class="route-veil__trace-line" aria-hidden="true" />
            <span class="route-veil__node route-veil__node--to">{{ nodeLabel(target.code) }}</span>
          </span>

          <span class="route-veil__hud-lead">{{ lead }}</span>

          <!-- 巨词承担构图：逐字装上去；斜梁随后从行进方向的那一侧展开，垫在字的脚下。 -->
          <span v-if="target.word" class="route-veil__word-wrap">
            <span class="route-veil__word">
              <i
                v-for="(letter, index) in letters"
                :key="index"
                :style="{ '--letter-i': index }"
              >{{ letter }}</i>
            </span>
            <span class="route-veil__beam" />
          </span>

          <span class="route-veil__hud-line">
            <span class="route-veil__hud-title">{{ target.title }}</span>
          </span>
        </span>

        <!-- 右下角：位置对着页面自己的水印大字（那份也是右下角贴边的巨号编号）。 -->
        <span class="route-veil__corner">
          <span class="route-veil__tri">
            <i
              v-for="(on, index) in TRI_CELLS"
              :key="index"
              :class="{ 'is-blank': !on }"
              :style="{ '--tri-i': index }"
            />
          </span>
          <span class="route-veil__hud-code route-veil__corner-label">REDIRECT PROTOCOL</span>
        </span>
      </span>
    </div>
  </Teleport>
</template>
