import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { CwChatStickerPackItem } from '@zengchaowu/shared/types/chat/stickerPack'
import type { CwMessageInputMentionItem } from '../../../components/CwChatMessageCell/mentionProfile.types'
import type { CwChatMessageComposerHandle } from '../../../components/CwChatMessageComposer/types'
import type { CwChatMessageComposerAreaHandle } from '../../../components/CwChatMessageComposerArea/types'
import type { CwChatToolbarActionPayload } from '../../../components/CwChatToolbar'
import type { TransferMemberOption } from '../../../components/BsChatTransferMemberPickerPanel/types'
import type { ConversationMemberProfileCache } from '@zengchaowu/shared/functions/im/imMentionAllowedUserIds'
import { imMessageBlocksSocialActions } from '@zengchaowu/shared/functions/im/imMessageSocialActions'
import { patchChatWalletTransferReceiverNamesFromMemberMap } from '@zengchaowu/shared/functions/im/patchChatWalletTransferReceiverNames'
import { openChatConversationHistoryDialog } from '../../../components/PageChatConversationHistoryView/openChatConversationHistoryDialog'
import type { ChatConversationHistoryContext } from '../../../components/PageChatConversationHistoryView'
import { chatReadonlyMessageActions } from '../../lib/chatReadonlyMessageActions'
import type { createUseChatMessageForward } from './useChatMessageForward'
import { useChatMessageReply } from './useChatMessageReply'
import { useChatWalletMessageFlow } from './useChatWalletMessageFlow'
import { useChatConversationComposerDraft } from './useChatConversationComposerDraft'
import {
  useChatViewMessageSurface,
  type ChatViewMessageMultiSelectState,
} from './useChatViewMessageSurface'
import {
  useChatViewMessageMultiSelect,
  type ChatViewMessageColumnHandle,
} from './useChatViewMessageMultiSelect'
import {
  useChatViewMessageComposerSubmit,
  type PendingOutboundQueueItem,
} from './useChatViewMessageComposerSubmit'
import type { ChatViewMessageSurfaceImApi } from './useChatViewMessageDeleteActions'

/** 站点注入的转发入口（依赖站点转发选择弹窗） */
type UseChatMessageForwardHook = ReturnType<typeof createUseChatMessageForward>

/** 聊天页输入域需要的 IM API 子集 */
export type ChatViewPageComposerImApi = ChatViewMessageSurfaceImApi & {
  getConversationMemberIds: (conversationId: string) => Promise<string[]>
}

/** 消息列暴露的多选 / 多选种子能力（对应 Vue 模板 ref） */
export interface ChatViewPageComposerColumnLike extends ChatViewMessageColumnHandle {
  messageSelectionActive?: boolean
  enterMessageSelectionWithSeed?: (seedMessageId: string) => void
}

/** 窄屏消息列：`focusComposer` 直接暴露在实例上 */
export interface ChatViewPageComposerMobileColumnLike extends ChatViewPageComposerColumnLike {
  focusComposer?: () => void | Promise<void>
}

/** 宽屏消息列：`focusComposer` 在输入区内层实例上 */
export interface ChatViewPageComposerDesktopColumnLike extends ChatViewPageComposerColumnLike {
  messageComposerAreaRef?: RefObject<CwChatMessageComposerAreaHandle | null>
}

/**
 * 聊天页「输入草稿与快捷操作」子 hook：回复/转发/多选、会话内历史、
 * 草稿读写、表情包、钱包快捷入口，以及输入框提交与语音发送。
 * 对应 Vue `useChatViewPageComposer`；Ref 入参改为 getter / 当前值。
 */
