import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'

export interface BsContactsMemberPickerDialogProps {
  contacts: ImContact[]
  aiAgents?: ImAiChatAgentOption[]
  close: () => void
  onSubmit: (conversationName: string, memberIds: string[]) => Promise<boolean>
  /** 当前登录用户 userId，用于在成员选择中过滤自己 */
  currentUserId?: string | null
}