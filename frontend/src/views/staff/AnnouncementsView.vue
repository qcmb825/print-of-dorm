<script setup lang="ts">
/** 公告管理：发布、编辑、启停、删除。
 *  正文按纯文本渲染（Vue 插值默认转义），字体只收后端白名单里的键 —— 绝不把管理员输入当 HTML。 */
import { computed, onMounted, reactive, ref } from 'vue'
import { Eye, MapPin, Megaphone, Pencil, Plus, RefreshCw, Trash2 } from '@lucide/vue'
import {
  NButton,
  NColorPicker,
  NFormItem,
  NInput,
  NInputNumber,
  NSelect,
  NSkeleton,
  NSwitch,
  useMessage,
} from 'naive-ui'
import { ApiError } from '@/api/client'
import { announcementApi, sitePickupApi, type AnnouncementPayload } from '@/api/endpoints'
import { ANNOUNCE_FONTS, type AnnounceFont, type Announcement } from '@/api/types'
import EmptyState from '@/components/EmptyState.vue'
import PageHeader from '@/components/PageHeader.vue'
import { confirmAction } from '@/composables/feedback'
import { useAnnouncementStore } from '@/stores/announcement'
import { needsInkFallback } from '@/theme/color'
import { readPaperTokens } from '@/theme/paper'
import { shortTime } from '@/utils/format'
import { ackLine } from '@/composables/page-motion'

const message = useMessage()
const announcementStore = useAnnouncementStore()

/** 编辑区与取件信息那两块面板：保存成功后让面板上缘走一遍合闸线（ackLine，
 *  见 composables/page-motion）。 */
const publishPanel = ref<HTMLElement | null>(null)
const pickupPanel = ref<HTMLElement | null>(null)

const list = ref<Announcement[]>([])
const loading = ref(true)
const saving = ref(false)
const editingId = ref<number | null>(null)

const form = reactive<AnnouncementPayload>({
  content: '',
  font_family: 'system',
  font_size: 15,
  // 与后端 _parse_announcement() 的默认值保持一致（那边也是 #1f2328）
  font_color: '#1f2328',
})

const fontOptions = (Object.keys(ANNOUNCE_FONTS) as AnnounceFont[]).map((key) => ({
  label: ANNOUNCE_FONTS[key].label,
  value: key,
}))

const previewFont = computed(() => ({
  fontFamily: ANNOUNCE_FONTS[form.font_family].css,
  fontSize: `${form.font_size}px`,
}))

/** 预览就一张：界面锁定亮色，纸面只有一套。
 *  曾经渲染深浅两张 —— 那是暗色还在时为了「落在另一套主题上被兜底换掉的颜色
 *  不能成惊喜」；暗色废弃后第二张永远是第一张的副本。 */
const preview = computed(() => {
  const tokens = readPaperTokens()
  const overridden = needsInkFallback(tokens.paper, form.font_color, form.font_size)
  return {
    paper: tokens.paper,
    line: tokens.line,
    ink: overridden ? tokens.ink : form.font_color,
    overridden,
  }
})

const canSubmit = computed(() => form.content.trim().length > 0 && !saving.value)

function resetForm(): void {
  editingId.value = null
  form.content = ''
  form.font_family = 'system'
  form.font_size = 15
  form.font_color = '#1f2328'
}

async function load(silent = false): Promise<void> {
  if (!silent) loading.value = true
  try {
    const data = await announcementApi.list()
    list.value = data.announcements
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '公告读取失败')
  } finally {
    loading.value = false
  }
}

/** 发布或保存编辑，然后同步顶部公告条 */
async function submit(): Promise<void> {
  if (!canSubmit.value) return
  saving.value = true
  const payload: AnnouncementPayload = {
    content: form.content.trim(),
    font_family: form.font_family,
    font_size: form.font_size,
    font_color: form.font_color,
  }
  try {
    if (editingId.value === null) {
      await announcementApi.create(payload)
      message.success('公告已发布 · 旧公告已停用')
    } else {
      await announcementApi.update(editingId.value, payload)
      message.success('公告已更新')
    }
    resetForm()
    await load(true)
    await announcementStore.load()
    ackLine(publishPanel.value)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '保存未生效')
  } finally {
    saving.value = false
  }
}

