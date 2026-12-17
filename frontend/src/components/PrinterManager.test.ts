import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Printer } from '@/api/types'
import PrinterManager from './PrinterManager.vue'

// 组件接了动效（台数读数滚动），而 composables/reduced-motion.ts 在模块加载时就会问一次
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
  create: vi.fn(),
  update: vi.fn(),
  setActive: vi.fn(),
  remove: vi.fn(),
  probe: vi.fn(),
  reload: vi.fn(),
  confirmAction: vi.fn(),
  message: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}))

vi.mock('@/api/endpoints', () => ({
  printersApi: {
    create: mocks.create,
    update: mocks.update,
    setActive: mocks.setActive,
    remove: mocks.remove,
    probe: mocks.probe,
  },
}))
vi.mock('@/composables/feedback', () => ({ confirmAction: mocks.confirmAction }))
vi.mock('@/components/EmptyState.vue', () => ({
  default: { name: 'EmptyState', props: ['title'], template: '<div>{{ title }}</div>' },
}))

const stubs = vi.hoisted(() => ({
  NFormItem: { name: 'NFormItem', template: '<label><slot /></label>' },
  NInput: {
    name: 'NInput',
    props: ['value', 'placeholder', 'disabled'],
    emits: ['update:value'],
    template: '<input :placeholder="placeholder" :disabled="disabled" :value="value" @input="$emit(\'update:value\', $event.target.value)">',
  },
  NSelect: { name: 'NSelect', props: ['value', 'options'], template: '<div />' },
  NButton: {
    name: 'NButton',
    props: ['disabled', 'loading', 'size'],
    emits: ['click'],
    template: '<button :disabled="disabled || loading" @click="$emit(\'click\')"><slot /></button>',
  },
  NSwitch: {
    name: 'NSwitch',
    props: ['value'],
    emits: ['update:value'],
    template: '<button class="printer-switch" @click="$emit(\'update:value\', !value)" />',
  },
  NSkeleton: { name: 'NSkeleton', template: '<div class="skeleton" />' },
  EmptyState: { name: 'EmptyState', props: ['title'], template: '<div>{{ title }}</div>' },
  Transition: { template: '<div><slot /></div>' },
  TransitionGroup: { template: '<div><slot /></div>' },
}))

vi.mock('naive-ui', async (importOriginal) => {
  const actual = await importOriginal<typeof import('naive-ui')>()
  return { ...actual, ...stubs, useMessage: () => mocks.message }
})

function makePrinter(overrides: Partial<Printer> = {}): Printer {
  return {
    id: 7,
    name: '黑白机',
    host: '192.168.1.20',
    mode: 'ipp',
    port: 0,
    ipp_path: '/ipp/print',
    is_active: 1,
    ...overrides,
  }
}

function mountManager(printers: Printer[] = [makePrinter()], loading = false): VueWrapper {
  return mount(PrinterManager, {
    props: { printers, loading, reload: mocks.reload },
    global: { stubs },
  })
}

function input(wrapper: VueWrapper, placeholder: string) {
  return wrapper.get<HTMLInputElement>(`input[placeholder="${placeholder}"]`)
}

function actionButton(wrapper: VueWrapper, text: string) {
  const button = wrapper.findAll('button').find((entry) => entry.text() === text)
  expect(button, `找不到按钮：${text}`).toBeDefined()
  return button!
}

function rowButtons(wrapper: VueWrapper) {
  return wrapper.findAllComponents({ name: 'NButton' }).filter((button) => button.props('size') === 'tiny')
}

