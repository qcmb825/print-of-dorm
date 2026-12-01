import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Order } from '@/api/types'
import OrderParamsDialog from './OrderParamsDialog.vue'

const mocks = vi.hoisted(() => ({
  loadPriceTable: vi.fn(),
  updateParams: vi.fn(),
  message: {
    success: vi.fn(),
    error: vi.fn(),
  },
}))

vi.mock('@/api/endpoints', () => ({
  priceTableApi: { load: mocks.loadPriceTable },
  staffOrderApi: { updateParams: mocks.updateParams },
}))

const stubs = vi.hoisted(() => ({
  NModal: {
    name: 'NModal',
    props: ['show'],
    template: '<div v-if="show"><slot /><slot name="footer" /></div>',
  },
  NSelect: {
    name: 'NSelect',
    props: ['value', 'options'],
    emits: ['update:value'],
    template: '<div class="param-grade" />',
  },
  NInputNumber: {
    name: 'NInputNumber',
    props: ['value', 'size'],
    emits: ['update:value'],
    template: '<input class="param-copies" type="number" :value="value">',
  },
  NRadioGroup: {
    name: 'NRadioGroup',
    props: ['value'],
    emits: ['update:value'],
    template: '<div><slot /></div>',
  },
  NRadioButton: {
    name: 'NRadioButton',
    props: ['value', 'disabled'],
    template: '<span><slot /></span>',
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
  return { ...actual, ...stubs, useMessage: () => mocks.message }
})

function makeOrder(): Order {
  return {
    id: 21,
    filename: '两份文件',
    color_type: 'black',
    duplex: 'single',
    remark: null,
    status: '待打印',
    pickup_code: '23456',
    user_id: 1,
    claimed_by: 2,
    create_time: '2026-12-01 10:00:00',
    copies: 2,
    price_item_id: 4,
    files: [
      {
        id: 11,
        filename: '第一份.pdf',
        size: 100,
        pages: 2,
        copies: null,
        duplex: null,
        price_item_id: null,
      },
      {
        id: 12,
        filename: '第二份.pdf',
        size: 200,
        pages: 4,
        copies: 3,
        duplex: 'double',
        price_item_id: 9,
      },
    ],
  }
}

function mountDialog(): VueWrapper {
  return mount(OrderParamsDialog, {
    props: { order: makeOrder() },
    global: { stubs },
  })
}

function actionButton(wrapper: VueWrapper, text: string) {
  const button = wrapper.findAll('button').find((entry) => entry.text() === text)
  expect(button, `找不到按钮：${text}`).toBeDefined()
  return button!
}

describe('OrderParamsDialog', () => {
  beforeEach(() => {
    mocks.loadPriceTable.mockReset()
    mocks.loadPriceTable.mockResolvedValue({
      items: [
        { id: 4, label: 'A4 · 黑白', price_double: 0.2 },
        { id: 9, label: 'A4 · 彩色', price_double: null },
      ],
    })
    mocks.updateParams.mockReset()
    mocks.updateParams.mockResolvedValue({ changed: true })
    mocks.message.success.mockReset()
    mocks.message.error.mockReset()
  })

  it('按文件行优先、订单级回退生成保存 payload', async () => {
    const wrapper = mountDialog()
    await flushPromises()
    const copies = wrapper.findAllComponents({ name: 'NInputNumber' })
    const grades = wrapper.findAllComponents({ name: 'NSelect' })
    const duplexes = wrapper.findAllComponents({ name: 'NRadioGroup' })
    expect(copies.map((input) => input.props('value'))).toEqual([2, 3])
    expect(grades.map((select) => select.props('value'))).toEqual([4, 9])
    expect(duplexes.map((group) => group.props('value'))).toEqual(['single', 'double'])

    await actionButton(wrapper, '保存').trigger('click')
    await flushPromises()
    expect(mocks.updateParams).toHaveBeenCalledWith(21, {
      files: [
        { file_id: 11, copies: 2, duplex: 'single', price_item_id: 4 },
        { file_id: 12, copies: 3, duplex: 'double', price_item_id: 9 },
      ],
    })
    expect(mocks.message.success).toHaveBeenCalledWith('参数已更新 · 已留痕')
    expect(wrapper.emitted('saved')).toHaveLength(1)
  })

  it('草稿修改会进入 payload，取消只发出 close', async () => {
    const wrapper = mountDialog()
    await flushPromises()
    wrapper.findAllComponents({ name: 'NInputNumber' })[0]!.vm.$emit('update:value', 6)
    wrapper.findAllComponents({ name: 'NSelect' })[0]!.vm.$emit('update:value', 9)
    wrapper.findAllComponents({ name: 'NRadioGroup' })[0]!.vm.$emit('update:value', 'double')
    await wrapper.vm.$nextTick()
    await actionButton(wrapper, '保存').trigger('click')
    await flushPromises()
    expect(mocks.updateParams).toHaveBeenLastCalledWith(21, {
      files: [
        { file_id: 11, copies: 6, duplex: 'double', price_item_id: 9 },
        { file_id: 12, copies: 3, duplex: 'double', price_item_id: 9 },
      ],
    })

    await actionButton(wrapper, '取消').trigger('click')
    expect(wrapper.emitted('close')).toHaveLength(1)
  })

  it('mixed 订单不会把混合写成某一份的 duplex', async () => {
    const order = makeOrder()
    order.duplex = 'mixed'
    order.files = [order.files![0]!]
    const wrapper = mount(OrderParamsDialog, {
      props: { order },
      global: { stubs },
    })
    await flushPromises()
    expect(wrapper.getComponent({ name: 'NRadioGroup' }).props('value')).toBe('single')
  })
})
