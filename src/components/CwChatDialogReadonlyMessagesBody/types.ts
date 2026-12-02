import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageMarkdownCodeBlockCopyPayload } from '../CwChatMessageCell/types'
import type { ChatReadonlyMessageActions } from '../CwChatReadonlyMessageBubbleList/chatReadonlyMessageActions'

export interface CwChatDialogReadonlyMessagesBodyProps {
  messages: readonly ChatMessage[]
  mentionLabelResolver?: (userId: string) => string
  peerAvatarFallbackSrc?: string
  mediaBubbleMaxSide?: number
  onAttachmentPreviewOpen?: (payload: CwChatAttachmentPreviewOpenPayload) => void
  onInlineAttachmentsOpen?: (m: ChatMessage) => void
  onMarkdownCodeBlockCopy?: (
    payload: CwChatMessageMarkdownCodeBlockCopyPayload,
  ) => void
  /** 覆盖默认滚动区 class（聊天记录面板用固定高度 + flex-1 填满） */
  listClass?: string
  /** 全部消息左侧排列（聊天记录、合并转发详情） */
  layoutLikeForwardBundle?: boolean
  /** app 侧注入的下载 / 复制动作（各平台实现分叉） */
  actions: ChatReadonlyMessageActions
}