describe('PrinterManager', () => {
  beforeEach(() => {
    for (const mock of [mocks.create, mocks.update, mocks.setActive, mocks.remove, mocks.probe, mocks.reload, mocks.confirmAction]) {
      mock.mockReset()
    }
    mocks.create.mockResolvedValue({ id: 8 })
    mocks.update.mockResolvedValue({})
    mocks.setActive.mockResolvedValue({})
    mocks.remove.mockResolvedValue({})
    mocks.reload.mockResolvedValue(undefined)
    mocks.confirmAction.mockResolvedValue(true)
    for (const fn of Object.values(mocks.message)) fn.mockReset()
  })

  it('探测到默认 IPP 端口时保留空串，并回填协议、路径与型号', async () => {
    mocks.probe.mockResolvedValue({ mode: 'ipp', port: 631, ipp_path: '/ipp/print', model: 'Test Printer' })
    const wrapper = mountManager([])
    await input(wrapper, '打印机面板的网络设置里能查到').setValue(' 192.168.1.30 ')
    await actionButton(wrapper, '探测').trigger('click')
    await flushPromises()
    expect(mocks.probe).toHaveBeenCalledWith('192.168.1.30')
    expect(input(wrapper, '留空 = 默认').element.value).toBe('')
    expect(input(wrapper, '/ipp/print').element.value).toBe('/ipp/print')
    expect(wrapper.text()).toContain('Test Printer')
  })

  it('新建时 trim 全部字符串，并等待父页回读后才解除保存状态', async () => {
    let finishReload!: () => void
    mocks.reload.mockReturnValue(new Promise<void>((resolve) => { finishReload = resolve }))
    const wrapper = mountManager([])
    await input(wrapper, '例：黑白机 / 彩机（订单台按它显示）').setValue(' 彩机 ')
    await input(wrapper, '打印机面板的网络设置里能查到').setValue(' 192.168.1.30 ')
    await input(wrapper, '留空 = 默认').setValue(' 631 ')
    await input(wrapper, '/ipp/print').setValue(' /ipp/print ')
    const submit = wrapper.findAllComponents({ name: 'NButton' })
      .find((button) => button.text() === '添加打印机')!
    await submit.trigger('click')
    await flushPromises()
    expect(mocks.create).toHaveBeenCalledWith({
      name: '彩机', host: '192.168.1.30', mode: 'ipp', port: '631', ipp_path: '/ipp/print',
    })
    expect(submit.props('loading')).toBe(true)
    finishReload()
    await flushPromises()
    expect(submit.props('loading')).toBe(false)
  })

  it('编辑 port=0 时显示空串，保存仍调用 update 并回读', async () => {
    const wrapper = mountManager()
    await rowButtons(wrapper)[0]!.trigger('click')
    expect(input(wrapper, '留空 = 默认').element.value).toBe('')
    await actionButton(wrapper, '保存修改').trigger('click')
    await flushPromises()
    expect(mocks.update).toHaveBeenCalledWith(7, {
      name: '黑白机', host: '192.168.1.20', mode: 'ipp', port: '', ipp_path: '/ipp/print',
    })
    expect(mocks.reload).toHaveBeenCalledWith(true)
  })

  it('启停使用请求前的状态计算目标值与提示', async () => {
    const wrapper = mountManager()
    await wrapper.getComponent({ name: 'NSwitch' }).vm.$emit('update:value', false)
    await flushPromises()
    expect(mocks.setActive).toHaveBeenCalledWith(7, false)
    expect(mocks.message.success).toHaveBeenCalledWith('已停用')
    expect(mocks.reload).toHaveBeenCalledWith(true)
  })

  it('取消删除不调用接口；确认删除当前编辑项会重置表单', async () => {
    mocks.confirmAction.mockResolvedValue(false)
    const wrapper = mountManager()
    await rowButtons(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(mocks.remove).not.toHaveBeenCalled()

    mocks.confirmAction.mockResolvedValue(true)
    await rowButtons(wrapper)[0]!.trigger('click')
    await rowButtons(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(mocks.remove).toHaveBeenCalledWith(7)
    expect(wrapper.text()).toContain('添加打印机')
    expect(wrapper.text()).not.toContain('编辑打印机 #7')
  })

  it('保留 loading、空列表与默认端口摘要三态', async () => {
    const loading = mountManager([], true)
    expect(loading.findAll('.skeleton')).toHaveLength(2)
    const empty = mountManager([])
    expect(empty.text()).toContain('还没有配置打印机')
    const populated = mountManager([makePrinter({ mode: 'raw9100', port: 0 })])
    expect(populated.text()).toContain('RAW 192.168.1.20:9100')
  })
})
