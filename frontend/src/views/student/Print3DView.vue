<script setup lang="ts">
/** 3D 打印：纯广告页 —— 指路 MakerWorld、留下联系方式，站内不下 3D 单。
 *
 *  为什么不做下单：这条线的报价跟着材料、克重和机时走，套不进「纸张 × 页数」
 *  的现有计费；在能报价之前，把「怎么开始」说清楚，比做一个残缺的下单框有用。
 *  页面因此不调任何接口：内容只有部署者自己改得动，写在前端就够 ——
 *  没有加载态、没有骨架屏、没有错误分支，也没有要轮询的东西。
 *  联系方式与登录页共用 config/contact.ts 的同一个号，别在这里抄第二份。 */
import { nextTick, onBeforeUnmount, ref } from 'vue'
import { Check, Copy, ExternalLink } from '@lucide/vue'
import { NButton } from 'naive-ui'
import PageHeader from '@/components/PageHeader.vue'
import StageHead from '@/components/StageHead.vue'
import { ADMIN_QQ } from '@/config/contact'
import { copyText } from '@/composables/clipboard'
import { notify } from '@/composables/feedback'
import { whenBoot, whenRevealed } from '@/composables/motion'
import {
  afterAssembly,
  clampBrackets,
  landUnits,
  motionMs,
  stamp,
  stepMs,
} from '@/composables/page-motion'

const MAKERWORLD_URL = 'https://makerworld.com/'

const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | null = null

/** 站长 QQ 的那串数字、它外面的括角框、复制那一颗：读出与复制反馈都打在这三件上。 */
const qqEl = ref<HTMLElement | null>(null)
const qqFrame = ref<HTMLElement | null>(null)
const copyBtn = ref<InstanceType<typeof NButton> | null>(null)
let qqTimer: number | undefined

/* QQ 号逐位读出：这一页唯一的主读数，轮到它露面时每一位依次落进字模（与页头巨题逐格落位同一个动作）。
 * 「轮到它露面」要等两件事：换场的面板让开（whenRevealed），以及首屏开屏层整个让开（whenBoot ——
 * 直接以这一页开屏时没有换场，但内容同样压在开屏层底下）。之后再看装着它的那块面板在装配序列里
 * 排第几（afterAssembly）：面板自己还没显形，里面的数字先落完就等于没落。
 * 减少动效下不播，号码直接在位。 */
void Promise.all([whenRevealed(), whenBoot('gone')]).then(() => {
  void nextTick(() => {
    const digits = qqEl.value
    if (!digits) return
    const delay = afterAssembly(digits) + stepMs('step-assembly') * 2
    qqTimer = window.setTimeout(() => landUnits(digits, digits.children), delay)
  })
})

async function copyQq(): Promise<void> {
  const ok = await copyText(ADMIN_QQ)
  if (!ok) {
    notify.error('复制失败 · 选中号码手动复制')
    return
  }
  copied.value = true
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = setTimeout(() => { copied.value = false }, 2200)
  // 复制成功的回执：括角重新咬合一次，按钮上「已复制」落一下章。每次成功都播（不靠切类名重播）。
  clampBrackets(qqFrame.value, motionMs('--motion-dur-lock', 140))
  stamp(copyBtn.value?.$el)
}

// 与 LoginView / LotteryView 同一条口径：计时器在卸载时清掉。
// 漏了这一句的表现是「离开页面后 2.2 秒仍往一个已卸载的 ref 写值」——
// 不报错、也看不出来，但全站只有这一处不守规矩。
onBeforeUnmount(() => {
  if (copiedTimer) clearTimeout(copiedTimer)
  copiedTimer = null
  if (qqTimer !== undefined) window.clearTimeout(qqTimer)
})
</script>

