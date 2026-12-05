import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import type {
  ChatConversation,
  ChatMessage,
  ChatMessageQuotePreview,
} from '@zengchaowu/shared/types/im-chat'
import { attachQuotePreviewsToMessages } from '@zengchaowu/shared/functions/im/imQuotePreview'
import { buildChatNavBarClass } from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
import { resolveChatPublicAssetOrigin } from '@zengchaowu/shared/functions/chat/lib/resolveChatStaticAssetBaseUrl'
import {
  buildChatComposerMobileMoreItems,
  buildChatComposerToolbarItems,
} from '@zengchaowu/shared/functions/chat/lib/buildChatComposerToolbarItems'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'
import { chatMessagesContentClassForSelection } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { CW_NAV_BAR_TEXT_BUTTON_CLASS } from '../CwNavBar'
import type { CwChatMessageListHandle } from '../CwChatMessageList/CwChatMessageList'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer/types'
import type { CwChatStickerPackItem } from '../CwChatToolbar/types'
import type {
  CwImMentionProfileResolver,
  CwMessageInputMentionItem,
} from '../CwChatMessageCell/mentionProfile.types'
import type { CwChatViewMobileMessagesShellHandle } from '../CwChatViewMobileMessagesShell/types'
import { useChatMessageMultiSelect } from '../../chatKit/hooks/chatView/useChatMessageMultiSelect'
import {
  useChatComposerVoiceInput,
  type SendVoiceMessagePayload,
} from '../../chatKit/hooks/chatView/chatComposerVoiceInputRuntime'
import {
  chatMessageDisplaySpecScrollFingerprint,
  useChatMessagesPanelScroll,
  useChatMessagesThreadAutoScrollWatch,
} from '../../hooks/useChatMessagesPanelScroll'

/** `CwChatViewMobileMessageColumn` 的 props 定义（供组件与 model 共用） */
export interface ChatViewMobileMessageColumnProps {
  currentConversation: ChatConversation | null
  displayMessages: ChatMessage[]
  loading: boolean
  iconChevronLeft: string
  chatHeaderClass: string
  chatMessagesClass: string
  chatMessagesContentClass: string
  chatAreaClass: string
  mentionLabelResolver?: (userId: string) => string
  mentionProfileResolver?: CwImMentionProfileResolver
  transferProfileResolver?: (userId: string) => { name: string } | undefined
  mediaBubbleMaxSide: number
  isMessageInputDisabled: boolean
  messageInputMentionItems: CwMessageInputMentionItem[] | undefined
  activeAiStreamRunId: string | null
  outboundHoldActive?: boolean
  replyPreview?: ChatMessageQuotePreview | null
  enableMessageMultiSelect?: boolean
  /** 递增以聚焦底部输入框（如新建会话） */
  focusComposerNonce?: number
  messagesHasOlder?: boolean
  messagesLoadingOlder?: boolean
  onLoadOlder?: () => void | Promise<void>
  stickerPacks?: CwChatStickerPackItem[]
  messagesBackgroundLayerStyle?: Record<string, string> | null
  onSendVoiceMessage?: (payload: SendVoiceMessagePayload) => void | Promise<void>
}

export interface UseChatViewMobileMessageColumnModelOptions {
  /** 顶栏返回键（非多选态）触发 */
  onMobileBack: () => void
  /** 消息列表滚动触发 */
  onScroll: () => void
}

/** 移动端消息列底栏文字按钮（次要 / 品牌） */
const mobileNavBarTextButtonSecondary = [
  CW_NAV_BAR_TEXT_BUTTON_CLASS,
  'text-[var(--text-color-secondary)]',
].join(' ')
const mobileNavBarTextButtonBrand = [
  CW_NAV_BAR_TEXT_BUTTON_CLASS,
  'text-[var(--brand-color-6)]',
].join(' ')

