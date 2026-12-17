import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/client'
import type { Order } from '@/api/types'
import OrderPriceDialog from './OrderPriceDialog.vue'

// 弹窗接了动效（预估价滚动），而 composables/reduced-motion.ts 在模块加载时就会问一次
// matchMedia —— jsdom 没有这个接口。vi.hoisted 保证补丁早于上面那行组件导入。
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
  price: vi.fn(),
  message: {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
  },
}))

vi.mock('@/api/endpoints', () => ({
  staffOrderApi: { price: mocks.price },
}))

const stubs = vi.hoisted(() => ({
  NModal: {
    name: 'NModal',
    props: ['show'],
    template: '<div v-if="show"><slot /><slot name="footer" /></div>',
  },
  NInput: {
    name: 'NInput',
    props: ['value', 'size'],
    emits: ['update:value'],
    template: '<input :value="value" @input="$emit(\'update:value\', $event.target.value)">',
  },
  NButton: {
    name: 'NButton',
    props: ['disabled', 'loading'],
    emits: ['click'],
    template: '<button :disabled="disabled || loading" @click="$emit(\'click\')"><slot /></button>',
  },
  NAlert: { name: 'NAlert', template: '<div><slot /></div>' },
}))

vi.mock('naive-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('naive-ui')>()
  return { ...actual, ...stubs, useMessage: () => mocks.message }
})

function makeOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 7,
    filename: '作业.pdf',
    color_type: 'black',
    duplex: 'single',
    remark: null,
    status: '待计费',
    pickup_code: '12345',
    user_id: 1,
    claimed_by: 2,
    create_time: '2026-12-01 10:00:00',
    price: null,
    est_price: 3.5,
    est_pages: 2,
    copies: 1,
    paper_name: 'A4',
    ...overrides,
  }
}

function mountDialog(order: Order): VueWrapper {
  return mount(OrderPriceDialog, {
    props: { order },
    global: { stubs },
  })
}

function actionButton(wrapper: VueWrapper, text: string) {
  const button = wrapper.findAll('button').find((entry) => entry.text() === text)
  expect(button, `找不到按钮：${text}`).toBeDefined()
  return button!
}

describe('OrderPriceDialog', () => {
  beforeEach(() => {
    mocks.price.mockReset()
    mocks.price.mockResolvedValue({ code: 0 })
    mocks.message.success.mockReset()
    mocks.message.error.mockReset()
    mocks.message.warning.mockReset()
  })

  it('未计费时预填预估价', () => {
    const wrapper = mountDialog(makeOrder())
    expect(wrapper.get('input').element.value).toBe('3.50')
  })

  it('已有金额时预填当前金额而不是预估价', () => {
    const wrapper = mountDialog(makeOrder({ price: 9, est_price: 1.25 }))
    expect(wrapper.get('input').element.value).toBe('9.00')
    expect(wrapper.text()).toContain('当前 ¥9.00')
  })

  it('非法金额显示原校验文案且不能提交', async () => {
    const wrapper = mountDialog(makeOrder())
    await wrapper.get('input').setValue('abc')
    expect(wrapper.text()).toContain('金额格式无效 · 上限 99999.99 / 最多两位小数')
    expect(actionButton(wrapper, '确认计费').attributes('disabled')).toBeDefined()
    expect(mocks.price).not.toHaveBeenCalled()
  })

  it('成功时提交十进制字符串并发出 saved', async () => {
    const wrapper = mountDialog(makeOrder())
    await wrapper.get('input').setValue('4.25')
    await actionButton(wrapper, '确认计费').trigger('click')
    await flushPromises()
    expect(mocks.price).toHaveBeenCalledWith(7, '4.25')
    expect(mocks.message.success).toHaveBeenCalledWith('单号 12345 · 已计费 ¥4.25')
    expect(wrapper.emitted('saved')).toHaveLength(1)
    expect(wrapper.emitted('failed')).toBeUndefined()
  })

  it('失败时保留弹窗并发出 failed 供父页刷新', async () => {
    mocks.price.mockRejectedValue(new ApiError('金额刚被他人修改', 409, 409))
    const wrapper = mountDialog(makeOrder())
    await actionButton(wrapper, '确认计费').trigger('click')
    await flushPromises()
    expect(mocks.message.error).toHaveBeenCalledWith('金额刚被他人修改')
    expect(wrapper.emitted('failed')).toHaveLength(1)
    expect(wrapper.emitted('saved')).toBeUndefined()
  })
})