export interface UseChatViewPageComposerOptions {
  getActiveId: () => string | null
  /** 真实消息列表 getter（对应 Vue `messages`） */
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  /** 展示用消息列表（对应 Vue `displayMessages`） */
  displayMessages: ChatMessage[]
  currentConversation: ChatConversation | null
  getConversations: () => ChatConversation[]
  imApi: ChatViewPageComposerImApi
  isBelowMd: boolean
  mobileChatStack?: 'list' | 'detail'
  /** 窄屏消息列 ref（对应 Vue `Ref<unknown>`，运行时按消息列实例读取） */
  mobileMessageColumnRef: RefObject<unknown>
  /** 宽屏消息列 ref */
  desktopMessageColumnRef: RefObject<unknown>
  getMobileComposer: () => CwChatMessageComposerHandle | null
  getDesktopComposer: () => CwChatMessageComposerHandle | null
  composerDraftByConversation: Map<string, string>
  setComposerDraftByConversation: (next: Map<string, string>) => void
  conversationMemberProfileCache: ConversationMemberProfileCache
  conversationMemberProfileCacheTick: number
  messageInputMentionItems?: CwMessageInputMentionItem[]
  chatMentionLabelResolver?: (userId: string) => string
  chatMediaBubbleMaxSide: number
  stickerPacks: readonly CwChatStickerPackItem[]
  ensureStickerPacksLoaded: () => void
  /** 站点注入：转发选择弹窗依赖站点 UI */
  useChatMessageForward: UseChatMessageForwardHook
  /** 站点注入：提交入口依赖站点登录引导等 */
  useChatViewMessageComposerSubmit: typeof useChatViewMessageComposerSubmit
  resolveForwardMentionLabel: (userId: string) => string
  resolveChatUserProfile: (userId: string) => { name: string; avatar?: string }
  prepareTransferMemberCandidates: () => Promise<TransferMemberOption[]>
  scheduleScrollMessagesToBottom: (force?: boolean) => void
  pinChatMessagesToBottom?: () => void
  getMessagesViewport: () => HTMLElement | null
  /** 关闭会话列表右键菜单（由页面其它子模块提供，回调延迟执行） */
  closeConversationContextMenu: () => void
  patchActiveConversationMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
  refreshConversationMessages: (conversationId: string | null) => Promise<void>
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  dispatchOutboundSend: (
    conversationId: string,
    clientMessageId: string,
    content: string,
    clientSentAt: string,
    myUserId: string,
    sendRetryCount: number,
    messageType?: string,
    extraDataFallback?: Record<string, unknown>,
  ) => Promise<void>
  enqueueOrDispatchOutbound: (item: PendingOutboundQueueItem) => Promise<void>
  sendToolbarPickedAsStandaloneMedia: (toolKey: string, files: File[]) => Promise<void>
  sendVoiceMessage: (payload: {
    file: File
    durationMs: number
    previewUrl: string
  }) => Promise<void>
}

