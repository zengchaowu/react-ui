import type { Meta, StoryObj } from '@storybook/react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { chatReadonlyMessageActions } from '../../lib/chatReadonlyMessageActions'
import PageChatView from './PageChatView'
import type { ChatPageActions, ChatPageState } from './types'

const conversations: ChatConversation[] = [
  {
    id: 'c1',
    name: '设计评审群',
    lastMessage: '明天上午十点评审，记得带上最新稿',
    timestamp: new Date(),
    unreadCount: 3,
    memberCount: 8,
    isOnline: true,
  },
  {
    id: 'c2',
    name: '张工',
    lastMessage: '收到，我下午处理',
    memberCount: 2,
  },
]

const baseState: ChatPageState = {
  isBelowMd: false,
  conversationPanelSize: '18rem',
  newPeerUserIdInput: '',
  newConvSubmitting: false,
  newConvInlinePanel: null,
  newConvPopupPlugins: [],
  filteredConversations: conversations,
  listLoading: false,
  activeId: 'c1',
  composerFocusNonce: 0,
  displayMessages: [],
  messagesLoading: false,
  messagesLoadingOlder: false,
  messagesHasOlder: false,
  currentConversation: conversations[0] ?? null,
  chatMediaBubbleMaxSide: 280,
  isMessageInputDisabled: true,
  activeAiStreamRunId: null,
  outboundHoldActive: false,
  stickerPacks: [],
  replyingPreview: null,
  messagesBackgroundLayerStyle: null,
  mobileChatStack: 'list',
  mobileMessageStackLayer: 'list',
  myUserId: 'u-me',
  activeConversationHistoryContext: { messages: [], actions: chatReadonlyMessageActions },
  iconChevronLeft: 'common--dir--arrow-left-line',
}

/** 全部动作置空：story 只验证布局与 props 契约 */
const noopActions: ChatPageActions = {
  updateConversationPanelSize: () => {},
  updateNewPeerUserIdInput: () => {},
  setConversationListPanelRef: () => {},
  setDesktopMessageColumnRef: () => {},
  setMobileMessageColumnRef: () => {},
  onNewConvPopupVisibleChange: () => {},
  openAgentSelectDialog: () => {},
  openNewConversationByPeerInputDialog: () => {},
  createAndOpenMemberPickerConversation: () => {},
  closeInlineNewConversationPanel: () => {},
  createAndOpenConversationByPeerInput: () => {},
  onConversationListContextMenu: () => {},
  onConversationSwipeRowAction: () => {},
  onSelectConversation: () => {},
  onMessagesViewportScroll: () => {},
  onLoadOlder: () => {},
  onChatMessageListContextMenu: () => {},
  onChatMessageListLongPress: () => {},
  onMultiSelectBatchAction: () => {},
  openPeerProfileDialog: () => {},
  openMentionProfileDialog: () => {},
  onRetryAgentProxy: () => {},
  onRetryOutbound: () => {},
  onChatAttachmentPreviewOpen: () => {},
  openMessageInlineAttachmentsDialog: () => {},
  openForwardBundleDetailDialog: () => {},
  onChatMessageClick: () => {},
  onMarkdownCodeBlockCopy: () => {},
  onMarkdownImageContextMenu: () => {},
  handleMessageInputSubmit: () => {},
  handleSendVoiceMessage: () => {},
  handleMessageInputToolbarAction: () => {},
  onComposerToolbarFilesPicked: () => {},
  handleStickerPick: () => {},
  ensureStickerPacksLoaded: () => {},
  handleOpenConversationManage: () => {},
  mobileBackFromManage: () => {},
  onConversationManageUpdated: () => {},
  onConversationMessagesCleared: () => {},
  onConversationGone: () => {},
  onConversationManagePrefsChanged: () => {},
  openActiveConversationHistory: () => {},
  onStopActiveAiReply: () => {},
  mobileBackToList: () => {},
  clearReply: () => {},
}

const meta: Meta<typeof PageChatView> = {
  title: '1. Components/Chat/PageChatView',
  component: PageChatView,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '聊天页：宽屏「会话列表 + 消息列」分栏（`CwSplit`），窄屏两层 `CwStackShell`（列表 / 会话详情 / 会话管理）。状态与动作全部由宿主注入，页面内不感知路由与数据源。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    state: { control: false },
    actions: { control: false },
    conversationListNavExtra: { control: false },
  },
  args: {
    state: baseState,
    actions: noopActions,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Desktop: Story = {}

export const MobileList: Story = {
  args: {
    state: { ...baseState, isBelowMd: true },
  },
}

export const MobileDetail: Story = {
  args: {
    state: {
      ...baseState,
      isBelowMd: true,
      mobileChatStack: 'detail',
      mobileMessageStackLayer: 'list',
    },
  },
}