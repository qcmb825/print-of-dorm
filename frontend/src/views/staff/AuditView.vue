<script setup lang="ts">
/** 身份审核：名单里查不到学号的人提交的申请，在这里人工核对。
 *
 *  为什么要有这一页：名单是学校导出的静态数据，落后于现实（新生、转专业、名字写错），
 *  而注册又是「学号必须对上」的硬门槛。没有出口的话，这部分人只能找管理员私下改库。
 *
 *  收件人只有管理员：这批数据里有联系方式，属于个人信息，学生端一律看不到。
 *  接口本身也有 roles_required 兜着 —— 前端这里只是不渲染，不是安全边界。
 */
import { computed, onMounted, reactive, ref } from 'vue'
import { Check, ClipboardCheck, RefreshCw, Undo2, X } from '@lucide/vue'
import {
  NAlert,
  NButton,
  NInput,
  NModal,
  NSkeleton,
  NTabPane,
  NTabs,
  useMessage,
} from 'naive-ui'
import { ApiError } from '@/api/client'
import { auditApi } from '@/api/endpoints'
import { AUDIT_STATUSES, CONTACT_LABELS, type AuditRequest, type AuditStatus } from '@/api/types'
import EmptyState from '@/components/EmptyState.vue'
import PageHeader from '@/components/PageHeader.vue'
import { fullTime } from '@/utils/format'
import { RollReadout, staggerClass, useRevealed } from './motion-kit'

const message = useMessage()

const list = ref<AuditRequest[]>([])
const loading = ref(true)
const reviewing = ref(false)
const status = ref<AuditStatus>('pending')
/** 三个页签的角标。初值给 0 而不是 undefined：不补的话切到「已驳回」页角标会是空的，
 *  看起来像还没加载完。 */
const counts = reactive<Record<AuditStatus, number>>({ pending: 0, approved: 0, rejected: 0 })
/** 清单逐项入场的起步时机：它不参与装配，所以只等面板让开，不等哪一块落座（见模板里的说明）。 */
const { revealed } = useRevealed({ seat: false })

const STATUS_TABS: { key: AuditStatus; label: string }[] = [
  { key: 'pending', label: '待审核' },
  { key: 'approved', label: '已通过' },
  { key: 'rejected', label: '已驳回' },
]

const STATUS_META: Record<AuditStatus, { label: string; color: string; bg: string }> = {
  pending: { label: '待审核', color: 'var(--status-unpriced)', bg: 'var(--status-unpriced-bg)' },
  approved: { label: '已通过', color: 'var(--status-done)', bg: 'var(--status-done-bg)' },
  rejected: { label: '已驳回', color: 'var(--err)', bg: 'var(--err-bg)' },
}

/** 未知状态的中性样式：文案留空（由调用方回落到原始文本），颜色走三级文字色。 */
const NEUTRAL_STATUS_META = { label: '', color: 'var(--text-tertiary)', bg: 'transparent' }

/** 状态 → 文案与配色，**带兜底**。
 *
 *  原先这里是 `STATUS_META[item.status]` 直取。库里出现一个前端还不认识的状态值
 *  （后端加了新状态、产物还没更新，或有人手改过库）时它取到 undefined，
 *  紧接着 `.color` 就在渲染函数里抛 TypeError —— 整块列表跟着空白，
 *  而且看不出是「这一行的状态不对」还是「整页都坏了」。
 *  未知值给中性样式 + 原始状态文本，问题留在眼前而不是消失。 */
function statusMeta(value: string): { label: string; color: string; bg: string } {
  return STATUS_META[value as AuditStatus] ?? NEUTRAL_STATUS_META
}

/** 待审核 0 条时给一句解释，否则管理员会以为是页面坏了 */
const emptyHint = computed(() =>
  status.value === 'pending'
    ? '暂无待处理申请'
    : '暂无记录',
)

/** 处理弹窗。approve 时理由选填，reject 时必填 —— 与后端一致
 *  （routes/audit.py 里驳回缺理由直接 400，申请人看到的就是这段字）。 */
