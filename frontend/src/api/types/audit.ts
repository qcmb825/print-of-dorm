import type { ApiEnvelope } from './common'
import type { ContactType } from './account'

/* ---------------- 身份审核（学号不在名单上时的人工通道） ----------------
   和「审计日志」没有关系：这里指的是「这个人是谁，该不该放他注册」。
   状态字符串由后端 config.AUDIT_STATUSES 定，标签拿后端发的 status_label，
   前端不自己翻译 —— 两边各写一套，改的时候必漏一处。 */
export type AuditStatus = 'pending' | 'approved' | 'rejected'

export const AUDIT_STATUSES: AuditStatus[] = ['pending', 'approved', 'rejected']

/** 申请本体。注意**没有密码**：申请不等于注册，
 *  不能让一个还没通过审核的人提前把密码交给系统存着。 */
export interface AuditRequest {
  id: number
  student_id: string
  real_name: string
  contact_type: ContactType
  /** 管理端列表才有；查进度那个接口刻意不返回它（那是个未登录可调的接口） */
  contact?: string
  note: string | null
  status: AuditStatus
  status_label?: string
  review_note?: string | null
  reviewed_by?: number | null
  reviewer_nickname?: string | null
  create_time: string | null
  review_time?: string | null
}

/** 查询进度的返回：比列表少得多，只够让申请人知道「到哪一步了」。 */
export interface AuditStatusResponse extends ApiEnvelope {
  request: {
    student_id: string
    status: AuditStatus
    status_label: string
    review_note: string | null
    create_time: string | null
    review_time: string | null
  }
}

export interface AuditListResponse extends ApiEnvelope {
  requests: AuditRequest[]
  /** 三个状态都有键，后端已经补过 0，前端不用再写一层 `|| 0` */
  counts: Record<AuditStatus, number>
}