/** `CwChatViewMobileMessageColumn` 中除模板外的状态、派生与滚动逻辑 */
export function useChatViewMobileMessageColumnModel(
  props: ChatViewMobileMessageColumnProps,
  options: UseChatViewMobileMessageColumnModelOptions,
  shellRef: RefObject<CwChatViewMobileMessagesShellHandle | null>,
) {
  const messageComposerRef = useRef<CwChatMessageComposerHandle | null>(null)

  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 透传外壳里的 `CwChatMessageList` 实例，供滚动/多选使用 */
  const messageListRef = useMemo<RefObject<CwChatMessageListHandle | null>>(
    () => ({
      get current() {
        return shellRef.current?.messageListRef.current ?? null
      },
    }),
    [shellRef],
  )

  const displayMessagesForList = useMemo(
    () => attachQuotePreviewsToMessages(props.displayMessages, props.mentionLabelResolver),
    [props.displayMessages, props.mentionLabelResolver],
  )

  const mobileMessagesShellKey = props.currentConversation?.id ?? '__no-conversation__'

  const conversationIdForMultiSelect = props.currentConversation?.id

  const {
    messageSelectionActive,
    selectedMessageIds,
    enterMessageSelectionWithSeed,
    exitMessageSelection,
    toggleSelectAllVisibleMessages,
    onMessageListSelectedIdsUpdate,
  } = useChatMessageMultiSelect({
    messages: props.displayMessages,
    clearOnConversationChange: true,
    conversationId: conversationIdForMultiSelect,
    getMessagesViewport: () => messageListRef.current?.getViewport() ?? null,
  })

  const messageListContentClass = useMemo(
    () =>
      chatMessagesContentClassForSelection(
        props.chatMessagesContentClass,
        messageSelectionActive,
        props.enableMessageMultiSelect,
      ),
    [props.chatMessagesContentClass, messageSelectionActive, props.enableMessageMultiSelect],
  )

  const chatPublicAssetOrigin = useMemo(() => resolveChatPublicAssetOrigin(), [])

  const effectiveComposerDisabled = props.isMessageInputDisabled

  const showMultiSelectActionBar =
    Boolean(props.enableMessageMultiSelect) && messageSelectionActive

  const selectedMessagesOrdered = useMemo(() => {
    const byId = new Map(props.displayMessages.map((message) => [String(message.id), message]))
    return selectedMessageIds
      .map((id) => byId.get(String(id)))
      .filter((message): message is ChatMessage => Boolean(message))
  }, [props.displayMessages, selectedMessageIds])

  const showVoiceCallInComposer = useMemo(
    () =>
      Boolean(
        props.currentConversation &&
          !chatConversationIsMultiParty(props.currentConversation),
      ),
    [props.currentConversation],
  )

  const showRemoteAssistInComposer = showVoiceCallInComposer

  const composerToolbarItems = useMemo(
    () =>
      buildChatComposerToolbarItems({
        showVoiceCall: showVoiceCallInComposer,
        showRemoteAssist: showRemoteAssistInComposer,
      }),
    [showVoiceCallInComposer, showRemoteAssistInComposer],
  )

  const mobileMorePanelItems = useMemo(
    () =>
      buildChatComposerMobileMoreItems({
        showVoiceCall: showVoiceCallInComposer,
        showRemoteAssist: showRemoteAssistInComposer,
      }),
    [showVoiceCallInComposer, showRemoteAssistInComposer],
  )

  const mobileNavBarClass = useMemo(
    () => buildChatNavBarClass(props.chatHeaderClass, { safeTop: true }),
    [props.chatHeaderClass],
  )

  const { syncAtBottomFromUserScroll, scheduleScrollToBottom, pinToBottom } =
    useChatMessagesPanelScroll(messageListRef)

  const onListScroll = useCallback(() => {
    syncAtBottomFromUserScroll()
    optionsRef.current.onScroll()
  }, [syncAtBottomFromUserScroll])

  const threadScrollDeps = useMemo(() => {
    const list = props.displayMessages
    const last = list.length > 0 ? list[list.length - 1] : undefined
    return [
      mobileMessagesShellKey,
      list.length,
      last?.id ?? '',
      last?.content ?? '',
      last?.status ?? '',
      chatMessageDisplaySpecScrollFingerprint(last),
      props.activeAiStreamRunId ?? '',
      props.loading ? '1' : '0',
    ].join('\0')
  }, [
    mobileMessagesShellKey,
    props.displayMessages,
    props.activeAiStreamRunId,
    props.loading,
  ])

  useChatMessagesThreadAutoScrollWatch({
    loading: props.loading,
    loadingOlder: props.messagesLoadingOlder ?? false,
    scheduleScrollToBottom,
    deps: threadScrollDeps,
  })

  /** 进入多选时收起底栏扩展面板 */
  useEffect(() => {
    if (!messageSelectionActive) return
    messageComposerRef.current?.closeMobileAccessoryPanel?.()
  }, [messageSelectionActive])

  /** 列表挂载 / loading 结束后强制贴底一次 */
  useEffect(() => {
    if (
      !messageListRef.current ||
      props.loading ||
      props.messagesLoadingOlder ||
      props.displayMessages.length === 0
    ) {
      return
    }
    scheduleScrollToBottom(true)
    // 等价 Vue `watch([messageListRef, loading], …, { flush: 'post' })`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.loading, props.messagesLoadingOlder, scheduleScrollToBottom])

  const focusComposer = useCallback(async () => {
    await Promise.resolve()
    messageComposerRef.current?.getMessageInputRef()?.getEditor()?.commands.focus()
  }, [])

  const focusComposerNonce = props.focusComposerNonce
  useEffect(() => {
    if (focusComposerNonce == null || focusComposerNonce <= 0) return
    void focusComposer()
  }, [focusComposerNonce, focusComposer])

  /** 切换会话：收起底栏扩展面板 */
  const currentConversationId = props.currentConversation?.id
  useEffect(() => {
    messageComposerRef.current?.closeMobileAccessoryPanel?.()
  }, [currentConversationId])

  const { onVoiceRecordStart, onVoiceRecordEnd, onVoiceModeChange, voiceWaveformLevels } =
    useChatComposerVoiceInput(messageComposerRef, focusComposer, props.onSendVoiceMessage)

  const onMobileHeaderBackClick = useCallback(() => {
    if (messageSelectionActive) {
      exitMessageSelection()
      return
    }
    optionsRef.current.onMobileBack()
  }, [messageSelectionActive, exitMessageSelection])

  return {
    displayMessagesForList,
    mobileMessagesShellKey,
    messageListRef,
    messageComposerRef,
    messageSelectionActive,
    selectedMessageIds,
    enterMessageSelectionWithSeed,
    exitMessageSelection,
    toggleSelectAllVisibleMessages,
    onMessageListSelectedIdsUpdate,
    messageListContentClass,
    chatPublicAssetOrigin,
    effectiveComposerDisabled,
    showMultiSelectActionBar,
    selectedMessagesOrdered,
    composerToolbarItems,
    mobileMorePanelItems,
    mobileNavBarClass,
    mobileNavBarTextButtonSecondary,
    mobileNavBarTextButtonBrand,
    onMobileHeaderBackClick,
    onListScroll,
    focusComposer,
    scheduleScrollToBottom,
    pinToBottom,
    onVoiceRecordStart,
    onVoiceRecordEnd,
    onVoiceModeChange,
    voiceWaveformLevels,
  }
}

/** `useChatViewMobileMessageColumnModel` 的返回类型（对齐 vue-ui 的同名导出） */
export type ChatViewMobileMessageColumnModel = ReturnType<
  typeof useChatViewMobileMessageColumnModel
>