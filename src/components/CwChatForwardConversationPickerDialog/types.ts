import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'

export interface CwChatForwardConversationPickerDialogProps {
  conversations: ChatConversation[]
  excludeConversationId?: string | null
  /** 关闭当前弹窗（命令式宿主传入） */
  close: () => void
  /** 等价 Vue `@confirm` */
  onConfirm?: (conversationIds: string[]) => void
}