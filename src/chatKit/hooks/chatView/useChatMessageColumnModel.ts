import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type {
  ChatMessage,
  ChatMessageQuotePreview,
  ChatConversation,
} from '@zengchaowu/shared/types/im-chat'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'
import { imMessageBlocksSocialActions } from '@zengchaowu/shared/functions/im/imMessageSocialActions'
import { CW_AI_ASSISTANT_BUBBLE_APPEARANCE } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleSurface'
import type { CwChatMessageBubbleAppearance } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleSurface'
import type { CwChatMessageListHandle } from '../../../components/CwChatMessageList/CwChatMessageList'
import type { CwChatMessageComposerHandle } from '../../../components/CwChatMessageComposer'
import type { CwChatStickerPackItem } from '../../../components/CwChatToolbar'
import type {
  CwImMentionProfileResolver,
  CwMessageInputMentionItem,
} from '../../../components/CwChatMessageCell/mentionProfile.types'
import {
  chatMessageDisplaySpecScrollFingerprint,
  useChatMessagesPanelScroll,
  useChatMessagesThreadAutoScrollWatch,
} from '../../../hooks/useChatMessagesPanelScroll'
import { useChatMessageMultiSelect } from './useChatMessageMultiSelect'

/**
 * 子组件的暴露面最小接口：各 app 的 ChatMessageListArea / ChatMessageComposerArea
 * 实现这些成员即可，hook 不需要反向依赖具体组件。
 */
export interface ChatMessageListAreaInstance {
  messageListRef?: RefObject<CwChatMessageListHandle | null> | null
}

export interface ChatMessageComposerAreaInstance {
  composerRef?: RefObject<CwChatMessageComposerHandle | null> | null
  focusComposer?: () => void | Promise<void>
}

/** `ChatMessageColumn` 的 props 定义（供组件与 model 共用） */
export interface ChatMessageColumnProps {
  // 消息列表
  messages: ChatMessage[]
  loading?: boolean
  mentionLabelResolver?: (userId: string) => string
  mentionProfileResolver?: CwImMentionProfileResolver
  transferProfileResolver?: (userId: string) => { name: string } | undefined
  mediaBubbleMaxSide?: number
  narrowLayoutBreakpointPx?: number | null
  alwaysFullWidthBubbles?: boolean
  // 头部
  headerMode?: 'conversation' | 'custom' | 'none'
  conversation?: ChatConversation | null
  headerTitle?: string
  showHeaderBack?: boolean
  showConversationManage?: boolean
  showVoiceCall?: boolean
  showRemoteAssist?: boolean
  // 输入框
  composerDisabled?: boolean
  mentionItems?: CwMessageInputMentionItem[]
  showToolbar?: boolean
  enableAttachments?: boolean
  attachmentMultiple?: boolean
  fixedTextareaRows?: number
  composerVariant?: 'default' | 'workspace'
  /** 覆盖输入框 placeholder（如 hold 时 Add a follow-up） */
  composerPlaceholder?: string
  /** 顶栏是否使用聊天导航栏底色；workspace 自带分栏底色的场景传 false */
  headerNavbarBackground?: boolean
  /** workspace 透明输入区横向内边距：`compact` 为 18px（分栏窄壳） */
  composerWorkspacePadding?: 'default' | 'compact'
  /** 输入区贴底且不启用消息/输入纵向分栏拖拽（Code Workspace 等） */
  dockedComposer?: boolean
  // AI 流式
  activeAiStreamRunId?: string | null
  outboundHoldActive?: boolean
  // 树形拖拽（CodeWorkspace 特有）
  acceptTreePathDrop?: boolean
  treeDropAbsoluteRoot?: string | null
  // 样式
  rootClass?: string
  messagesClass?: string
  messagesContentClass?: string
  /** 为 true 时支持消息行拖动手势进入多选（无顶栏「多选」按钮） */
  enableMessageMultiSelect?: boolean
  /** 递增以聚焦底部输入框（如新建会话） */
  focusComposerNonce?: number
  /** 正在引用某条消息时的引用预览 */
  replyPreview?: ChatMessageQuotePreview | null
  messagesHasOlder?: boolean
  messagesLoadingOlder?: boolean
  onLoadOlder?: () => void | Promise<void>
  stickerPacks?: CwChatStickerPackItem[]
  touchLongPressMenuEnabled?: boolean
  messagesBackgroundLayerStyle?: Record<string, string> | null
  /** 对方昵称点击语义：`profile` 打开资料；`collapse` 折叠整条消息 */
  peerSenderHeaderClickMode?: 'profile' | 'collapse'
  /** 返回 true 时该条对方消息折叠为仅展示昵称行 */
  messageCollapsed?: (messageId: string) => boolean
}

