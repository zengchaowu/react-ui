import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { RouteQueryRecord } from '@zengchaowu/shared/functions/router/readRouteQuery'
import { isElectron } from '@zengchaowu/shared/functions/browser/isElectron'
import { sumImTrayUnreadUiTotal } from '@zengchaowu/shared/functions/im/imTrayUnreadTotal'
import { loadCustomChatBackgroundObjectUrl } from '@zengchaowu/shared/functions/chat/lib/chatConversationBackgroundStorage'
import {
  useChatViewOutboundDispatch,
  type ChatViewOutboundDeps,
  type ChatViewOutboundImApi,
} from './useChatViewOutboundDispatch'
import type { ConversationListSetter } from '../../lib/refreshConversationOnlinePresence'
import { useChatViewMobileShell } from './useChatViewMobileShell'
import { useChatViewConversationListModel } from './useChatViewConversationListModel'
import { useChatViewportShell } from './useChatViewportShell'
import { useChatViewPageMessageList } from './useChatViewPageMessageList'
import { useChatConversationBackgroundDisplay } from './useChatConversationBackgroundDisplay'

/** 站点注入的窄视口壳（React 侧为值 + setter，不含 Ref） */
export type ChatViewMobileShellLike = ReturnType<typeof useChatViewMobileShell>

/** 站点注入的会话列表模型（本地偏好 + 过滤排序） */
export type ChatViewConversationListModelLike = ReturnType<
  typeof useChatViewConversationListModel
>

/** 站点注入的消息视口壳（列 ref、贴底滚动、媒体气泡尺寸） */
export type ChatViewportShellLike = ReturnType<typeof useChatViewportShell>

/** 站点注入的消息列表与本地缓存 */
export type ChatViewPageMessageListLike = ReturnType<typeof useChatViewPageMessageList>

/** 站点注入的出站发送（乐观更新 / ACK 合并 / 重试） */
export type ChatViewOutboundDispatchLike = ReturnType<typeof useChatViewOutboundDispatch>

/** 站点注入的路由访问（React 侧无 vue-router，由宿主提供 query / path / 导航） */
export interface ChatViewPageCoreRouteLike {
  getQuery: () => RouteQueryRecord
  getPath: () => string
  push: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  replace: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  back: () => void | Promise<void>
}

export interface ChatViewPageCoreAppDeps<
  TImApi,
  TMobileShell extends ChatViewMobileShellLike,
  TConversationModel extends ChatViewConversationListModelLike,
  TViewport extends ChatViewportShellLike,
  TMessageList extends ChatViewPageMessageListLike,
> {
  useImApi: () => TImApi
  useChatViewMobileShell: () => TMobileShell
  useChatViewConversationListModel: (ctx: {
    conversations: ChatConversation[]
    activeId: string | null
    setActiveId: (conversationId: string | null) => void
    clearMessages: () => void
    /** 当前消息条数（对应 Vue `messages.value.length`） */
    getMessageCount: () => number
  }) => TConversationModel
  useChatRoute: () => ChatViewPageCoreRouteLike
  pushElectronTrayUnreadCount: (count: number) => void
  useChatViewportShell: (ctx: { isBelowMd: boolean }) => TViewport
  useChatViewPageMessageList: (ctx: {
    getMessages: () => ChatMessage[]
    setMessages: Dispatch<SetStateAction<ChatMessage[]>>
    getConversations: () => ChatConversation[]
    setConversations: ConversationListSetter
    getActiveId: () => string | null
    setActiveId: (conversationId: string | null) => void
    clearMessages: () => void
    imApi: TImApi
    getRouteQuery: () => RouteQueryRecord
    getRoutePath: () => string
    replaceRoute: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
    isBelowMd: boolean
    getMobileChatStack: () => 'list' | 'detail'
    setMobileChatStack: (stack: 'list' | 'detail') => void
    getComposerDraftByConversation: () => ReadonlyMap<string, string> | undefined
    loadConversationLocalPrefs: () => Promise<void>
    getMessagesViewport: () => HTMLElement | null
  }) => TMessageList
  createChatViewOutboundImApi: () => ChatViewOutboundImApi
  chatViewOutboundDeps: ChatViewOutboundDeps
  getAuthSub: () => string | null
  getAdminImDb: (sub: string | null) => Promise<unknown>
}

/**
 * 聊天页基础骨架：会话/消息基础 state、视口、消息列表与本地缓存、出站发送与背景层。
 * 对应 Vue `createUseChatViewPageCore`；站点实现（IM API、壳层、消息列表、Dexie）
 * 由 `deps` 注入，chat-kit 只保留编排。Vue 的 `route` / `router` 改为 `useChatRoute()`
 * 注入的三个 getter，Ref 入参统一改为 getter / setter。
 */
