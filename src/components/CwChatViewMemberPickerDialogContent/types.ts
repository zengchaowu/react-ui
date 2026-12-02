import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'

export interface CwChatViewMemberPickerDialogContentProps {
  /** 已有通讯录数据时可跳过 loadContacts（如通讯录页） */
  initialContacts?: ImContact[]
  submitting: boolean
  close: () => void
  onSubmit: (conversationName: string, memberIds: string[]) => Promise<boolean>
  /** 拉取并补全通讯录（传入 initialContacts 时不会调用） */
  loadContacts: () => Promise<ImContact[]>
  /** 拉取 AI Agent 会话选项 */
  loadAgents: () => Promise<ImAiChatAgentOption[]>
  /** 当前登录用户 userId，用于在成员选择中过滤自己 */
  currentUserId?: string | null

  /** 等价 Vue `@loaded` */
  onLoaded?: (contacts: ImContact[], agents: ImAiChatAgentOption[]) => void
  /** 等价 Vue `@empty` */
  onEmpty?: () => void
}