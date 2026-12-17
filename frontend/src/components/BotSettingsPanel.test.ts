import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import BotSettingsPanel from './BotSettingsPanel.vue'

// 组件接了动效（办成时的合闸线），而 composables/reduced-motion.ts 在模块加载时就会问一次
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
  get: vi.fn(),
  reset: vi.fn(),
  uploadQr: vi.fn(),
  removeQr: vi.fn(),
  notify: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('@/api/endpoints', () => ({
  BOT_QR_URL: '/api/bot-qr',
  botHintApi: {
    get: mocks.get,
    reset: mocks.reset,
    uploadQr: mocks.uploadQr,
    removeQr: mocks.removeQr,
  },
}))
vi.mock('@/composables/feedback', () => ({ notify: mocks.notify }))

const stubs = {
  NButton: {
    name: 'NButton',
    props: ['loading'],
    emits: ['click'],
    template: '<button :disabled="loading" @click="$emit(\'click\')"><slot /></button>',
  },
}

function mountPanel(canManageQr = false): VueWrapper {
  return mount(BotSettingsPanel, {
    props: { canManageQr },
    global: { stubs },
  })
}

function actionButton(wrapper: VueWrapper, text: string) {
  const button = wrapper.findAll('button').find((entry) => entry.text() === text)
  expect(button, `找不到按钮：${text}`).toBeDefined()
  return button!
}

describe('BotSettingsPanel', () => {
  beforeEach(() => {
    mocks.get.mockReset()
    mocks.get.mockResolvedValue({ closed: false, clicks: 0, max_clicks: 3, has_qr: true })
    mocks.reset.mockReset()
    mocks.reset.mockResolvedValue({ closed: false, clicks: 0 })
    mocks.uploadQr.mockReset()
    mocks.uploadQr.mockResolvedValue({ msg: '二维码已更新' })
    mocks.removeQr.mockReset()
    mocks.removeQr.mockResolvedValue({ msg: '二维码已撤下' })
    mocks.notify.success.mockReset()
    mocks.notify.error.mockReset()
  })

  it('挂载读取状态，普通用户看不到维护二维码的入口', async () => {
    const wrapper = mountPanel(false)
    await flushPromises()
    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(wrapper.text()).not.toContain('重新显示引导')
    expect(wrapper.text()).not.toContain('换一张二维码')
    expect(wrapper.text()).not.toContain('撤下')
  })

  it('重新显示引导后回读最新状态', async () => {
    mocks.get.mockResolvedValue({ closed: true, clicks: 3, max_clicks: 3, has_qr: false })
    const wrapper = mountPanel()
    await flushPromises()
    await actionButton(wrapper, '重新显示引导').trigger('click')
    await flushPromises()
    expect(mocks.reset).toHaveBeenCalledTimes(1)
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it('图片读取失败与未上传是两种不同状态，撤下后重新读取', async () => {
    const wrapper = mountPanel(true)
    await flushPromises()
    await wrapper.get('img').trigger('error')
    expect(wrapper.text()).toContain('二维码读取失败')
    await actionButton(wrapper, '撤下').trigger('click')
    await flushPromises()
    expect(mocks.removeQr).toHaveBeenCalledTimes(1)
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it('选择文件后立即清空 input，并上传同一个 File', async () => {
    const wrapper = mountPanel(true)
    await flushPromises()
    const input = wrapper.get<HTMLInputElement>('input[type="file"]')
    const file = new File(['qr'], 'qr.png', { type: 'image/png' })
    Object.defineProperty(input.element, 'files', { configurable: true, value: [file] })
    await input.trigger('change')
    await flushPromises()
    expect(input.element.value).toBe('')
    expect(mocks.uploadQr).toHaveBeenCalledWith(file)
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })
})
