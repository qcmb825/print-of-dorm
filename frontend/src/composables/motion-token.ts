/** 读一支时长令牌，换算成毫秒。
 *
 *  构建会把 `1250ms` 压成 `1.25s`，开发时却是原样。只取数字当毫秒用的话，正式包里的整段节拍
 *  会缩成千分之一 —— 装配窗口曾因此在挂上类的下一帧就被摘掉，新页的入场等于没播。
 *  所以这里必须认单位；没写单位的按 CSS 的规定当秒。读不到、或不是时长时返回 fallback。 */
export function motionTokenMs(
  token: string,
  fallback = 0,
  css: CSSStyleDeclaration = getComputedStyle(document.documentElement),
): number {
  const match = /^(-?\d*\.?\d+)(ms|s)?$/i.exec(css.getPropertyValue(token).trim())
  if (!match) return fallback
  const value = Number(match[1])
  const ms = (match[2] ?? 's').toLowerCase() === 'ms' ? value : value * 1000
  return Number.isFinite(ms) && ms > 0 ? ms : fallback
}