/** `ChatMessageColumn` 中除滚动事件外的状态与派生逻辑 */
export function useChatMessageColumnModel(props: ChatMessageColumnProps) {
  // ── 子组件 ref（由组件通过 forwardRef / useImperativeHandle 暴露） ──
  const messageListAreaRef = useRef<ChatMessageListAreaInstance | null>(null)
  const messageComposerAreaRef = useRef<ChatMessageComposerAreaInstance | null>(null)

  /** 透传 CwChatMessageList 实例，供 useChatMessagesPanelScroll 使用 */
  const messageListRef = useMemo<RefObject<CwChatMessageListHandle | null>>(
    () => ({
      get current() {
        return messageListAreaRef.current?.messageListRef?.current ?? null
      },
    }),
    [],
  )

  /** 透传 CwChatMessageComposer 实例，供外部调用 */
  const messageComposerRef = useMemo<RefObject<CwChatMessageComposerHandle | null>>(
    () => ({
      get current() {
        return messageComposerAreaRef.current?.composerRef?.current ?? null
      },
    }),
    [],
  )

  /** 纵向分栏：上方消息区占容器高度比例 */
  const [listComposerSplitSize, setListComposerSplitSize] = useState(0.72)

  const { syncAtBottomFromUserScroll, scheduleScrollToBottom, pinToBottom } =
    useChatMessagesPanelScroll(messageListRef)

  const isConversationMode = useMemo(
    () => props.headerMode === 'conversation',
    [props.headerMode],
  )

  const showPickConversationHint = useMemo(
    () => isConversationMode && props.conversation == null,
    [isConversationMode, props.conversation],
  )

  const effectiveShowVoiceCall = useMemo(
    () =>
      props.showVoiceCall ??
      Boolean(props.conversation && !chatConversationIsMultiParty(props.conversation)),
    [props.showVoiceCall, props.conversation],
  )

  const effectiveShowRemoteAssist = useMemo(
    () =>
      props.showRemoteAssist ??
      Boolean(props.conversation && !chatConversationIsMultiParty(props.conversation)),
    [props.showRemoteAssist, props.conversation],
  )

  /** 是否渲染消息列表 + 输入区（会话模式需已选会话） */
  const showMessageBody = useMemo(
    () => !isConversationMode || props.conversation != null,
    [isConversationMode, props.conversation],
  )

  /** 宽屏未选会话：顶栏 Nav 与消息体一并隐藏，仅保留占位区 */
  const showMessageColumnHeader = !showPickConversationHint

  const useSplitListComposer = useMemo(
    () => props.fixedTextareaRows === undefined && !props.dockedComposer,
    [props.fixedTextareaRows, props.dockedComposer],
  )

  const showPeerSender = useMemo(() => {
    if (props.composerVariant === 'workspace') return false
    if (!props.conversation) return true
    return chatConversationIsMultiParty(props.conversation)
  }, [props.composerVariant, props.conversation])

  const clearMultiSelectOnConversationChange = useMemo(
    () => props.headerMode === 'conversation',
    [props.headerMode],
  )

  const conversationIdForMultiSelect = props.conversation?.id

  /** 切换会话时强制重建消息列表，避免沿用上一会话的列表内部状态 */
  const messageListRemountKey = useMemo(() => {
    const id = props.conversation?.id
    if (id != null && id !== '') return id
    if (props.headerTitle != null && String(props.headerTitle).trim() !== '')
      return `custom:${props.headerTitle}`
    return '__no-conversation__'
  }, [props.conversation?.id, props.headerTitle])

  const threadScrollDeps = useMemo(() => {
    const arr = props.messages
    const last = arr.length > 0 ? arr[arr.length - 1] : undefined
    // 拼成稳定 string，避免每次返回新数组导致 Object.is 永不等、Thinking 时疯狂贴底
    return [
      messageListRemountKey,
      arr.length,
      last?.id ?? '',
      last?.content ?? '',
      last?.status ?? '',
      chatMessageDisplaySpecScrollFingerprint(last),
      props.activeAiStreamRunId ?? '',
      props.loading ? '1' : '0',
    ].join('\0')
  }, [
    messageListRemountKey,
    props.messages,
    props.activeAiStreamRunId,
    props.loading,
  ])

  useChatMessagesThreadAutoScrollWatch({
    loading: props.loading ?? false,
    loadingOlder: props.messagesLoadingOlder ?? false,
    scheduleScrollToBottom,
    deps: threadScrollDeps,
  })

  const {
    messageSelectionActive,
    selectedMessageIds,
    enterMessageSelectionWithSeed,
    exitMessageSelection,
    toggleSelectAllVisibleMessages,
    onMessageListSelectedIdsUpdate,
  } = useChatMessageMultiSelect({
    messages: props.messages,
    clearOnConversationChange: clearMultiSelectOnConversationChange,
    conversationId: conversationIdForMultiSelect,
    getMessagesViewport: () => messageListRef.current?.getViewport() ?? null,
  })

  const effectiveComposerDisabled = Boolean(
    props.composerDisabled || messageSelectionActive,
  )

  /** workspace 助手列：Markdown 去气泡 padding，与工具行同一左缘 */
  const listPeerBubbleAppearance: CwChatMessageBubbleAppearance | undefined = useMemo(
    () =>
      props.composerVariant === 'workspace'
        ? CW_AI_ASSISTANT_BUBBLE_APPEARANCE
        : undefined,
    [props.composerVariant],
  )

  const listAlwaysFullWidthBubbles = useMemo(
    () => Boolean(props.alwaysFullWidthBubbles) || props.composerVariant === 'workspace',
    [props.alwaysFullWidthBubbles, props.composerVariant],
  )

  const listLayoutVariant = useMemo(
    () => (props.composerVariant === 'workspace' ? 'workspace' : 'default'),
    [props.composerVariant],
  )

  const listAiReplyActive = useMemo(
    () =>
      props.composerVariant === 'workspace' &&
      Boolean(props.activeAiStreamRunId || props.outboundHoldActive),
    [props.composerVariant, props.activeAiStreamRunId, props.outboundHoldActive],
  )

  /** Cursor / workspace 新会话：输入框置顶，不展示空状态文案 */
  const workspaceEmptyComposerTop = useMemo(
    () =>
      props.composerVariant === 'workspace' &&
      props.dockedComposer === true &&
      props.messages.length === 0 &&
      !props.loading,
    [props.composerVariant, props.dockedComposer, props.messages.length, props.loading],
  )

  const onDragEnterMessageSelection = useCallback(
    (m: ChatMessage) => {
      if (!props.enableMessageMultiSelect) return
      if (imMessageBlocksSocialActions(m)) return
      enterMessageSelectionWithSeed(m.id)
    },
    [props.enableMessageMultiSelect, enterMessageSelectionWithSeed],
  )

  const focusComposerNonce = props.focusComposerNonce

  useEffect(() => {
    if (focusComposerNonce == null || focusComposerNonce <= 0) return
    void messageComposerAreaRef.current?.focusComposer?.()
  }, [focusComposerNonce])

  return {
    messageListAreaRef,
    messageComposerAreaRef,
    messageListRef,
    messageComposerRef,
    listComposerSplitSize,
    setListComposerSplitSize,
    syncAtBottomFromUserScroll,
    scheduleScrollToBottom,
    pinToBottom,
    isConversationMode,
    showPickConversationHint,
    effectiveShowVoiceCall,
    effectiveShowRemoteAssist,
    showMessageBody,
    showMessageColumnHeader,
    useSplitListComposer,
    showPeerSender,
    messageListRemountKey,
    messageSelectionActive,
    selectedMessageIds,
    enterMessageSelectionWithSeed,
    exitMessageSelection,
    toggleSelectAllVisibleMessages,
    onMessageListSelectedIdsUpdate,
    effectiveComposerDisabled,
    listPeerBubbleAppearance,
    listAlwaysFullWidthBubbles,
    listLayoutVariant,
    listAiReplyActive,
    workspaceEmptyComposerTop,
    onDragEnterMessageSelection,
  }
}

/** `useChatMessageColumnModel` 的返回类型（对齐 vue-ui 的同名导出） */
export type ChatMessageColumnModel = ReturnType<typeof useChatMessageColumnModel>