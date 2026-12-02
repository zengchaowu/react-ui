import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'

/** BsProjectLeadAgentPickerDialogContent 对外契约：项目负责人 AI 智能体选择。 */
export interface BsProjectLeadAgentPickerDialogContentProps {
  /** 会话成员展示信息；仅 account_kind = ai_agent 的可选为负责人 */
  members: readonly ImConversationMemberProfile[]
  currentLeadUserId?: string | null
  submitting?: boolean
  close: () => void
  onPick: (userId: string) => void | Promise<void>
  onClear?: () => void | Promise<void>
}