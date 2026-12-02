import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMultiSelectBatchActionKey } from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'

export interface CwChatMessageMultiSelectActionBarProps {
  messages: readonly ChatMessage[]
  count: number
  /** 对应 Vue `action` */
  onAction?: (key: ImMultiSelectBatchActionKey) => void
}