function startEdit(item: Announcement): void {
  editingId.value = item.id
  form.content = item.content
  form.font_family = item.font_family
  form.font_size = item.font_size
  form.font_color = item.font_color
}

async function toggleActive(item: Announcement): Promise<void> {
  const next = item.is_active !== 1
  try {
    await announcementApi.setActive(item.id, next)
    message.success(next ? '公告已启用 · 学生端可见' : '公告已停用 · 学生端不再显示')
    await load(true)
    await announcementStore.load()
  } catch (error) {
    message.error(
      error instanceof ApiError
        ? error.message
        : next
          ? '启用未完成 · 稍后重试'
          : '停用未完成 · 稍后重试',
    )
  }
}

async function remove(item: Announcement): Promise<void> {
  const ok = await confirmAction({
    title: '删除公告',
    content: '公告将被删除，不可撤销。',
    positiveText: '删除',
  })
  if (!ok) return
  try {
    await announcementApi.remove(item.id)
    message.success('公告已删除')
    if (editingId.value === item.id) resetForm()
    await load(true)
    await announcementStore.load()
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '删除未生效')
  }
}

/* ---------- 站点取件信息 ----------
 *  存 site_assets 的两列（routes/bot_hint.py 的 GET/PUT /api/site-pickup）。
 *  表单回填的是**库里实际存的值**（服务端不套 env 兜底）—— 把兜底值显示成已存值，
 *  管理员随手一保存就把环境变量变成了数据，那是第二处真相的长法。 */
const pickupForm = reactive<{ pickup_place: string; pickup_hours: string }>({
  pickup_place: '',
  pickup_hours: '',
})
const pickupSaving = ref(false)
const pickupLoaded = ref(false)

async function loadPickup(): Promise<void> {
  try {
    const data = await sitePickupApi.get()
    pickupForm.pickup_place = data.pickup_place ?? ''
    pickupForm.pickup_hours = data.pickup_hours ?? ''
    pickupLoaded.value = true
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '取件信息读取失败')
  }
}

async function savePickup(): Promise<void> {
  if (pickupSaving.value) return
  pickupSaving.value = true
  try {
    await sitePickupApi.save({
      pickup_place: pickupForm.pickup_place.trim() || null,
      pickup_hours: pickupForm.pickup_hours.trim() || null,
    })
    message.success('取件信息已保存 · 学生端可取件卡片与取件邮件同步生效')
    await loadPickup()
    ackLine(pickupPanel.value)
  } catch (error) {
    message.error(error instanceof ApiError ? error.message : '保存未生效')
  } finally {
    pickupSaving.value = false
  }
}

onMounted(() => {
  void load()
  void loadPickup()
})
</script>

