import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import PasswordChangePanel from './PasswordChangePanel.vue'

// 组件接了动效（改成功时的合闸线），而 composables/reduced-motion.ts 在模块加载时就会问一次
// matchMedia —— jsdom 没有这个接口。vi.hoisted 保证补丁早于上面那行组件导入（口径同 PrinterManager.test.ts）。
vi.hoisted(() => {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
})

const mocks = vi.hoisted(() => ({
  changePassword: vi.fn(),
  notify: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('@/api/endpoints', () => ({
  authApi: { changePassword: mocks.changePassword },
}))
vi.mock('@/composables/feedback', () => ({ notify: mocks.notify }))

const stubs = vi.hoisted(() => ({
  NInput: {
    name: 'NInput',
    props: ['value'],
    emits: ['update:value'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)">',
  },
  NButton: {
    name: 'NButton',
    props: ['disabled', 'loading'],
    emits: ['click'],
    template: '<button :disabled="disabled || loading" @click="$emit(\'click\')"><slot /></button>',
  },
}))

vi.mock('naive-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('naive-ui')>()
  return { ...actual, ...stubs }
})

function mountPanel(): VueWrapper {
  return mount(PasswordChangePanel, {
    props: { nickname: 'Alice123', studentId: '20260001' },
    global: { stubs },
  })
}

function actionButton(wrapper: VueWrapper) {
  return wrapper.getComponent({ name: 'NButton' })
}

async function fillValid(wrapper: VueWrapper): Promise<void> {
  const inputs = wrapper.findAll('input')
  await inputs[0]!.setValue('Oldpass1')
  await inputs[1]!.setValue('Newpass123')
  await inputs[2]!.setValue('Newpass123')
}

describe('PasswordChangePanel', () => {
  beforeEach(() => {
    mocks.changePassword.mockReset()
    mocks.changePassword.mockResolvedValue({ msg: '密码已修改' })
    mocks.notify.success.mockReset()
    mocks.notify.error.mockReset()
  })

  it('三个框全空时不显示必填错误，提交按钮保持禁用', () => {
    const wrapper = mountPanel()
    expect(wrapper.text()).not.toContain('当前密码为必填')
    expect(actionButton(wrapper).props('disabled')).toBe(true)
  })

  it('新密码等于响应式更新的昵称时禁止提交', async () => {
    const wrapper = mountPanel()
    await wrapper.setProps({ nickname: 'Newpass123', studentId: '20260001' })
    await fillValid(wrapper)
    expect(wrapper.text()).toContain('新密码不可与昵称或学号相同')
    expect(actionButton(wrapper).props('disabled')).toBe(true)
    expect(mocks.changePassword).not.toHaveBeenCalled()
  })

  it('合法提交只传当前密码与新密码，成功后清空三个框', async () => {
    const wrapper = mountPanel()
    await fillValid(wrapper)
    await actionButton(wrapper).trigger('click')
    await flushPromises()
    expect(mocks.changePassword).toHaveBeenCalledWith('Oldpass1', 'Newpass123')
    expect(wrapper.findAll('input').map((input) => input.element.value)).toEqual(['', '', ''])
    expect(mocks.notify.success).toHaveBeenCalledWith('密码已修改')
  })

  it('确认框 Enter 与按钮走同一提交路径', async () => {
    const wrapper = mountPanel()
    await fillValid(wrapper)
    await wrapper.findAll('input')[2]!.trigger('keydown.enter')
    await flushPromises()
    expect(mocks.changePassword).toHaveBeenCalledTimes(1)
  })

  it('失败时保留输入并显示服务端消息', async () => {
    mocks.changePassword.mockRejectedValue(new ApiError('当前密码不正确', 400, 400))
    const wrapper = mountPanel()
    await fillValid(wrapper)
    await actionButton(wrapper).trigger('click')
    await flushPromises()
    expect(wrapper.findAll('input').map((input) => input.element.value)).toEqual([
      'Oldpass1', 'Newpass123', 'Newpass123',
    ])
    expect(mocks.notify.error).toHaveBeenCalledWith('当前密码不正确')
  })
})
