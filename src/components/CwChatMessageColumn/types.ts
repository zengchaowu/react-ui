import type { MouseEvent as ReactMouseEvent, ReactNode, RefObject } from 'react'
import type { ChatMessage, ChatMessageKnowledgeSource } from '@zengchaowu/shared/types/im-chat'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageListHandle } from '../CwChatMessageList/CwChatMessageList'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer'
import type { CwChatStickerPackItem, CwChatStickerPickPayload, CwChatToolbarActionPayload } from '../CwChatToolbar'
import type { CwImMentionProfileClickPayload } from '../CwChatMessageCell/mentionProfile.types'
import type {
  CwChatMessageMarkdownCodeBlockCopyPayload,
  CwChatMessageMarkdownImageContextMenuPayload,
  CwChatOwnMessageEditSubmitPayload,
} from '../CwChatMessageCell/types'
import type { CwChatMessageListAreaLongPressPayload } from '../CwChatMessageListArea/types'
import type { ChatMessageColumnProps } from '../../chatKit/hooks/chatView/useChatMessageColumnModel'
import type { CwChatMessageComposerAreaHandle } from '../CwChatMessageComposerArea/types'

export interface CwChatMessageColumnProps extends ChatMessageColumnProps {
  /** 等价 Vue 具名插槽 `message-list-append` */
  messageListAppendSlot?: ReactNode
  /** 等价 Vue 具名插槽 `above-composer` */
  aboveComposerSlot?: ReactNode
  /** 等价 Vue 具名插槽 `attachments-above` */
  attachmentsAboveSlot?: ReactNode

  /** 等价 Vue `@scroll` */
  onScroll?: () => void
  /** 等价 Vue `@list-contextmenu` */
  onListContextMenu?: (e: ReactMouseEvent) => void
  /** 等价 Vue `@list-longpress` */
  onListLongPress?: (payload: CwChatMessageListAreaLongPressPayload) => void
  /** 等价 Vue `@peer-avatar-click` */
  onPeerAvatarClick?: (message: ChatMessage) => void
  /** 等价 Vue `@mention-profile-click` */
  onMentionProfileClick?: (payload: CwImMentionProfileClickPayload) => void
  /** 等价 Vue `@retry-agent-proxy` */
  onRetryAgentProxy?: (message: ChatMessage) => void
  /** 等价 Vue `@retry-outbound` */
  onRetryOutbound?: (message: ChatMessage) => void
  /** 等价 Vue `@choice-pick`：点选 `im.choice` 卡片后由宿主发一条文本消息 */
  onChoicePick?: (payload: import('../CwChatMessageCell/types').CwChatChoicePickPayload) => void
  /** 等价 Vue `@attachment-preview-open` */
  onAttachmentPreviewOpen?: (payload: CwChatAttachmentPreviewOpenPayload) => void
  /** 等价 Vue `@open-path` */
  onOpenPath?: (path: string) => void
  /** 等价 Vue `@inline-attachments-open` */
  onInlineAttachmentsOpen?: (message: ChatMessage) => void
  /** 等价 Vue `@forward-bundle-open` */
  onForwardBundleOpen?: (message: ChatMessage) => void
  /** 等价 Vue `@knowledge-source-click` */
  onKnowledgeSourceClick?: (source: ChatMessageKnowledgeSource) => void
  /** 等价 Vue `@message-click` */
  onMessageClick?: (message: ChatMessage) => void
  /** 等价 Vue `@own-message-edit-submit` */
  onOwnMessageEditSubmit?: (payload: CwChatOwnMessageEditSubmitPayload) => void
  /** 等价 Vue `@markdown-code-block-copy` */
  onMarkdownCodeBlockCopy?: (payload: CwChatMessageMarkdownCodeBlockCopyPayload) => void
  /** 等价 Vue `@markdown-image-context-menu` */
  onMarkdownImageContextMenu?: (
    payload: CwChatMessageMarkdownImageContextMenuPayload,
  ) => void

  /** 等价 Vue `@back` */
  onBack?: () => void
  /** 等价 Vue `@conversation-manage` */
  onConversationManage?: () => void

  /** 等价 Vue `@submit` */
  onSubmit?: (payload: { html: string; files: File[] }) => void
  /** 等价 Vue `@toolbar-tap` */
  onToolbarTap?: (payload: CwChatToolbarActionPayload) => void
  /** 等价 Vue `@toolbar-files-picked` */
  onToolbarFilesPicked?: (toolKey: string, files: File[]) => void
  /** 等价 Vue `@stop-ai-reply` */
  onStopAiReply?: () => void
  /** 等价 Vue `@cancel-reply` */
  onCancelReply?: () => void
  /** 等价 Vue `@sticker-pick` */
  onStickerPick?: (payload: CwChatStickerPickPayload) => void
  /** 等价 Vue `@expression-panel-open` */
  onExpressionPanelOpen?: () => void
}

/** 等价 Vue `defineExpose` 暴露的实例 API */
export interface CwChatMessageColumnHandle {
  readonly messageListRef: RefObject<CwChatMessageListHandle | null>
  readonly messageComposerRef: RefObject<CwChatMessageComposerHandle | null>
  readonly messageComposerAreaRef: RefObject<CwChatMessageComposerAreaHandle | null>
  scheduleScrollToBottom: (force?: boolean) => void
  pinToBottom: () => void
  readonly messageSelectionActive: boolean
  readonly selectedMessageIds: string[]
  enterMessageSelectionWithSeed: (seedMessageId: string) => void
  exitMessageSelection: () => void
}

export type { CwChatStickerPackItem }