const dialog = reactive<{ show: boolean; action: 'approve' | 'reject'; target: AuditRequest | null }>(
  { show: false, action: 'approve', target: null },
)
const note = ref('')

/** 后端 AUDIT_REVIEW_MAX = 200，这里卡在同一个数：多打的字会被后端拒掉，
 *  不如让输入框自己停住。 */
const REVIEW_MAX = 200
/** 申请人那边填的说明下限是 4 个字，驳回理由同理 —— 一个「否」字等于没说。 */
const REJECT_MIN = 2

const canConfirm = computed(() => {
  if (dialog.action === 'approve') return true
  return note.value.trim().length >= REJECT_MIN
})

/** 切页签先清空再读：骨架屏的条件是 loading && !list.length，不清的话
 *  等待期渲染的是上一个页签的条目 —— 慢网时足以让人把「已通过」读成「已驳回」，
 *  而且请求失败时旧条目会一直挂在错误页签下面。 */
function switchStatus(): void {
  list.value = []
  void load()
}

async function load(silent = false): Promise<void> {
  if (!silent) loading.value = true
  try {
    const data = await auditApi.staffList(status.value)
    list.value = data.requests
    for (const key of AUDIT_STATUSES) counts[key] = data.counts?.[key] ?? 0
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '审核申请读取失败')
  } finally {
    loading.value = false
  }
}

function openDialog(item: AuditRequest, action: 'approve' | 'reject'): void {
  dialog.target = item
  dialog.action = action
  // 改判时把已有的处理备注带出来，管理员通常是补充说明而不是重写
  note.value = item.review_note ?? ''
  dialog.show = true
}

async function confirm(): Promise<void> {
  const target = dialog.target
  if (!target || !canConfirm.value) return
  reviewing.value = true
  try {
    await auditApi.review(target.id, dialog.action, note.value.trim())
    message.success(dialog.action === 'approve' ? '已通过 · 该学号可注册' : '驳回已登记')
    dialog.show = false
    // 处理完刷新：这条会从当前页签消失（待审核 → 已通过/已驳回），三个角标也跟着变。
    await load(true)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '提交未完成 · 稍后重试')
  } finally {
    reviewing.value = false
  }
}

onMounted(load)
</script>