<template>
  <!-- 不套自己的居中容器：栏宽由外壳给（.shell-column），页头左缘才和公告条、顶栏
       落在同一条线上。往下是说明与联系方式，用 .measure 左对齐地收窄。 -->
  <div>
    <PageHeader
      heading="md"
      title="3D 打印"
      subtitle="模型去 MakerWorld 找 · 材料、价格、工期在 QQ 上确认"
    >
      <template #title-append>
        <!-- 挂 page-head__actions：换场装配时它随操作区那一拍淡入，而不是先于标题孤零零地待在行尾。 -->
        <span class="tech-label page-head__actions text-xs" style="color: var(--accent-text)">NEW</span>
      </template>
    </PageHeader>

    <!-- 说明一律写成规格行（键 ···· 值）：每一块说的都是「什么 → 怎么做」，
         一句话一行，扫一眼就对得上，不用读完整句。
         三段头各挂 asm：换场装配时「分段头 → 它那块面板」轮流入位，读的顺序就是落位的顺序。 -->
    <div class="measure">
      <!-- ① 找模型。外链用 NButton tag="a"：渲染出来是真 <a>，新标签 + noopener
           都由属性直达，不需要为一条链接发明新样式。 -->
      <StageHead code="01" title="找模型" step="STEP 1/3" class="mb-3" asm />
      <section class="panel panel-raised mb-4 p-4 sm:p-5">
        <div class="flex flex-col gap-1.5">
          <div class="field field--cn">
            <span class="field__k">MakerWorld 上现成的模型</span>
            <span class="field__lead" />
            <span class="field__v">直接发链接</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">没有现成的</span>
            <span class="field__lead" />
            <span class="field__v">把想法说清楚</span>
          </div>
        </div>
        <!-- 按钮上方留一段：原来这里是一段话（p 自带下外边距），换成规格行后由这一段接上。 -->
        <div class="mt-4">
          <NButton
            tag="a"
            :href="MAKERWORLD_URL"
            target="_blank"
            rel="noopener noreferrer"
          >
            <template #icon><ExternalLink :size="15" /></template>
            打开 MakerWorld
          </NButton>
        </div>
      </section>

      <!-- ② 发给我。号码是这一页唯一的主读数，坐在一块墨面上（.ink-plate），
           外面仍用长臂角标框起来 —— 和下单回执里的单号是同一套「这是要被记住的东西」的记号。
           墨上的字只能走 on-ink 与琥珀：古铜压墨只有约 2.4:1。括角留在墨块外面，
           它的颜色写死在 base.css 里（古铜），压进墨面就看不见了。
           复制失败时 toast 给动作，号码本身就在旁边可选中。 -->
      <StageHead code="02" title="发给我" step="STEP 2/3" class="mb-3" asm />
      <section class="panel panel-raised mb-4 p-4 sm:p-5">
        <div class="field field--cn">
          <span class="field__k">一起发</span>
          <span class="field__lead" />
          <span class="field__v">模型链接或文件 · 尺寸 · 颜色 · 数量</span>
        </div>
        <div
          ref="qqFrame"
          class="bracket-lg mt-4 inline-flex p-1.5"
          style="--bracket-arm: 22px"
        >
          <div class="ink-plate flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
            <div>
              <div class="tech-label tech-label--cn text-xs text-on-ink-muted">站长 QQ</div>
              <!-- 号码按位拆开：露面之后逐位读出（见脚本里的 landUnits）。
                   平时与不拆没有差别 —— 每一位只是一个行内块。 -->
              <div
                ref="qqEl"
                class="tnum font-heading text-2xl leading-tight font-bold"
                style="color: var(--primary)"
              >
                <span v-for="(digit, index) in ADMIN_QQ" :key="index" class="inline-block">{{ digit }}</span>
              </div>
            </div>
            <NButton
              ref="copyBtn"
              size="small"
              aria-live="polite"
              @click="copyQq"
            >
              <template #icon>
                <Check v-if="copied" :size="14" />
                <Copy v-else :size="14" />
              </template>
              {{ copied ? '已复制' : '复制 QQ 号' }}
            </NButton>
          </div>
        </div>
      </section>

      <!-- ③ 确认开打。最后一句把「站内不下单」挑明：这页只有指路和联系方式，
           不给人留下「能在这里下单」的错误预期。 -->
      <StageHead code="03" title="确认开打" step="STEP 3/3" class="mb-3" asm />
      <section class="panel panel-raised mb-4 p-4 sm:p-5">
        <div class="flex flex-col gap-1.5">
          <div class="field field--cn">
            <span class="field__k">在 QQ 上定</span>
            <span class="field__lead" />
            <span class="field__v">材料 · 价格 · 工期 · 取件时间</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">站内</span>
            <span class="field__lead" />
            <span class="field__v">不下 3D 单</span>
          </div>
        </div>
      </section>

      <!-- 洞洞板套件：不是流程的一步，用产品面板而不是 StageHead。 -->
      <section class="panel panel-raised mb-4 p-4 sm:p-5">
        <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <h2 class="font-heading text-base font-bold">拼装式洞洞板 + 上墙套件</h2>
          <span class="readout">EXTRA / KIT</span>
        </div>
        <div class="mt-2 field field--cn">
          <span class="field__k">尺寸、孔距、配色</span>
          <span class="field__lead" />
          <span class="field__v">按墙面来 · QQ 上说</span>
        </div>
      </section>

      <!-- 这一句是中文：不套 .readout（12px 等宽 + 字距是给纯拉丁读数的），走中文标签的 13px。 -->
      <p class="tech-label tech-label--cn text-xs text-ink-3">3D 打印是新增服务 · 目前只走 QQ</p>
    </div>
  </div>
</template>
