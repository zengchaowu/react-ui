import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageMarkdownCodeBlockCopyPayload } from '../CwChatMessageCell/types'
import type { CwMessageInputMentionItem } from '../CwChatMessageCell/mentionProfile.types'
import type { ChatReadonlyMessageActions } from '../CwChatReadonlyMessageBubbleList/chatReadonlyMessageActions'

export interface PageChatConversationHistoryViewProps {
  messages: readonly ChatMessage[]
  mentionItems?: CwMessageInputMentionItem[]
  mentionLabelResolver?: (userId: string) => string
  mediaBubbleMaxSide?: number
  onAttachmentPreviewOpen?: (payload: CwChatAttachmentPreviewOpenPayload) => void
  onInlineAttachmentsOpen?: (m: ChatMessage) => void
  onMarkdownCodeBlockCopy?: (
    payload: CwChatMessageMarkdownCodeBlockCopyPayload,
  ) => void
  /** app 侧注入的下载 / 复制动作（各平台实现分叉） */
  actions: ChatReadonlyMessageActions
  /** 等价 Vue `@back` */
  onBack?: () => void
}

/** 等价 Vue 侧 `ChatConversationHistoryContext`（打开聊天记录弹窗的入参） */
export type ChatConversationHistoryContext = PageChatConversationHistoryViewProps