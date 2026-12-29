import type { CSSProperties, MouseEvent, ReactNode, RefObject } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatMessageListHandle } from '../CwChatMessageList/CwChatMessageList'
import type {
  CwChatAssistantMessageFeedbackVote,
  CwChatAttachmentPreviewOpenPayload,
  CwChatDownloadByUrlFn,
  CwChatFileDownloadProgressResolver,
  CwChatRevealLocalFileFn,
} from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageBubbleAppearance } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleSurface'
import type {
  CwChatMessageMarkdownCodeBlockCopyPayload,
  CwChatMessageMarkdownImageContextMenuPayload,
  CwChatOwnMessageEditSubmitPayload,
} from '../CwChatMessageCell/types'
import type { CwChatMessageMarkdownCodeBlockPreviewPayload } from '../CwChatMessageCell/types'
import type {
  CwImMentionProfileClickPayload,
  CwImMentionProfileResolver,
  CwMessageInputMentionItem,
} from '../CwChatMessageCell/mentionProfile.types'

/** 长按消息气泡 payload（等价 Vue `longpress` 事件参数） */
export interface CwChatMessageListAreaLongPressPayload {
  message: ChatMessage
  clientX: number
  clientY: number
  bubbleEl: HTMLElement
}

export interface CwChatMessageListAreaProps {
  messages: ChatMessage[]
  loading?: boolean
  messageListRemountKey: string
  showPeerSender: boolean
  mentionLabelResolver?: (userId: string) => string
  mentionProfileResolver?: CwImMentionProfileResolver
  transferProfileResolver?: (userId: string) => { name: string } | undefined
  mediaBubbleMaxSide: number
  narrowLayoutBreakpointPx: number | null
  alwaysFullWidthBubbles: boolean
  messageSelectionActive: boolean
  enableMessageMultiSelect: boolean
  selectedMessageIds: string[]
  messagesClass: string
  messagesContentClass: string
  /** AI 助手等：对方气泡去边框/去 padding */
  peerBubbleAppearance?: CwChatMessageBubbleAppearance
  showAssistantActions?: boolean | ((message: ChatMessage) => boolean)
  assistantActionsDisabled?: boolean | ((message: ChatMessage) => boolean)
  assistantActionsRevealOnHover?: boolean
  assistantFeedbackVote?: (
    messageId: string,
  ) => CwChatAssistantMessageFeedbackVote | null
  assistantSpeechPlaying?: (messageId: string) => boolean
  /** 是否还有更早消息 */
  hasOlder?: boolean
  /** 正在顶部加载更早消息 */
  loadingOlder?: boolean
  /** 滚到顶部时加载更早消息 */
  onLoadOlder?: () => void | Promise<void>
  /** 移动端：长按消息弹出工具条菜单 */
  touchLongPressMenuEnabled?: boolean
  /** 消息列表区背景层（本地会话壁纸） */
  messagesBackgroundLayerStyle?: CSSProperties | Record<string, string> | null
  /** 对方昵称点击语义：`profile` 打开资料；`collapse` 折叠整条消息 */
  peerSenderHeaderClickMode?: 'profile' | 'collapse'
  /** 返回 true 时该条对方消息折叠为仅展示昵称行 */
  messageCollapsed?: (messageId: string) => boolean
  /** `workspace`：Cursor 风格列表；普通聊天保持 `default` */
  layoutVariant?: 'default' | 'workspace'
  mentionItems?: CwMessageInputMentionItem[]
  /** workspace：智能体回复进行中（最近己方消息悬停显示停止） */
  aiReplyActive?: boolean
  /** 代码块「执行/预览」按钮支持的语言（默认空＝不显示按钮） */
  markdownCodeBlockPreviewLanguages?: string[]
  /** 文件气泡下载（React 侧默认走浏览器下载，宿主可覆盖） */
  downloadByUrl?: CwChatDownloadByUrlFn
  /** 文件消息下载进度解析 */
  fileDownloadProgressResolver?: CwChatFileDownloadProgressResolver
  /** 已下载文件在文件夹中显示 */
  revealLocalFile?: CwChatRevealLocalFileFn

  /** 等价 Vue `@scroll` */
  onScroll?: () => void
  /** 等价 Vue `@list-contextmenu` */
  onListContextMenu?: (e: MouseEvent) => void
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
  /** 等价 Vue `@attachment-preview-open` */
  onAttachmentPreviewOpen?: (payload: CwChatAttachmentPreviewOpenPayload) => void
  /** 等价 Vue `@open-path` */
  onOpenPath?: (path: string) => void
  /** 等价 Vue `@choice-pick` */
  onChoicePick?: (payload: import('../CwChatMessageCell/types').CwChatChoicePickPayload) => void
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
  /** 等价 Vue `@own-message-edit-submit` */
  onOwnMessageEditSubmit?: (payload: CwChatOwnMessageEditSubmitPayload) => void
  /** 等价 Vue `@stop-ai-reply` */
  onStopAiReply?: () => void
  /** 等价 Vue `@markdown-code-block-copy` */
  onMarkdownCodeBlockCopy?: (payload: CwChatMessageMarkdownCodeBlockCopyPayload) => void
  /** 等价 Vue `@markdown-code-block-preview` */
  onMarkdownCodeBlockPreview?: (
    payload: CwChatMessageMarkdownCodeBlockPreviewPayload,
  ) => void
  /** 等价 Vue `@markdown-image-context-menu` */
  onMarkdownImageContextMenu?: (
    payload: CwChatMessageMarkdownImageContextMenuPayload,
  ) => void
  /** 等价 Vue `@assistant-action-speech` */
  onAssistantActionSpeech?: (message: ChatMessage) => void
  /** 等价 Vue `@assistant-action-copy` */
  onAssistantActionCopy?: (message: ChatMessage) => void
  /** 等价 Vue `@assistant-action-feedback` */
  onAssistantActionFeedback?: (
    message: ChatMessage,
    vote: CwChatAssistantMessageFeedbackVote | null,
  ) => void
  /** 等价 Vue `@drag-enter-selection` */
  onDragEnterSelection?: (message: ChatMessage) => void
  /** 等价 Vue `@update:selectedMessageIds` */
  onSelectedMessageIdsChange?: (ids: string[]) => void

  /** 等价 Vue 具名插槽 `append` */
  appendSlot?: ReactNode
  /** 等价 Vue 作用域插槽 `own-side-action` */
  ownSideActionSlot?: (scope: { message: ChatMessage }) => ReactNode
  /** 等价 Vue 作用域插槽 `assistant-message-share` */
  assistantMessageShareSlot?: (scope: { message: ChatMessage }) => ReactNode
}

/** 等价 Vue `defineExpose` 暴露的实例 API */
export interface CwChatMessageListAreaHandle {
  /** 内部 `CwChatMessageList` 实例（用于自动滚动等） */
  readonly messageListRef: RefObject<CwChatMessageListHandle | null>
  getViewport: () => HTMLElement | null
}