export function useChatViewPageComposer(options: UseChatViewPageComposerOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 消息列 ref 在站点侧是弱类型（`ChatViewColumnExposed`），运行时按消息列实例读取 */
  function resolveColumn(): ChatViewPageComposerColumnLike | null {
    const current = optionsRef.current
    const raw = current.isBelowMd
      ? current.mobileMessageColumnRef.current
      : current.desktopMessageColumnRef.current
    return (raw as ChatViewPageComposerColumnLike | null) ?? null
  }

  const activeId = options.getActiveId()

  const { openForwardMessageDialog, openForwardMessagesDialog } = options.useChatMessageForward({
    getConversations: () => optionsRef.current.getConversations(),
    getCurrentConversationId: () => optionsRef.current.currentConversation?.id ?? null,
    resolveMentionLabel: options.resolveForwardMentionLabel,
    memberProfileCache: options.conversationMemberProfileCache,
    getConversationMemberIds: (conversationId) =>
      optionsRef.current.imApi.getConversationMemberIds(conversationId),
    dispatchOutboundSend: (...args) => optionsRef.current.dispatchOutboundSend(...args),
    refreshConversationMessages: (conversationId) =>
      optionsRef.current.refreshConversationMessages(conversationId),
    refreshConversationsFromDexie: async () => {
      await optionsRef.current.refreshConversationsFromDexie?.()
    },
  })

  const { replyingPreview, startReply, clearReply, buildReplyExtraData } = useChatMessageReply({
    messages: options.displayMessages,
    conversationId: options.currentConversation?.id ?? null,
    resolveMentionLabel: options.resolveForwardMentionLabel,
    focusComposer: async () => {
      const current = optionsRef.current
      if (current.isBelowMd) {
        const col = current.mobileMessageColumnRef
          .current as ChatViewPageComposerMobileColumnLike | null
        await col?.focusComposer?.()
        return
      }
      const col = current.desktopMessageColumnRef
        .current as ChatViewPageComposerDesktopColumnLike | null
      await col?.messageComposerAreaRef?.current?.focusComposer()
    },
  })

  /** 预览开关会触发布局/焦点变化；关闭后恢复消息区 scrollTop，避免列表「跳位」 */
  const chatAttachmentPreviewSavedScrollTopRef = useRef(0)
  const closeMessageContextMenuRef = useRef<() => void>(() => {})

  const {
    onChatAttachmentPreviewOpen,
    onMarkdownCodeBlockCopy,
    onMarkdownImageContextMenu,
    openMessageInlineAttachmentsDialog,
    openForwardBundleDetailDialog,
    closeMessageContextMenu,
    onChatMessageListContextMenu,
    onChatMessageListLongPress,
    runMultiSelectBatchAction,
  } = useChatViewMessageSurface({
    getDisplayMessages: () => optionsRef.current.displayMessages,
    getCurrentConversation: () => optionsRef.current.currentConversation,
    getMessages: () => optionsRef.current.getMessages(),
    setMessages: (updater) => optionsRef.current.setMessages(updater),
    imApi: options.imApi,
    isBelowMd: options.isBelowMd,
    getMessageMultiSelectState: (): ChatViewMessageMultiSelectState | null => {
      const col = resolveColumn()
      if (!col) return null
      if (typeof col.exitMessageSelection !== 'function') return null
      return {
        active: !!col.messageSelectionActive,
        selectedIds: Array.isArray(col.selectedMessageIds) ? [...col.selectedMessageIds] : [],
        exit: col.exitMessageSelection,
      }
    },
    onReplyToMessage: startReply,
    onForwardMessage: openForwardMessageDialog,
    onForwardMessages: (msgs, mode, orderedIds) => {
      openForwardMessagesDialog(msgs, mode, orderedIds)
    },
    onChatAttachmentPreviewWillOpen: () => {
      chatAttachmentPreviewSavedScrollTopRef.current =
        optionsRef.current.getMessagesViewport()?.scrollTop ?? 0
      closeMessageContextMenuRef.current()
      optionsRef.current.closeConversationContextMenu()
    },
    onChatAttachmentPreviewDidClose: () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const el = optionsRef.current.getMessagesViewport()
          if (!el) return
          el.scrollTop = chatAttachmentPreviewSavedScrollTopRef.current
        })
      })
    },
    onEnterMessageMultiSelect: (m) => {
      if (imMessageBlocksSocialActions(m)) return
      resolveColumn()?.enterMessageSelectionWithSeed?.(m.id)
    },
    refreshConversationsFromDexie: async () => {
      await optionsRef.current.refreshConversationsFromDexie?.()
    },
  })
  closeMessageContextMenuRef.current = closeMessageContextMenu

  const { onMultiSelectBatchAction } = useChatViewMessageMultiSelect({
    isBelowMd: options.isBelowMd,
    mobileMessageColumnRef: options.mobileMessageColumnRef as RefObject<
      ChatViewMessageColumnHandle | null
    >,
    desktopMessageColumnRef: options.desktopMessageColumnRef as RefObject<
      ChatViewMessageColumnHandle | null
    >,
    displayMessages: options.displayMessages,
    runMultiSelectBatchAction,
  })

  const activeConversationHistoryContext = useMemo<ChatConversationHistoryContext>(
    () => ({
      messages: options.displayMessages,
      mentionItems: options.messageInputMentionItems,
      mentionLabelResolver: options.chatMentionLabelResolver,
      mediaBubbleMaxSide: options.chatMediaBubbleMaxSide,
      onAttachmentPreviewOpen: onChatAttachmentPreviewOpen,
      onInlineAttachmentsOpen: openMessageInlineAttachmentsDialog,
      onMarkdownCodeBlockCopy,
      actions: chatReadonlyMessageActions,
    }),
    [
      options.displayMessages,
      options.messageInputMentionItems,
      options.chatMentionLabelResolver,
      options.chatMediaBubbleMaxSide,
      onChatAttachmentPreviewOpen,
      openMessageInlineAttachmentsDialog,
      onMarkdownCodeBlockCopy,
    ],
  )

  const openActiveConversationHistory = useCallback(() => {
    openChatConversationHistoryDialog(activeConversationHistoryContext)
  }, [activeConversationHistoryContext])

  const { clearComposerDraft, loadComposerDraftsFromDexie } = useChatConversationComposerDraft({
    activeId,
    isBelowMd: options.isBelowMd,
    mobileChatStack: options.mobileChatStack,
    getDesktopComposer: () => optionsRef.current.getDesktopComposer(),
    getMobileComposer: () => optionsRef.current.getMobileComposer(),
    getComposerDraftByConversation: () => optionsRef.current.composerDraftByConversation,
    setComposerDraftByConversation: (next) =>
      optionsRef.current.setComposerDraftByConversation(next),
    refreshConversationsFromDexie: async () => {
      await optionsRef.current.refreshConversationsFromDexie?.()
    },
  })

  const { handleWalletToolbarAction, handleWalletMessageClick } = useChatWalletMessageFlow({
    getActiveId: () => optionsRef.current.getActiveId(),
    getMessages: () => optionsRef.current.getMessages(),
    setMessages: (updater) => optionsRef.current.setMessages(updater),
    getCurrentConversation: () => optionsRef.current.currentConversation,
    imRowsToChatMessagesWithProfiles: (...args) =>
      optionsRef.current.imRowsToChatMessagesWithProfiles(...args),
    refreshConversationsFromDexie: async () => {
      await optionsRef.current.refreshConversationsFromDexie?.()
    },
    scheduleScrollMessagesToBottom: (force) =>
      optionsRef.current.scheduleScrollMessagesToBottom(force),
    resolveUserProfile: (userId) => optionsRef.current.resolveChatUserProfile(userId),
    prepareTransferMemberCandidates: () => optionsRef.current.prepareTransferMemberCandidates(),
  })

  const {
    conversationMemberProfileCacheTick,
    conversationMemberProfileCache,
    setMessages,
  } = options
  useEffect(() => {
    const current = optionsRef.current
    const cid = current.getActiveId()?.trim()
    if (!cid) return
    const memberMap = current.conversationMemberProfileCache.get(cid)
    if (!memberMap?.size) return
    current.setMessages((prev) => patchChatWalletTransferReceiverNamesFromMemberMap(prev, memberMap))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [conversationMemberProfileCacheTick, conversationMemberProfileCache, setMessages])

  const {
    handleMessageInputSubmit,
    handleMessageInputToolbarAction: handleMessageInputToolbarActionBase,
    onComposerToolbarFilesPicked,
    handleStickerPick,
  } = options.useChatViewMessageComposerSubmit({
    getActiveId: () => optionsRef.current.getActiveId(),
    setMessages: (updater) => optionsRef.current.setMessages(updater),
    scheduleScrollMessagesToBottom: (force) =>
      optionsRef.current.scheduleScrollMessagesToBottom(force),
    pinChatMessagesToBottom: () => optionsRef.current.pinChatMessagesToBottom?.(),
    patchActiveConversationMessageByClientId: (...args) =>
      optionsRef.current.patchActiveConversationMessageByClientId(...args),
    refreshConversationsFromDexie: async () => {
      await optionsRef.current.refreshConversationsFromDexie?.()
    },
    imRowsToChatMessagesWithProfiles: (...args) =>
      optionsRef.current.imRowsToChatMessagesWithProfiles(...args),
    enqueueOrDispatchOutbound: (item) => optionsRef.current.enqueueOrDispatchOutbound(item),
    getOutboundExtraData: buildReplyExtraData,
    onTextOutboundQueued: () => {
      clearReply()
      const cid = optionsRef.current.getActiveId()?.trim()
      if (cid) void clearComposerDraft(cid)
    },
    onOpenConversationHistory: openActiveConversationHistory,
    sendToolbarPickedAsStandaloneMedia: (toolKey, files) =>
      optionsRef.current.sendToolbarPickedAsStandaloneMedia(toolKey, files),
  })

  const handleMessageInputToolbarAction = useCallback(
    (payload: CwChatToolbarActionPayload) => {
      if (handleWalletToolbarAction(payload)) return
      handleMessageInputToolbarActionBase(payload)
    },
    [handleWalletToolbarAction, handleMessageInputToolbarActionBase],
  )

  const handleSendVoiceMessage = useCallback(
    async (payload: { file: File; durationMs: number; previewUrl: string }) => {
      await optionsRef.current.sendVoiceMessage(payload)
      optionsRef.current.scheduleScrollMessagesToBottom(true)
      optionsRef.current.pinChatMessagesToBottom?.()
      const cid = optionsRef.current.getActiveId()?.trim()
      if (cid) void clearComposerDraft(cid)
      clearReply()
    },
    [clearComposerDraft, clearReply],
  )

  const onChatMessageClick = useCallback(
    (m: ChatMessage) => {
      if (m.type === 'transfer' || m.type === 'red_envelope') {
        void handleWalletMessageClick(m)
      }
    },
    [handleWalletMessageClick],
  )

  return {
    activeConversationHistoryContext,
    openActiveConversationHistory,
    replyingPreview,
    clearReply,
    loadComposerDraftsFromDexie,
    stickerPacks: options.stickerPacks,
    ensureStickerPacksLoaded: options.ensureStickerPacksLoaded,
    onChatAttachmentPreviewOpen,
    onMarkdownCodeBlockCopy,
    onMarkdownImageContextMenu,
    openMessageInlineAttachmentsDialog,
    openForwardBundleDetailDialog,
    closeMessageContextMenu,
    onChatMessageListContextMenu,
    onChatMessageListLongPress,
    onMultiSelectBatchAction,
    handleMessageInputSubmit,
    handleMessageInputToolbarAction,
    handleSendVoiceMessage,
    onChatMessageClick,
    onComposerToolbarFilesPicked,
    handleStickerPick,
  }
}