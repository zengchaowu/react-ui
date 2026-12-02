import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import type { GroupPickMember } from '@zengchaowu/shared/functions/im/imGroupPickMember'

export interface BsContactsMemberAddDialogProps {
  contacts: ImContact[]
  aiAgents: ImAiChatAgentOption[]
  initialMembers: GroupPickMember[]
  close: () => void
  onConfirm: (members: GroupPickMember[]) => void
  /** 当前登录用户 userId，用于在成员选择中过滤自己 */
  currentUserId?: string | null
}