import type { MouseEvent as ReactMouseEvent } from 'react'
import type {
  ChatConversation,
  ChatMessage,
  ChatMessageQuotePreview,
} from '@zengchaowu/shared/types/im-chat'
import type { ImMultiSelectBatchActionKey } from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'
import type {
  CwChatStickerPackItem,
  CwChatStickerPickPayload,
} from '../../../components/CwChatToolbar'
import type {
  CwChatToolbarActionPayload,
} from '@zengchaowu/ui-shared/components/CwChatToolbar/types'
import type {
  CwChatAttachmentPreviewOpenPayload,
} from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type {
  CwChatMessageMarkdownCodeBlockCopyPayload,
  CwChatMessageMarkdownImageContextMenuPayload,
} from '../../../components/CwChatMessageCell/types'
import type {
  CwImMentionProfileClickPayload,
  CwMessageInputMentionItem,
} from '../../../components/CwChatMessageCell/mentionProfile.types'
import type { SendVoiceMessagePayload } from '../../hooks/chatView/useChatComposerVoiceInput'
import type { ChatConversationHistoryContext } from '../../../components/PageChatConversationHistoryView'
import type { CwChatViewConversationListSlotHandle } from '../../../components/CwChatViewConversationListSlot'
import type { CwChatMessageColumnHandle } from '../../../components/CwChatMessageColumn'
import type { CwChatViewMobileMessageColumnHandle } from '../../../components/CwChatViewMobileMessageColumn'

/** 长按消息列表时传给宿主的气泡位置信息 */
export interface ChatPageMessageLongPressPayload {
  message: ChatMessage
  clientX: number
  clientY: number
  bubbleEl: HTMLElement
}

/**
 * 聊天页状态聚合。
 * 宿主把 hooks 的状态组装成一个对象（或 memo）传入，
 * 避免页面适配层展开几十个 props。
 */
export interface ChatPageState {
  isBelowMd: boolean
  conversationPanelSize: string
  newPeerUserIdInput: string
  newConvSubmitting: boolean
  newConvInlinePanel: null | 'by-peer-input'
  newConvPopupPlugins: unknown[]
  filteredConversations: ChatConversation[]
  listLoading: boolean
  activeId: string | null
  composerFocusNonce: number
  displayMessages: ChatMessage[]
  messagesLoading: boolean
  messagesLoadingOlder: boolean
  messagesHasOlder: boolean
  currentConversation: ChatConversation | null
  chatMentionLabelResolver?: (userId: string) => string | undefined
  chatMentionProfileResolver?: (
    userId: string,
  ) => { label: string; avatar?: string } | undefined
  chatTransferProfileResolver?: (userId: string) => { name: string } | undefined
  chatMediaBubbleMaxSide: number
  isMessageInputDisabled: boolean
  messageInputMentionItems?: CwMessageInputMentionItem[]
  activeAiStreamRunId: string | null
  outboundHoldActive: boolean
  stickerPacks: CwChatStickerPackItem[]
  replyingPreview: ChatMessageQuotePreview | null
  messagesBackgroundLayerStyle: Record<string, string> | null
  mobileChatStack: 'list' | 'detail'
  mobileMessageStackLayer: 'list' | 'detail'
  myUserId: string | null
  activeConversationHistoryContext: ChatConversationHistoryContext
  iconChevronLeft: string
}

/**
 * 聊天页动作聚合。
 * 与 {@link ChatPageState} 配套，宿主用对象字面量注入，页面内不感知路由 / hooks。
 */
export interface ChatPageActions {
  updateConversationPanelSize: (value: string) => void
  updateNewPeerUserIdInput: (value: string) => void
  setConversationListPanelRef: (el: CwChatViewConversationListSlotHandle | null) => void
  setDesktopMessageColumnRef: (el: CwChatMessageColumnHandle | null) => void
  setMobileMessageColumnRef: (el: CwChatViewMobileMessageColumnHandle | null) => void
  onNewConvPopupVisibleChange: (visible: boolean) => void
  openAgentSelectDialog: () => void
  openNewConversationByPeerInputDialog: () => void
  createAndOpenMemberPickerConversation: () => void
  closeInlineNewConversationPanel: () => void
  createAndOpenConversationByPeerInput: () => void
  onConversationListContextMenu: (e: ReactMouseEvent) => void
  onConversationSwipeRowAction: (key: string, conversation: ChatConversation) => void
  onSelectConversation: (conversation: ChatConversation) => void
  onMessagesViewportScroll: () => void
  /** 加载更早消息（消息列表上拉） */
  onLoadOlder: () => void | Promise<void>
  onChatMessageListContextMenu: (e: ReactMouseEvent) => void
  onChatMessageListLongPress: (payload: ChatPageMessageLongPressPayload) => void
  onMultiSelectBatchAction: (key: ImMultiSelectBatchActionKey) => void
  openPeerProfileDialog: (message: ChatMessage) => void
  openMentionProfileDialog: (payload: CwImMentionProfileClickPayload) => void
  onRetryAgentProxy: (message: ChatMessage) => void
  onRetryOutbound: (message: ChatMessage) => void | Promise<void>
  onChatAttachmentPreviewOpen: (payload: CwChatAttachmentPreviewOpenPayload) => void
  openMessageInlineAttachmentsDialog: (message: ChatMessage) => void
  openForwardBundleDetailDialog: (message: ChatMessage) => void
  onChatMessageClick: (message: ChatMessage) => void
  onMarkdownCodeBlockCopy: (payload: CwChatMessageMarkdownCodeBlockCopyPayload) => void
  onMarkdownImageContextMenu: (
    payload: CwChatMessageMarkdownImageContextMenuPayload,
  ) => void
  handleMessageInputSubmit: (payload: {
    html: string
    files: File[]
    /** 引用回复目标消息 id（选择卡片点选时用） */
    replyToMessageId?: string
  }) => void | Promise<void>
  handleSendVoiceMessage: (payload: SendVoiceMessagePayload) => void | Promise<void>
  handleMessageInputToolbarAction: (payload: CwChatToolbarActionPayload) => void
  onComposerToolbarFilesPicked: (toolKey: string, files: File[]) => void
  handleStickerPick: (payload: CwChatStickerPickPayload) => void
  ensureStickerPacksLoaded: () => void | Promise<void>
  handleOpenConversationManage: () => void
  mobileBackFromManage: () => void
  onConversationManageUpdated: () => void | Promise<void>
  onConversationMessagesCleared: (conversationId: string) => void
  onConversationGone: (conversationId: string) => void
  onConversationManagePrefsChanged: () => void
  openActiveConversationHistory: () => void
  onStopActiveAiReply: () => void
  mobileBackToList: () => void
  clearReply: () => void
}