<template>
  <div>
    <PageHeader title="身份审核" subtitle="名单外学号 · 人工放行">
      <template #actions>
        <NButton size="small" quaternary :loading="loading" @click="load()">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <!-- 横幅原先是两句连读的说明。拆成「键 ···· 值」四行，sm 起排两列：
         读的人要的是「通过之后给什么、不给什么」，逐条对照比一句长话快。
         仍留在 NAlert 里 —— 它是一条告知，不是一份数据，不该换成面板。
         它不是 .panel，装配序列认不出来：挂上 data-asm，让它跟着下面的清单一起入位。 -->
    <NAlert type="info" :bordered="false" class="mb-4" :show-icon="true" data-asm>
      <div class="grid gap-x-10 gap-y-2 sm:grid-cols-2">
        <div class="field field--cn">
          <span class="field__k">通过</span>
          <span class="field__lead" />
          <span class="field__v">只给「用该学号注册」的资格</span>
        </div>
        <div class="field field--cn">
          <span class="field__k">账号</span>
          <span class="field__lead" />
          <span class="field__v">仍由本人注册 · 不设密码 · 不自动建号</span>
        </div>
        <div class="field field--cn">
          <span class="field__k">一个学号</span>
          <span class="field__lead" />
          <span class="field__v">一条记录</span>
        </div>
        <div class="field field--cn">
          <span class="field__k">处理过的</span>
          <span class="field__lead" />
          <span class="field__v">可改判</span>
        </div>
      </div>
    </NAlert>

    <NTabs v-model:value="status" type="line" animated @update:value="switchStatus">
      <NTabPane v-for="tab in STATUS_TABS" :key="tab.key" :name="tab.key">
        <template #tab>
          <span class="inline-flex items-center gap-1.5">
            {{ tab.label }}
            <span
              class="px-1.5 py-px text-2xs font-bold"
              :style="{
                // 计数为 0 时刻意弱化（标签名本身已经说明了这一栏是什么），走三级文字色：
                // 四级墨压在纸底上不到 3:1，数字本身就没了；弱化靠降一档，不靠读不出。
                // 原先的 var(--ink-4) 不存在，静默失效 —— 0 会显示成和计数非 0 一样的颜色。
                color: counts[tab.key] ? statusMeta(tab.key).color : 'var(--text-tertiary)',
                backgroundColor: counts[tab.key] ? statusMeta(tab.key).bg : 'transparent',
              }"
            >
              <!-- 页签上的计数是裸的量：滚动读数（处理完一条，数字从上一个数摆过去）。 -->
              <RollReadout :value="counts[tab.key]" />
            </span>
          </span>
        </template>

        <Transition
          mode="out-in"
          enter-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          enter-from-class="opacity-0"
          leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          leave-to-class="opacity-0"
        >
        <div v-if="loading && !list.length" key="loading" class="flex flex-col gap-2">
          <NSkeleton v-for="index in 3" :key="index" height="104px" :sharp="false" />
        </div>

        <div v-else-if="!list.length" key="empty" class="panel flex flex-col items-center gap-3 py-12">
          <EmptyState code="00 / NO REQUEST" :title="emptyHint" hint="学生提交的申请在此列示" />
        </div>

        <!-- 清单逐项入场（.motion-stagger），与上面的横幅同一拍起步。
             这份清单**不参与装配**（data-asm-skip）：它的每一项是 .panel，留在装配序列里的话
             装配按块给它们排一次入位，而装配窗口到点摘类的那一刻，这里的错峰动画会从头再播一遍
             （元素的 animation-name 从装配那一支换回 motion-enter，浏览器会新建一段动画）——
             清单落座之后又整列闪一次。两套入位只能留一套，留给能管「切页签之后」的这一套。
             代价是首屏那一批要自己等露面：数据多半在换场盖着的时候就到了，那时播出来没人看见，
             所以露面之前先占位不显示，等面板让开（revealed）再换上错峰入场；
             减少动效下退成一次淡入（base.css 里 .motion-stagger 那一段）。 -->
        <TransitionGroup
          v-else
          key="populated"
          tag="ul"
          class="flex flex-col gap-3"
          data-asm-skip
          :class="staggerClass(revealed)"
          enter-active-class="transition duration-[var(--motion-dur-base)] ease-out"
          enter-from-class="opacity-0 translate-x-1"
          leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          leave-to-class="opacity-0"
          move-class="transition duration-[var(--motion-dur-base)] ease-out"
        >
          <li v-for="item in list" :key="item.id" class="panel p-4">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="font-heading text-lg font-bold">{{ item.real_name }}</span>
                  <span class="font-mono text-sm text-ink-3">{{ item.student_id }}</span>
                  <span
                    class="px-2 py-0.5 text-xs font-bold"
                    :style="{
                      color: statusMeta(item.status).color,
                      backgroundColor: statusMeta(item.status).bg,
                    }"
                  >
                    {{ item.status_label ?? (statusMeta(item.status).label || item.status) }}
                  </span>
                  <span v-if="item.reviewer_nickname" class="tech-label text-ink-3 tech-label--cn text-xs">
                    由 {{ item.reviewer_nickname }} 处理
                  </span>
                  <span v-else class="tech-label text-ink-3 text-2xs">#{{ item.id }}</span>
                </div>

                <p class="mt-2 text-xs text-ink-3">
                  {{ CONTACT_LABELS[item.contact_type] }}：
                  <span class="font-mono">{{ item.contact }}</span>
                </p>
                <p class="mt-1 text-xs text-ink-3">提交于 {{ fullTime(item.create_time) }}</p>
              </div>

              <div class="flex shrink-0 items-center gap-2">
                <template v-if="item.status === 'pending'">
                  <!-- 卡片里的「通过」是默认按钮而不是主按钮：一屏可以同时挂着十几张
                       待审卡，每张一颗黄的，就不再有「主推进动作」这回事。这一屏唯一的
                       主按钮在确认弹窗里（「确认通过」）。 -->
                  <NButton size="small" @click="openDialog(item, 'approve')">
                    <template #icon><Check :size="14" /></template>
                    通过
                  </NButton>
                  <NButton size="small" quaternary @click="openDialog(item, 'reject')">
                    <template #icon><X :size="14" /></template>
                    驳回
                  </NButton>
                </template>
                <NButton
                  v-else
                  size="small"
                  quaternary
                  @click="openDialog(item, item.status === 'approved' ? 'reject' : 'approve')"
                >
                  <template #icon><Undo2 :size="14" /></template>
                  改判为{{ item.status === 'approved' ? '驳回' : '通过' }}
                </NButton>
              </div>
            </div>

            <div v-if="item.note" class="mt-3 border-l-2 pl-3 text-sm leading-6" style="border-color: var(--border)">
              <div class="tech-label mb-1 text-ink-3 tech-label--cn text-xs">申请人说明</div>
              <p class="whitespace-pre-wrap break-words">{{ item.note }}</p>
            </div>

            <div
              v-if="item.review_note"
              class="mt-3 px-3 py-2 text-sm leading-6"
              :style="{
                backgroundColor: STATUS_META[item.status].bg,
                color: STATUS_META[item.status].color,
              }"
            >
              <span class="tech-label tech-label--cn text-xs">处理备注</span>
              <p class="mt-1 whitespace-pre-wrap break-words">{{ item.review_note }}</p>
              <!-- 处理时刻压在状态色的底上：不再叠 opacity，状态色退到八成后
                   压自己的浅底只剩 4:1 上下，12px 的数字读不稳。 -->
              <p v-if="item.review_time" class="mt-1 text-2xs">
                {{ fullTime(item.review_time) }}
              </p>
            </div>
          </li>
        </TransitionGroup>
        </Transition>
      </NTabPane>
    </NTabs>

    <NModal
      v-model:show="dialog.show"
      preset="card"
      class="max-w-[480px]"
      :title="dialog.action === 'approve' ? '通过审核申请' : '驳回审核申请'"
      :bordered="false"
      :mask-closable="false"
    >
      <template v-if="dialog.target">
        <p class="mb-3 text-sm leading-6 text-ink-3">
          <span class="font-heading font-bold text-ink">{{ dialog.target.real_name }}</span>
          <span class="mx-1.5 font-mono">{{ dialog.target.student_id }}</span>
          ·
          {{ CONTACT_LABELS[dialog.target.contact_type] }}
          <span class="font-mono">{{ dialog.target.contact }}</span>
        </p>

        <NAlert v-if="dialog.action === 'approve'" type="default" :bordered="false" class="mb-3">
          通过后该学号可注册。备注选填，将一并展示给申请人。
        </NAlert>
        <NAlert v-else type="warning" :bordered="false" class="mb-3">
          驳回必须填理由，<strong>申请人看得到</strong>：写清缺什么、去哪补。
          「不符合条件」只会让对方再提交一次。
        </NAlert>

        <NInput
          v-model:value="note"
          type="textarea"
          :rows="3"
          :maxlength="REVIEW_MAX"
          show-count
          :placeholder="
            dialog.action === 'approve'
              ? '例：已核对 2025 级新生名单，属实'
              : '例：名单里这个学号对应的是「李四」，确认是否填错'
          "
        />
      </template>

      <template #footer>
        <div class="flex justify-end gap-2">
          <NButton quaternary @click="dialog.show = false">取消</NButton>
          <NButton
            :type="dialog.action === 'approve' ? 'primary' : 'error'"
            class="!font-bold"
            :loading="reviewing"
            :disabled="!canConfirm"
            :title="dialog.action === 'reject' && !canConfirm
              ? `驳回必须填理由 · 至少 ${REJECT_MIN} 个字`
              : undefined"
            @click="confirm"
          >
            <template #icon>
              <component :is="dialog.action === 'approve' ? ClipboardCheck : X" :size="15" />
            </template>
            {{ dialog.action === 'approve' ? '确认通过' : '确认驳回' }}
          </NButton>
        </div>
      </template>
    </NModal>
  </div>
</template>
