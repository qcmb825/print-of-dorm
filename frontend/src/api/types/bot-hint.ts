/* ---- QQ 机器人引导（悬浮窗）----
 *
 * 「显示还是已收起」由**服务端**说了算（user_prefs.bot_hint_clicks）：
 * 只在前端藏起来的话，换个人、换个浏览器就又冒出来了。 */
export interface BotHint {
  /** 被点掉过几次 */
  clicks: number
  /** 点满这么多次就永久收起（服务端给的，前端不自己比数字）。
   *
   *  **可选**：只有 `GET /api/bot-hint` 会回它。dismiss / reset 两个接口
   *  （routes/bot_hint.py）只回「现在点了几次、收没收起」，从来不给这个值 ——
   *  把它们定成必填，等于让那两个响应的类型在说谎（读到的其实是 undefined）。 */
  max_clicks?: number
  /** 是否已经永久收起（clicks >= max_clicks） */
  closed: boolean
  /** 管理员上传过二维码没有（没有就不画 <img>，改显示一句说明）。
   *  **可选**：同样只有 `GET /api/bot-hint` 会回（dismiss / reset 与二维码无关）。
   *  二维码那张图本身就是 `/api/bot-qr`，未登录也能取 —— 别拿它当显示前提。 */
  has_qr?: boolean
}

/** dismiss / reset 的返回：只有计数和「收没收起」。
 *  单独一个类型而不是复用 BotHint —— 那两条接口**不返回** max_clicks / has_qr，
 *  拿 BotHint 去接它们，模型就会允许「读到 undefined 还以为读到了」。 */
export interface BotHintState {
  clicks: number
  closed: boolean
}
