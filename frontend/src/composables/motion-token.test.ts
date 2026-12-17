import { describe, expect, it } from 'vitest'
import { motionTokenMs } from './motion-token'

/** 一张假的声明表：令牌名 → 构建后可能出现的写法。 */
const decl = (table: Record<string, string>): CSSStyleDeclaration =>
  ({ getPropertyValue: (token: string) => table[token] ?? '' }) as unknown as CSSStyleDeclaration

describe('motionTokenMs', () => {
  it('源码写法与构建压缩后的写法读出同一个毫秒数', () => {
    const css = decl({ a: '1250ms', b: '1.25s', c: '.26s', d: '46ms', e: ' 320ms ' })
    expect(motionTokenMs('a', 0, css)).toBe(1250)
    expect(motionTokenMs('b', 0, css)).toBe(1250)
    expect(motionTokenMs('c', 0, css)).toBe(260)
    expect(motionTokenMs('d', 0, css)).toBe(46)
    expect(motionTokenMs('e', 0, css)).toBe(320)
  })

  it('没写单位的时长按秒算（CSS 的规定），不能当成毫秒', () => {
    expect(motionTokenMs('x', 0, decl({ x: '1.25' }))).toBe(1250)
  })

  it('读不到、不是时长、或者不是正数时返回调用方给的兜底值', () => {
    const css = decl({ zero: '0ms', junk: 'auto', calc: 'calc(1ms + 1ms)' })
    expect(motionTokenMs('missing', 1400, css)).toBe(1400)
    expect(motionTokenMs('zero', 1400, css)).toBe(1400)
    expect(motionTokenMs('junk', 1400, css)).toBe(1400)
    expect(motionTokenMs('calc', 1400, css)).toBe(1400)
    expect(motionTokenMs('missing', 0, css)).toBe(0)
  })
})