<template>
  <div>
    <PageHeader title="公告管理" subtitle="单条生效 · 发布新公告将停用旧公告">
      <template #actions>
        <NButton size="small" quaternary :loading="loading" @click="load()">
          <template #icon><RefreshCw :size="15" /></template>
          刷新
        </NButton>
      </template>
    </PageHeader>

    <div class="grid gap-4 lg:grid-cols-[minmax(320px,420px)_1fr]">
      <!-- 编辑区跨两行：取件信息与历史列表依次落在右栏，避免第三个自动放置项跑到左下。 -->
      <section ref="publishPanel" class="panel h-fit p-4 lg:row-span-2">
        <h3 class="mb-3 flex items-center gap-2 font-heading text-base font-bold">
          <component :is="editingId === null ? Plus : Pencil" :size="15" style="color: var(--accent-text)" />
          {{ editingId === null ? '发布新公告' : `编辑公告 #${editingId}` }}
        </h3>

        <NFormItem label="公告内容" :show-feedback="false">
          <NInput
            v-model:value="form.content"
            type="textarea"
            :maxlength="500"
            show-count
            :autosize="{ minRows: 3, maxRows: 6 }"
            placeholder="例：今晚 22:00-23:00 打印点维护，暂停取件。"
          />
        </NFormItem>

        <div class="grid grid-cols-2 gap-3">
          <NFormItem label="字体" :show-feedback="false">
            <NSelect
              v-model:value="form.font_family"
              :options="fontOptions"
              :consistent-menu-width="false"
            />
          </NFormItem>
          <NFormItem label="字号" :show-feedback="false">
            <NInputNumber v-model:value="form.font_size" :min="12" :max="28" class="!w-full" />
          </NFormItem>
        </div>

        <NFormItem label="文字颜色" :show-feedback="false">
          <NColorPicker v-model:value="form.font_color" :show-alpha="false" :modes="['hex']" />
        </NFormItem>

        <!-- 实时预览：与顶部公告条共用同一套字体映射和同一道对比度判定 -->
        <div class="mb-3">
          <div class="tech-label mb-1.5 flex items-center gap-1.5 text-ink-3 tech-label--cn text-xs">
            <Eye :size="12" />
            预览
          </div>
          <div>
            <div
              class="border p-3"
              :style="{ backgroundColor: preview.paper, borderColor: preview.line }"
            >
              <p class="whitespace-pre-wrap break-words" :style="[previewFont, { color: preview.ink }]">
                {{ form.content.trim() || '公告内容将在此预览' }}
              </p>
            </div>
            <p v-if="preview.overridden" class="mt-1 text-xs text-ink-3">
              对比度不足 · 已回退至主题文字色
            </p>
          </div>
        </div>

        <div class="flex items-center gap-2">
          <!-- 这一屏唯一的主按钮：页面叫「公告管理」，主推进动作就是发布。 -->
          <NButton
            type="primary"
            class="!font-bold"
            :loading="saving"
            :disabled="!canSubmit"
            :title="!form.content.trim() ? '先写公告内容' : undefined"
            @click="submit"
          >
            <template #icon><Megaphone :size="15" /></template>
            {{ editingId === null ? '发布公告' : '保存修改' }}
          </NButton>
          <NButton v-if="editingId !== null" quaternary @click="resetForm">取消编辑</NButton>
        </div>
        <p v-if="editingId === null" class="mt-3 text-xs text-ink-3">
          发布后立即生效 · 上一条公告同时停用。
        </p>
      </section>

      <!-- 站点取件信息：和公告同一页，因为两者回答的是同一个学生问题
           「去哪取、几点能取」。公告是临时的，这两格是常设的。 -->
      <section ref="pickupPanel" class="panel h-fit p-4 measure">
        <h3 class="mb-3 flex items-center gap-2 font-heading text-base font-bold">
          <MapPin :size="15" style="color: var(--accent-text)" />
          取件信息
        </h3>

        <NFormItem label="取件地点" :show-feedback="false">
          <NInput
            v-model:value="pickupForm.pickup_place"
            :maxlength="120"
            show-count
            :disabled="!pickupLoaded"
            placeholder="例：3 号楼宿管室"
          />
        </NFormItem>

        <NFormItem label="取件时间" :show-feedback="false">
          <NInput
            v-model:value="pickupForm.pickup_hours"
            :maxlength="120"
            show-count
            :disabled="!pickupLoaded"
            placeholder="例：8:00–22:00"
          />
        </NFormItem>

        <div class="mt-3 flex items-center gap-2">
          <!-- 默认按钮而不是第二颗主按钮：同一屏只留一颗黄的，已经给了「发布公告」。 -->
          <NButton
            size="small"
            :loading="pickupSaving"
            :disabled="!pickupLoaded"
            :title="!pickupLoaded ? '取件信息还没读到' : undefined"
            @click="savePickup"
          >
            保存取件信息
          </NButton>
        </div>
        <!-- 说明句拆成「键 ···· 值」：两句都是「什么情况下显示在哪」，本来就是规格。 -->
        <div class="mt-3 flex flex-col gap-2">
          <div class="field field--cn">
            <span class="field__k">这两项显示在</span>
            <span class="field__lead" />
            <span class="field__v">学生端的可取件卡片与取件邮件</span>
          </div>
          <div class="field field--cn">
            <span class="field__k">留空</span>
            <span class="field__lead" />
            <span class="field__v">不显示</span>
          </div>
        </div>
      </section>

      <!-- 历史列表。这一块不是 .panel，装配序列认不出来：挂上 data-asm，让它跟着左边两块一起入位。 -->
      <section data-asm>
        <h3 class="mb-3 font-heading text-base font-bold">
          历史公告
          <span class="tech-label ml-2 text-ink-3 tech-label--cn text-xs">最近 50 条</span>
        </h3>

        <div v-if="loading && !list.length" class="flex flex-col gap-2">
          <NSkeleton v-for="index in 3" :key="index" height="92px" :sharp="false" />
        </div>

        <div v-else-if="!list.length" class="panel grid place-items-center py-12">
          <EmptyState code="00 / NO NOTICE" title="暂无公告记录" hint="发布后在此列示">
            <template #icon><Megaphone :size="28" /></template>
          </EmptyState>
        </div>

        <!-- 列表按「生效中 > id 倒序」排：新公告从上方落下，启停后那位「生效中」挪到顶部
             也看得见。每次保存都会整表重拉，按 key 打补丁，所以只有真正变化的项会动。 -->
        <TransitionGroup
          v-else
          tag="ul"
          class="flex list-none flex-col gap-3 p-0"
          enter-active-class="transition duration-[var(--motion-dur-base)] ease-out"
          enter-from-class="opacity-0 translate-x-1"
          leave-active-class="transition duration-[var(--motion-dur-fast)] ease-out"
          leave-to-class="opacity-0"
          move-class="transition duration-[var(--motion-dur-base)] ease-out"
        >
          <!-- 生效中的那一张换成古铜框。写成行内样式而不是 border-* 工具类：
               .panel 的边框声明在 base.css 的 @layer utilities 里、排在 Tailwind 生成的
               工具类之后，同一层同特异度它永远赢 —— border-* 工具类挂上去不起作用
               （原先挂的那句淡琥珀描边因此一直没生效）。 -->
          <li
            v-for="item in list"
            :key="item.id"
            class="panel p-3.5"
            :style="item.is_active === 1 ? { borderColor: 'var(--accent-text)' } : undefined"
          >
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">
                <p class="line-clamp-2 text-sm" :style="{ fontFamily: ANNOUNCE_FONTS[item.font_family]?.css }">
                  {{ item.content }}
                </p>
                <div class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span
                    class="tech-label px-2 py-0.5 tech-label--cn text-xs"
                    :style="
                      item.is_active === 1
                        ? { backgroundColor: 'var(--status-ready-bg)', color: 'var(--status-ready)' }
                        : { backgroundColor: 'var(--muted)', color: 'var(--text-tertiary)' }
                    "
                  >
                    {{ item.is_active === 1 ? '生效中' : '已停用' }}
                  </span>
                  <span class="tnum text-xs text-ink-3">
                    #{{ item.id }} · {{ ANNOUNCE_FONTS[item.font_family]?.label ?? item.font_family }}
                    {{ item.font_size }}px ·
                    <span :style="{ color: item.font_color }">{{ item.font_color }}</span>
                  </span>
                  <span class="text-xs text-ink-3">
                    {{ item.author ?? '系统' }} · {{ shortTime(item.update_time) }}
                  </span>
                </div>
              </div>
              <NSwitch :round="false"
                :value="item.is_active === 1"
                size="small"
                @update:value="toggleActive(item)"
              />
            </div>

            <div class="mt-3 flex items-center gap-1.5 border-t pt-2.5" style="border-color: var(--border)">
              <NButton size="tiny" quaternary @click="startEdit(item)">
                <template #icon><Pencil :size="12" /></template>
                编辑
              </NButton>
              <NButton size="tiny" quaternary @click="remove(item)">
                <template #icon><Trash2 :size="12" /></template>
                删除
              </NButton>
            </div>
          </li>
        </TransitionGroup>
      </section>
    </div>
  </div>
</template>