export function createUseChatViewPageCore<
  TImApi,
  TMobileShell extends ChatViewMobileShellLike,
  TConversationModel extends ChatViewConversationListModelLike,
  TViewport extends ChatViewportShellLike,
  TMessageList extends ChatViewPageMessageListLike,
>(
  deps: ChatViewPageCoreAppDeps<
    TImApi,
    TMobileShell,
    TConversationModel,
    TViewport,
    TMessageList
  >,
) {
  return function useChatViewPageCore() {
    const depsRef = useRef(deps)
    depsRef.current = deps

    const imApi = deps.useImApi()
    const route = deps.useChatRoute()
    const routeRef = useRef(route)
    routeRef.current = route

    const mobile = deps.useChatViewMobileShell()
    const {
      isBelowMd,
      mobileChatStack,
      setMobileChatStack,
      mobileMessagePane,
      setMobileMessagePane,
      mobileMessageStackLayer,
      iconChevronLeft,
      syncChatShellMobileTabbarVisibility,
    } = mobile

    const [conversations, setConversations] = useState<ChatConversation[]>([])
    const [messages, setMessages] = useState<ChatMessage[]>([])
    const [activeId, setActiveId] = useState<string | null>(null)
    /** 各会话输入框草稿（内存；与 Dexie conversation_prefs 同步） */
    const [composerDraftByConversationState, setComposerDraftByConversationState] = useState<
      Map<string, string>
    >(new Map())
    /** 递增以聚焦消息输入框（新建会话） */
    const [composerFocusNonce, setComposerFocusNonce] = useState(0)

    const conversationsRef = useRef(conversations)
    conversationsRef.current = conversations
    const messagesRef = useRef(messages)
    messagesRef.current = messages
    const activeIdRef = useRef(activeId)
    activeIdRef.current = activeId
    const composerDraftRef = useRef(composerDraftByConversationState)
    composerDraftRef.current = composerDraftByConversationState

    const getMessages = useCallback(() => messagesRef.current, [])
    const getConversations = useCallback(() => conversationsRef.current, [])
    const getActiveId = useCallback(() => activeIdRef.current, [])
    const clearMessages = useCallback(() => setMessages([]), [])
    const getMessageCount = useCallback(() => messagesRef.current.length, [])
    const requestComposerFocus = useCallback(() => {
      setComposerFocusNonce((n) => n + 1)
    }, [])
    const setComposerDraftByConversation = useCallback((next: Map<string, string>) => {
      setComposerDraftByConversationState(next)
    }, [])

    const conversationModel = deps.useChatViewConversationListModel({
      conversations,
      activeId,
      setActiveId,
      clearMessages,
      getMessageCount,
    })
    const {
      conversationLocalPrefs,
      loadConversationLocalPrefs,
      persistConversationPref,
      filteredConversations,
      setupConversationListFilterWatch,
    } = conversationModel

    const isElectronChat =
      typeof navigator !== 'undefined' && isElectron({ userAgent: navigator.userAgent })

    useEffect(() => {
      if (!isElectronChat) return
      depsRef.current.pushElectronTrayUnreadCount(sumImTrayUnreadUiTotal(filteredConversations))
    }, [isElectronChat, filteredConversations])

    const viewport = deps.useChatViewportShell({ isBelowMd })
    const {
      conversationPanelSize,
      setConversationPanelSize,
      getMessagesViewport,
      scheduleScrollMessagesToBottom,
      pinChatMessagesToBottom,
      onMessagesViewportScroll,
      chatMediaBubbleMaxSide,
      updateChatMediaBubbleMaxFromEl,
      teardownMessagesAreaResizeObserver,
      conversationListPanelRef,
      desktopMessageColumnRef,
      mobileMessageColumnRef,
      openPeerProfileDialog,
      openMentionProfileDialog,
      setupMessageColumnRefsSync,
      mobileMessageInputRef,
      desktopMessageInputRef,
    } = viewport

    // —— 消息列表与本地缓存 ——
    const messageList = deps.useChatViewPageMessageList({
      getMessages,
      setMessages,
      getConversations,
      setConversations,
      getActiveId,
      setActiveId,
      clearMessages,
      imApi,
      getRouteQuery: () => routeRef.current.getQuery(),
      getRoutePath: () => routeRef.current.getPath(),
      replaceRoute: (location) => routeRef.current.replace(location),
      isBelowMd,
      getMobileChatStack: () => mobileChatStack,
      setMobileChatStack,
      getComposerDraftByConversation: () => composerDraftRef.current,
      loadConversationLocalPrefs,
      getMessagesViewport,
    })
    const {
      displayMessages,
      setMediaUploadProgress,
      setMediaAwaitingServerOss,
      setActiveStandaloneMediaClientMessageId,
      appendFromSideBufferRef,
      localMediaPreviewUrls,
      revokeLocalMediaPreview,
      messagesHasOlder,
      conversationMemberProfileCache,
      conversationMemberProfileCacheTick,
      knownUserProfileCache,
      knownUserProfileCacheTick,
      ensureConversationMemberProfiles,
      imRowsToChatMessagesWithProfiles,
      hydrateAndMapMessages,
      refreshConversationMessages,
      patchActiveConversationMessageFromImRow,
      patchActiveConversationMessageByClientId,
      listLoading,
      msgLoading,
      messagesLoadingOlder,
      loadMessages,
      stripConversationIdQuery,
      refreshConversationsFromDexie,
      syncConversationsFromServer,
      alignActiveConversationFromRaw,
      applyConversationReadAfterServerAck,
      buildConversationListAssemblyOpts,
      onLoadOlderImMessages,
    } = messageList

    useEffect(() => {
      setupConversationListFilterWatch(loadMessages)
    }, [setupConversationListFilterWatch, loadMessages])

    const outbound = useChatViewOutboundDispatch({
      imApi: deps.createChatViewOutboundImApi(),
      getActiveId,
      conversations,
      refreshConversationMessages,
      patchActiveConversationMessageFromImRow,
      patchActiveConversationMessageByClientId,
      refreshConversationsFromDexie,
      deps: deps.chatViewOutboundDeps,
    })
    const {
      outboundInflight,
      dispatchOutboundSend,
      markOutboundFailed,
      retryOutboundSend,
      abandonPendingOutboundOnAppExit,
    } = outbound

    const currentConversation = useMemo(
      () => conversations.find((c) => c.id === activeId) ?? null,
      [conversations, activeId],
    )

    const { messagesBackgroundLayerStyle } = useChatConversationBackgroundDisplay({
      activeConversationId: activeId,
      conversationLocalPrefs,
      loadCustomBackgroundObjectUrl: async (backgroundValue) => {
        const current = depsRef.current
        const db = await current.getAdminImDb(current.getAuthSub())
        if (!db) return null
        return loadCustomChatBackgroundObjectUrl(
          db as Parameters<typeof loadCustomChatBackgroundObjectUrl>[0],
          backgroundValue,
        )
      },
    })

    return {
      imApi,
      getRouteQuery: () => routeRef.current.getQuery(),
      getRoutePath: () => routeRef.current.getPath(),
      pushRoute: (location: { path: string; query: RouteQueryRecord }) =>
        routeRef.current.push(location),
      replaceRoute: (location: { path: string; query: RouteQueryRecord }) =>
        routeRef.current.replace(location),
      back: () => routeRef.current.back(),
      isBelowMd,
      mobileChatStack,
      setMobileChatStack,
      mobileMessagePane,
      setMobileMessagePane,
      mobileMessageStackLayer,
      iconChevronLeft,
      syncChatShellMobileTabbarVisibility,
      conversations,
      setConversations,
      messages,
      setMessages,
      activeId,
      setActiveId,
      clearMessages,
      composerDraftByConversation: composerDraftByConversationState,
      setComposerDraftByConversation,
      composerFocusNonce,
      requestComposerFocus,
      conversationLocalPrefs,
      loadConversationLocalPrefs,
      persistConversationPref,
      filteredConversations,
      conversationPanelSize,
      setConversationPanelSize,
      getMessagesViewport,
      scheduleScrollMessagesToBottom,
      pinChatMessagesToBottom,
      onMessagesViewportScroll,
      chatMediaBubbleMaxSide,
      updateChatMediaBubbleMaxFromEl,
      teardownMessagesAreaResizeObserver,
      conversationListPanelRef,
      desktopMessageColumnRef,
      mobileMessageColumnRef,
      openPeerProfileDialog,
      openMentionProfileDialog,
      setupMessageColumnRefsSync,
      mobileMessageInputRef,
      desktopMessageInputRef,
      displayMessages,
      setMediaUploadProgress,
      setMediaAwaitingServerOss,
      setActiveStandaloneMediaClientMessageId,
      appendFromSideBufferRef,
      localMediaPreviewUrls,
      revokeLocalMediaPreview,
      messagesHasOlder,
      conversationMemberProfileCache,
      conversationMemberProfileCacheTick,
      knownUserProfileCache,
      knownUserProfileCacheTick,
      ensureConversationMemberProfiles,
      imRowsToChatMessagesWithProfiles,
      hydrateAndMapMessages,
      refreshConversationMessages,
      patchActiveConversationMessageFromImRow,
      patchActiveConversationMessageByClientId,
      listLoading,
      msgLoading,
      messagesLoadingOlder,
      loadMessages,
      stripConversationIdQuery,
      refreshConversationsFromDexie,
      syncConversationsFromServer,
      alignActiveConversationFromRaw,
      applyConversationReadAfterServerAck,
      buildConversationListAssemblyOpts,
      onLoadOlderImMessages,
      outboundInflight,
      dispatchOutboundSend,
      markOutboundFailed,
      retryOutboundSend,
      abandonPendingOutboundOnAppExit,
      currentConversation,
      messagesBackgroundLayerStyle,
    }
  }
}