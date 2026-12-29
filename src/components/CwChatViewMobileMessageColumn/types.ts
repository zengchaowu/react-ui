import type { MouseEvent, RefObject } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMultiSelectBatchActionKey } from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatToolbarActionPayload } from '@zengchaowu/ui-shared/components/CwChatToolbar/types'
import type { CwChatMessageListLongPressPayload } from '../CwChatMessageList/types'
import type { CwChatMessageListHandle } from '../CwChatMessageList/CwChatMessageList'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer/types'
import type {
  CwChatMessageMarkdownCodeBlockCopyPayload,
  CwChatMessageMarkdownImageContextMenuPayload,
} from '../CwChatMessageCell/types'
import type { CwImMentionProfileClickPayload } from '../CwChatMessageCell/mentionProfile.types'
import type { CwChatStickerPickPayload } from '../CwChatToolbar/types'
import type { ChatViewMobileMessageColumnProps } from './useChatViewMobileMessageColumnModel'

export type { ChatViewMobileMessageColumnProps }

export interface CwChatViewMobileMessageColumnProps
  extends ChatViewMobileMessageColumnProps {
  /** 等价 Vue `@mobile-back` */
  onMobileBack?: () => void
  /** 等价 Vue `@scroll` */
  onScroll?: () => void
  /** 等价 Vue `@list-contextmenu` */
  onListContextmenu?: (event: MouseEvent) => void
  /** 等价 Vue `@list-longpress` */
  onListLongpress?: (payload: CwChatMessageListLongPressPayload) => void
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
  /** 等价 Vue `@inline-attachments-open` */
  onInlineAttachmentsOpen?: (message: ChatMessage) => void
  /** 等价 Vue `@forward-bundle-open` */
  onForwardBundleOpen?: (message: ChatMessage) => void
  /** 等价 Vue `@knowledge-source-click` */
  onKnowledgeSourceClick?: (
    source: import('@zengchaowu/shared/types/im-chat').ChatMessageKnowledgeSource,
  ) => void
  /** 等价 Vue `@message-click` */
  onMessageClick?: (message: ChatMessage) => void
  /** 等价 Vue `@markdown-code-block-copy` */
  onMarkdownCodeBlockCopy?: (
    payload: CwChatMessageMarkdownCodeBlockCopyPayload,
  ) => void
  /** 等价 Vue `@markdown-image-context-menu` */
  onMarkdownImageContextMenu?: (
    payload: CwChatMessageMarkdownImageContextMenuPayload,
  ) => void
  /** 等价 Vue `@submit` */
  onSubmit?: (payload: { html: string; files: File[] }) => void
  /** 等价 Vue `@toolbar-tap` */
  onToolbarTap?: (payload: CwChatToolbarActionPayload) => void
  /** 等价 Vue `@toolbar-files-picked` */
  onToolbarFilesPicked?: (toolKey: string, files: File[]) => void
  /** 等价 Vue `@conversation-manage` */
  onConversationManage?: () => void
  /** 等价 Vue `@stop-ai-reply` */
  onStopAiReply?: () => void
  /** 等价 Vue `@cancel-reply` */
  onCancelReply?: () => void
  /** 等价 Vue `@sticker-pick` */
  onStickerPick?: (payload: CwChatStickerPickPayload) => void
  /** 等价 Vue `@expression-panel-open` */
  onExpressionPanelOpen?: () => void
  /** 等价 Vue `@multi-select-batch-action` */
  onMultiSelectBatchAction?: (key: ImMultiSelectBatchActionKey) => void
}

/** 等价 Vue `defineExpose` 暴露的实例 API */
export interface CwChatViewMobileMessageColumnHandle {
  /** 内部 `CwChatMessageList` 实例（自动滚动 / 视口读取） */
  readonly messageListRef: RefObject<CwChatMessageListHandle | null>
  /** 底部输入框实例 */
  readonly messageComposerRef: RefObject<CwChatMessageComposerHandle | null>
  focusComposer: () => Promise<void>
  scheduleScrollToBottom: (force?: boolean) => void
  pinToBottom: () => void
  readonly messageSelectionActive: boolean
  readonly selectedMessageIds: string[]
  enterMessageSelectionWithSeed: (messageId: string) => void
  exitMessageSelection: () => void
}