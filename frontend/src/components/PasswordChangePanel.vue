<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { KeyRound } from '@lucide/vue'
import { NButton, NInput } from 'naive-ui'
import { ApiError } from '@/api/client'
import { authApi } from '@/api/endpoints'
import { notify } from '@/composables/feedback'
import { ackLine } from '@/composables/page-motion'
import { passwordIssue } from '@/utils/validators'

const props = defineProps<{
  nickname: string
  studentId: string
}>()

const savingPassword = ref(false)
const passwordForm = reactive({ current: '', next: '', confirm: '' })
/** 这一块面板本体：改成功时合闸线画在它的上缘。 */
const panel = ref<HTMLElement | null>(null)

const passwordIssueText = computed<string | null>(() => {
  if (!passwordForm.current) return '当前密码为必填'
  const bad = passwordIssue(passwordForm.next)
  if (bad) return bad
  // 与后端规则一致：新密码不能等于昵称或学号。
  if (passwordForm.next === props.nickname || passwordForm.next === props.studentId) {
    return '新密码不可与昵称或学号相同'
  }
  if (passwordForm.next !== passwordForm.confirm) return '两次输入的新密码不一致'
  return null
})

/** 三个框全空时不提示，避免刚进页面就显示一条错误。 */
const passwordTouched = computed(
  () => !!(passwordForm.current || passwordForm.next || passwordForm.confirm),
)

const passwordReady = computed(
  () => !!(passwordForm.current && passwordForm.next && passwordForm.confirm),
)

async function changePassword(): Promise<void> {
  if (passwordIssueText.value || savingPassword.value) return
  savingPassword.value = true
  try {
    const response = await authApi.changePassword(passwordForm.current, passwordForm.next)
    passwordForm.current = ''
    passwordForm.next = ''
    passwordForm.confirm = ''
    notify.success(response.msg || '密码已修改')
    // 办成了：面板上缘自左向右亮一条合闸线（与设置页另外两块保存成功是同一个动作）。
    ackLine(panel.value)
  } catch (error) {
    notify.error(error instanceof ApiError ? error.message : '密码修改未生效 · 稍后重试')
  } finally {
    savingPassword.value = false
  }
}
</script>

<template>
  <!-- 宽度收在 .measure 里：这是设置页的一块表单，与其余几块同宽、同左缘。 -->
  <section ref="panel" class="panel panel-raised measure mb-3 p-3.5 sm:p-4">
    <h2 class="mb-3 flex items-center gap-1.5 font-heading text-base font-bold">
      <KeyRound :size="15" />
      修改密码
    </h2>

    <div class="grid gap-3 sm:grid-cols-3">
      <label class="flex flex-col gap-1">
        <span class="tech-label text-ink-3 tech-label--cn text-xs">当前密码</span>
        <NInput
          v-model:value="passwordForm.current"
          type="password"
          show-password-on="click"
          :maxlength="64"
          placeholder="当前密码"
          autocomplete="current-password"
        />
      </label>
      <label class="flex flex-col gap-1">
        <span class="tech-label text-ink-3 tech-label--cn text-xs">新密码</span>
        <NInput
          v-model:value="passwordForm.next"
          type="password"
          show-password-on="click"
          :maxlength="64"
          placeholder="8-64 位 · 需含字母与数字"
          autocomplete="new-password"
        />
      </label>
      <label class="flex flex-col gap-1">
        <span class="tech-label text-ink-3 tech-label--cn text-xs">确认新密码</span>
        <NInput
          v-model:value="passwordForm.confirm"
          type="password"
          show-password-on="click"
          :maxlength="64"
          placeholder="再输一次"
          autocomplete="new-password"
          @keydown.enter="changePassword"
        />
      </label>
    </div>

    <!-- 这一屏（设置页）只留一颗主按钮 —— 「账号资料」的保存资料。这一颗改默认按钮：
         白面 + 墨框照样说明「这一颗可以按」，同屏不再出现第二块琥珀面。 -->
    <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
      <p class="m-0 text-xs leading-5 text-ink-3">
        <template v-if="passwordTouched && passwordIssueText">{{ passwordIssueText }}</template>
        <template v-else>改完当前设备保持登录 · 其他设备会下线。</template>
      </p>
      <NButton
        :loading="savingPassword"
        :disabled="!!passwordIssueText || !passwordReady"
        @click="changePassword"
      >
        修改密码
      </NButton>
    </div>

    <!-- 两句解释改成规格行：其他设备会怎样、密码怎么存，各占一行。 -->
    <div class="mt-3 flex flex-col gap-1.5">
      <div class="field field--cn">
        <span class="field__k">其他设备</span>
        <span class="field__lead" />
        <span class="field__v">含此前复制出去的登录状态 · 会一起登出</span>
      </div>
      <div class="field field--cn">
        <span class="field__k">密码</span>
        <span class="field__lead" />
        <span class="field__v">只存哈希 · 管理员也看不到原文</span>
      </div>
    </div>
  </section>
</template>
