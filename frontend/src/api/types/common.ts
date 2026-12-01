/** 后端 DTO 类型 —— 与 Flask 各路由的响应一一对应。
 *  改动接口时先改这里，TS 会把所有受影响的调用点报出来。
 */

/** 所有接口的外层信封；code === 0 才算成功。 */
export interface ApiEnvelope {
  code: number
  msg?: string
  csrf?: string
  /** 失败时的机器可读原因，只在少数「还有别的出路」的场景出现 ——
   *  目前有两个：CSRF 令牌过期（'csrf'）和注册需要人工审核（need_audit）。
   *  前端一律按字段分流，绝不比对 msg 里的中文：后端改一个字，
   *  自愈逻辑和审核入口就会静默消失，而且不报任何错。 */
  reason?: string
  /** 注册专用：学号不在名单上，走一遍人工审核就能注册。 */
  need_audit?: boolean
}
