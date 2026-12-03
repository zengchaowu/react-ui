import { useEffect, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { isStandaloneMediaChatMessageType } from '@zengchaowu/shared/functions/im/imStandaloneMediaOutbound'
import { showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import { useChatViewPageComposer } from './useChatViewPageComposer'
import { useChatViewPageRealtime } from './useChatViewPageRealtime'
import { useChatStickerPacks } from './useChatStickerPacks'

/**
 * 站点必须注入的实现：IM 核心骨架、AI 流式回复、会话切换与站点登录引导。
 * 各站点只保留自己专属的工厂 shim，页面编排统一收敛在 chat-kit。
 */
export interface ChatViewPageAppDeps {
  useChatViewPageCore: () => any
  useChatViewPageStreaming: (core: any) => any
  useChatViewPageConversationSwitch: (options: any) => any
  useChatMessageForward: any
  useChatViewMessageComposerSubmit: any
  getAuthSub: () => string | null
}

/**
 * 聊天页总编排：持有会话/消息基础 state 与视口，按功能域装配子 hook
 * （消息列表与本地缓存 / 输入草稿与快捷操作 / 实时通道与已读 / 会话切换与生命周期）。
 * 对应 Vue `createUseChatViewPage`；Vue 的 Ref 改为值 + getter / setter。
 */
export function createUseChatViewPage(deps: ChatViewPageAppDeps) {
  return function useChatViewPage() {
    const t = useCommonChatKitText()
    const core = deps.useChatViewPageCore()
    const coreRef = useRef(core)
    coreRef.current = core
    /** 会话列表右键菜单关闭（由会话切换域提供，输入域回调延迟执行） */
    const closeConversationContextMenuRef = useRef<() => void>(() => {})

    const streaming = deps.useChatViewPageStreaming(core)

    const {
      activeAiStreamRunId,
      outboundHoldActive,
      isMessageInputDisabled,
      enqueueOrDispatchOutbound,
      onStopActiveAiReply,
      onAiReplyStart,
      onAiReplyDelta,
      onAiReplyThoughtDelta,
      onAiReplyTaskNote,
      onAiReplyDone,
      onAiReplyToolStart,
      onAiReplyToolDone,
      onRetryAgentProxy,
      sendToolbarPickedAsStandaloneMedia,
      sendVoiceMessage,
      retryFailedStandaloneMedia,
      messageInputMentionItems,
      chatMentionLabelResolver,
      chatMentionProfileResolver,
      resolveForwardMentionLabel,
      resolveChatUserProfile,
      prepareTransferMemberCandidates,
    } = streaming

    // —— 实时通道 / 已读回执 ——
    const { applyConversationMessagesCleared, applyConversationGone, setupImSocket } =
      useChatViewPageRealtime({
        getActiveId: () => coreRef.current.getActiveId(),
        setActiveId: (conversationId: string | null) =>
          coreRef.current.setActiveId(conversationId),
        getMessages: () => coreRef.current.getMessages(),
        setMessages: (updater) => coreRef.current.setMessages(updater),
        getConversations: () => coreRef.current.getConversations(),
        setConversations: (updater) => coreRef.current.setConversations(updater),
        hydrateAndMapMessages: (...args) => coreRef.current.hydrateAndMapMessages(...args),
        imRowsToChatMessagesWithProfiles: (...args) =>
          coreRef.current.imRowsToChatMessagesWithProfiles(...args),
        alignActiveConversationFromRaw: (raw) =>
          coreRef.current.alignActiveConversationFromRaw(raw),
        syncConversationsFromServer: () => coreRef.current.syncConversationsFromServer(),
        appendFromSideBufferRef: core.appendFromSideBufferRef,
        getMessagesViewport: () => coreRef.current.getMessagesViewport(),
        outboundInflight: core.outboundInflight,
        revokeLocalMediaPreview: (clientMessageId) =>
          coreRef.current.revokeLocalMediaPreview(clientMessageId),
        getConversationListAssemblyOpts: () =>
          coreRef.current.buildConversationListAssemblyOpts(),
        applyConversationReadAfterServerAck: (...args) =>
          coreRef.current.applyConversationReadAfterServerAck(...args),
        patchActiveConversationMessageFromImRow: (...args) =>
          coreRef.current.patchActiveConversationMessageFromImRow(...args),
        refreshConversationsFromDexie: () => coreRef.current.refreshConversationsFromDexie(),
        markOutboundFailed: (...args) => coreRef.current.markOutboundFailed(...args),
        onAiReplyStart,
        onAiReplyDelta,
        onAiReplyThoughtDelta,
        onAiReplyTaskNote,
        onAiReplyDone,
        onAiReplyToolStart,
        onAiReplyToolDone,
        conversationMemberProfileCache: core.conversationMemberProfileCache,
      })

    async function onRetryOutbound(m: ChatMessage) {
      const cid = coreRef.current.getActiveId()
      if (!cid) return
      const cmid = m.clientMessageId?.trim()
      const isStandaloneMedia = isStandaloneMediaChatMessageType(m.type)
      if (
        cmid &&
        isStandaloneMedia &&
        (m.mediaUploadStatus === 'failed' || m.status === 'failed')
      ) {
        const r = await retryFailedStandaloneMedia(cid, cmid)
        if (r === 'blob_not_persisted') {
          showMessage(t('commonChatKit.chatView.localCopyTooLarge'), 'warning')
          return
        }
        if (r === 'no_blob') {
          showMessage(t('commonChatKit.chatView.localCopyMissing'), 'warning')
          return
        }
        if (r !== 'not_retryable') {
          if (r === 'upload_failed') {
            showMessage(t('commonChatKit.chatView.uploadStillFailing'), 'error')
          }
          return
        }
      }
      if (m.status !== 'failed') return
      void coreRef.current.retryOutboundSend(cid, m)
    }

    // —— 输入草稿与快捷操作 ——
    const { stickerPacks: chatStickerPacks, ensureLoaded: ensureStickerPacksLoadedInjected } =
      useChatStickerPacks()

    const composer = useChatViewPageComposer({
      getActiveId: () => coreRef.current.getActiveId(),
      getMessages: () => coreRef.current.getMessages(),
      setMessages: (updater) => coreRef.current.setMessages(updater),
      displayMessages: core.displayMessages,
      currentConversation: core.currentConversation,
      getConversations: () => coreRef.current.getConversations(),
      imApi: core.imApi,
      isBelowMd: core.isBelowMd,
      mobileChatStack: core.mobileChatStack,
      mobileMessageColumnRef: core.mobileMessageColumnRef,
      desktopMessageColumnRef: core.desktopMessageColumnRef,
      getMobileComposer: () => coreRef.current.mobileMessageInputRef.current,
      getDesktopComposer: () => coreRef.current.desktopMessageInputRef.current,
      composerDraftByConversation: core.composerDraftByConversation,
      setComposerDraftByConversation: core.setComposerDraftByConversation,
      conversationMemberProfileCache: core.conversationMemberProfileCache,
      conversationMemberProfileCacheTick: core.conversationMemberProfileCacheTick,
      messageInputMentionItems,
      chatMentionLabelResolver,
      chatMediaBubbleMaxSide: core.chatMediaBubbleMaxSide,
      stickerPacks: chatStickerPacks,
      ensureStickerPacksLoaded: ensureStickerPacksLoadedInjected,
      useChatMessageForward: deps.useChatMessageForward,
      useChatViewMessageComposerSubmit: deps.useChatViewMessageComposerSubmit,
      resolveForwardMentionLabel,
      resolveChatUserProfile,
      prepareTransferMemberCandidates,
      scheduleScrollMessagesToBottom: (force) =>
        coreRef.current.scheduleScrollMessagesToBottom(force),
      pinChatMessagesToBottom: () => coreRef.current.pinChatMessagesToBottom(),
      getMessagesViewport: () => coreRef.current.getMessagesViewport(),
      closeConversationContextMenu: () => closeConversationContextMenuRef.current(),
      patchActiveConversationMessageByClientId: (...args) =>
        coreRef.current.patchActiveConversationMessageByClientId(...args),
      refreshConversationsFromDexie: () => coreRef.current.refreshConversationsFromDexie(),
      refreshConversationMessages: (conversationId) =>
        coreRef.current.refreshConversationMessages(conversationId),
      imRowsToChatMessagesWithProfiles: (...args) =>
        coreRef.current.imRowsToChatMessagesWithProfiles(...args),
      dispatchOutboundSend: (...args) => coreRef.current.dispatchOutboundSend(...args),
      enqueueOrDispatchOutbound: (item) => enqueueOrDispatchOutbound(item),
      sendToolbarPickedAsStandaloneMedia: (toolKey, files) =>
        sendToolbarPickedAsStandaloneMedia(toolKey, files),
      sendVoiceMessage: (payload) => sendVoiceMessage(payload),
    })

    const {
      activeConversationHistoryContext,
      openActiveConversationHistory,
      replyingPreview,
      clearReply,
      loadComposerDraftsFromDexie,
      stickerPacks,
      ensureStickerPacksLoaded: ensureStickerPacksLoadedFromComposer,
      onChatAttachmentPreviewOpen,
      onMarkdownCodeBlockCopy,
      onMarkdownImageContextMenu,
      openMessageInlineAttachmentsDialog,
      openForwardBundleDetailDialog,
      onChatMessageListContextMenu,
      onChatMessageListLongPress,
      onMultiSelectBatchAction,
      handleMessageInputSubmit,
      handleMessageInputToolbarAction,
      handleSendVoiceMessage,
      onChatMessageClick,
      onComposerToolbarFilesPicked,
      handleStickerPick,
    } = composer

    // 消息列 ref 同步：登记一次（内部按 isBelowMd 变化重新解析），msgLoading 用可变对象保持最新
    const columnSyncOptsRef = useRef({
      getActiveId: () => coreRef.current.getActiveId(),
      msgLoading: false,
      getMessages: () => coreRef.current.getMessages(),
    })
    columnSyncOptsRef.current.msgLoading = core.msgLoading
    useEffect(() => {
      coreRef.current.setupMessageColumnRefsSync(columnSyncOptsRef.current)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // 切换会话：贴底 + 确保成员档案
    useEffect(() => {
      coreRef.current.pinChatMessagesToBottom()
      const cid = coreRef.current.getActiveId()
      if (cid) void coreRef.current.ensureConversationMemberProfiles(cid)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [core.activeId])

    // —— 会话切换与生命周期 ——
    const conversationSwitch = deps.useChatViewPageConversationSwitch({
      routeQuery: core.getRouteQuery(),
      routePath: core.getRoutePath(),
      push: (location: { path: string; query: Record<string, unknown> }) =>
        core.pushRoute(location),
      replace: (location: { path: string; query: Record<string, unknown> }) =>
        core.replaceRoute(location),
      back: () => core.back(),
      imApi: core.imApi,
      isBelowMd: core.isBelowMd,
      getMobileChatStack: () => coreRef.current.mobileChatStack,
      setMobileChatStack: (stack: 'list' | 'detail') => coreRef.current.setMobileChatStack(stack),
      setMobileMessagePane: (pane: 'messages' | 'manage') =>
        coreRef.current.setMobileMessagePane(pane),
      getActiveId: () => coreRef.current.getActiveId(),
      setActiveId: (conversationId: string | null) => coreRef.current.setActiveId(conversationId),
      getMessages: () => coreRef.current.getMessages(),
      setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) =>
        coreRef.current.setMessages(updater),
      getConversations: () => coreRef.current.getConversations(),
      setConversations: (updater: (prev: ChatConversation[]) => ChatConversation[]) =>
        coreRef.current.setConversations(updater),
      getFilteredConversations: () => coreRef.current.filteredConversations,
      getCurrentConversation: () => coreRef.current.currentConversation,
      getConversationListPanel: () => coreRef.current.conversationListPanelRef.current ?? null,
      stripConversationIdQuery: () => coreRef.current.stripConversationIdQuery(),
      loadMessages: (conversationId: string) => coreRef.current.loadMessages(conversationId),
      refreshConversationsFromDexie: () => coreRef.current.refreshConversationsFromDexie(),
      syncConversationsFromServer: () => coreRef.current.syncConversationsFromServer(),
      loadConversationLocalPrefs: () => coreRef.current.loadConversationLocalPrefs(),
      persistConversationPref: (
        conversationId: string,
        patch: { pinned?: boolean; muted?: boolean; chatBackground?: string | null },
      ) => coreRef.current.persistConversationPref(conversationId, patch),
      applyConversationMessagesCleared: (conversationId: string) =>
        applyConversationMessagesCleared(conversationId),
      applyConversationGone: (conversationId: string) =>
        applyConversationGone(conversationId),
      getActiveConversationHistoryContext: () => activeConversationHistoryContext,
      requestComposerFocus: () => coreRef.current.requestComposerFocus(),
      pinChatMessagesToBottom: () => coreRef.current.pinChatMessagesToBottom(),
      scheduleScrollMessagesToBottom: (force?: boolean) =>
        coreRef.current.scheduleScrollMessagesToBottom(force),
      updateChatMediaBubbleMaxFromEl: (el: HTMLElement | null) =>
        coreRef.current.updateChatMediaBubbleMaxFromEl(el),
      getMessagesViewport: () => coreRef.current.getMessagesViewport(),
      setupImSocket,
      loadComposerDraftsFromDexie,
      abandonPendingOutboundOnAppExit: () => coreRef.current.abandonPendingOutboundOnAppExit(),
      syncChatShellMobileTabbarVisibility: () =>
        coreRef.current.syncChatShellMobileTabbarVisibility(),
      teardownMessagesAreaResizeObserver: () =>
        coreRef.current.teardownMessagesAreaResizeObserver(),
      localMediaPreviewUrls: core.localMediaPreviewUrls,
    })

    const {
      mobileBackFromManage,
      mobileBackToList,
      onConversationManageUpdated,
      onConversationManagePrefsChanged,
      onConversationMessagesCleared,
      onConversationGone,
      handleOpenConversationManage,
      newConvInlinePanel,
      newPeerUserIdInput,
      newConvSubmitting,
      newConvPopupPlugins,
      onNewConvPopupVisibleChange,
      openAgentSelectDialog,
      openNewConversationByPeerInputDialog,
      createAndOpenMemberPickerConversation,
      closeInlineNewConversationPanel,
      createAndOpenConversationByPeerInput,
      closeConversationContextMenu,
      onConversationListContextMenu,
      onConversationSwipeRowAction,
      onSelectConversation,
    } = conversationSwitch
    closeConversationContextMenuRef.current = closeConversationContextMenu

    const loading = Boolean(core.listLoading || core.msgLoading)
    const messagesLoading = Boolean(core.msgLoading)
    const myUserId = deps.getAuthSub()

    return {
      isBelowMd: core.isBelowMd,
      conversationPanelSize: core.conversationPanelSize,
      conversationListPanelRef: core.conversationListPanelRef,
      newPeerUserIdInput,
      newConvSubmitting,
      newConvInlinePanel,
      newConvPopupPlugins,
      filteredConversations: core.filteredConversations,
      listLoading: core.listLoading,
      activeId: core.activeId,
      setActiveId: core.setActiveId,
      onNewConvPopupVisibleChange,
      openAgentSelectDialog,
      openNewConversationByPeerInputDialog,
      createAndOpenMemberPickerConversation,
      closeInlineNewConversationPanel,
      createAndOpenConversationByPeerInput,
      onConversationListContextMenu,
      onConversationSwipeRowAction,
      onSelectConversation,
      desktopMessageColumnRef: core.desktopMessageColumnRef,
      composerFocusNonce: core.composerFocusNonce,
      requestComposerFocus: core.requestComposerFocus,
      displayMessages: core.displayMessages,
      messages: core.messages,
      setMessages: core.setMessages,
      loading,
      messagesLoading,
      messagesLoadingOlder: core.messagesLoadingOlder,
      messagesHasOlder: core.messagesHasOlder,
      onLoadOlderImMessages: core.onLoadOlderImMessages,
      currentConversation: core.currentConversation,
      messagesBackgroundLayerStyle: core.messagesBackgroundLayerStyle,
      chatMentionLabelResolver,
      chatMentionProfileResolver,
      chatTransferProfileResolver: resolveChatUserProfile,
      chatMediaBubbleMaxSide: core.chatMediaBubbleMaxSide,
      isMessageInputDisabled,
      messageInputMentionItems,
      activeAiStreamRunId,
      outboundHoldActive,
      onMessagesViewportScroll: core.onMessagesViewportScroll,
      onChatMessageListContextMenu,
      onChatMessageListLongPress,
      onMultiSelectBatchAction,
      openPeerProfileDialog: core.openPeerProfileDialog,
      openMentionProfileDialog: core.openMentionProfileDialog,
      onRetryAgentProxy,
      onRetryOutbound,
      onChatAttachmentPreviewOpen,
      openMessageInlineAttachmentsDialog,
      openForwardBundleDetailDialog,
      onMarkdownCodeBlockCopy,
      onMarkdownImageContextMenu,
      handleMessageInputSubmit,
      handleSendVoiceMessage,
      handleMessageInputToolbarAction,
      onChatMessageClick,
      onComposerToolbarFilesPicked,
      handleStickerPick,
      stickerPacks,
      ensureStickerPacksLoaded: ensureStickerPacksLoadedFromComposer,
      handleOpenConversationManage,
      mobileMessageStackLayer: core.mobileMessageStackLayer,
      mobileBackFromManage,
      myUserId,
      onConversationManageUpdated,
      onConversationMessagesCleared,
      onConversationGone,
      onConversationManagePrefsChanged,
      openActiveConversationHistory,
      activeConversationHistoryContext,
      onStopActiveAiReply,
      mobileChatStack: core.mobileChatStack,
      mobileMessageColumnRef: core.mobileMessageColumnRef,
      iconChevronLeft: core.iconChevronLeft,
      mobileBackToList,
      replyingPreview,
      clearReply,
    }
  }
}