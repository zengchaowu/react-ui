import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageMarkdownCodeBlockCopyPayload } from '../CwChatMessageCell/types'
import type { ChatReadonlyMessageActions } from './chatReadonlyMessageActions'

export type { ChatReadonlyMessageActions } from './chatReadonlyMessageActions'

export interface CwChatReadonlyMessageBubbleListProps {
  messages: readonly ChatMessage[]
  mentionLabelResolver?: (userId: string) => string
  peerAvatarFallbackSrc?: string
  mediaBubbleMaxSide?: number
  listClass?: string
  onAttachmentPreviewOpen?: (payload: CwChatAttachmentPreviewOpenPayload) => void
  onInlineAttachmentsOpen?: (m: ChatMessage) => void
  onMarkdownCodeBlockCopy?: (
    payload: CwChatMessageMarkdownCodeBlockCopyPayload,
  ) => void
  onForwardBundleOpen?: (m: ChatMessage) => void
  /** 与合并转发详情一致：全部按左侧对方气泡展示（含己方历史消息） */
  layoutLikeForwardBundle?: boolean
  /** app 侧注入的下载 / 复制动作（各平台实现分叉） */
  actions: ChatReadonlyMessageActions
}