import { useRef } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import type { RouteQueryRecord } from '@zengchaowu/shared/functions/router/readRouteQuery'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { useImApi } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { useMobileStackRouter } from '../useMobileStackRouter'
import type { MobileStackRouterDeps } from '../useMobileStackRouter'
import type { ChatConversationHistoryContext } from '../../../components/PageChatConversationHistoryView'
import type { ConversationListSetter } from '../../lib/refreshConversationOnlinePresence'
import type { SelectConversationAfterImCreateDeps } from '../../lib/selectConversationAfterImCreate'
import { useChatViewMobileRouteSync } from './useChatViewMobileRouteSync'
import type { ChatMobileMessagePane } from './useChatViewMobileShell'
import type {
  ChatViewNewConversationFlowConversationListPanelLike,
  createUseChatViewNewConversationFlow,
} from './createUseChatViewNewConversationFlow'
import { useChatViewConversationSidebar } from './useChatViewConversationSidebar'
import { useChatViewPageLifecycle } from './useChatViewPageLifecycle'
import type {
  UseChatViewConversationManageOptions,
  createUseChatViewConversationManage,
} from './createUseChatViewConversationManage'

/** 会话切换流程需要的 IM API 子集 */
export type ChatViewPageConversationSwitchImApi = Pick<
  ReturnType<typeof useImApi>,
  'createConversation' | 'getContacts' | 'deleteConversation' | 'getOrCreateConversationWithPeer'
>

/**
 * 聊天页「会话切换与生命周期」子 composable：窄屏路由同步、会话设置、新建会话、
 * 会话列表交互（选择/删除/置顶），以及页面生命周期。
 * React 侧路由对象拆成 `routeQuery` / `routePath` / `replace`，Ref 改为 getter / setter。
 */
export interface UseChatViewPageConversationSwitchOptions {
  routeQuery: Record<string, unknown>
  routePath: string
  replace: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  push: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  back: () => void | Promise<void>
  imApi: ChatViewPageConversationSwitchImApi
  isBelowMd: boolean
  getMobileChatStack: () => 'list' | 'detail'
  setMobileChatStack: (stack: 'list' | 'detail') => void
  setMobileMessagePane: (pane: ChatMobileMessagePane) => void
  getActiveId: () => string | null
  setActiveId: (conversationId: string | null) => void
  getMessages: () => ChatMessage[]
  setMessages: Dispatch<SetStateAction<ChatMessage[]>>
  getConversations: () => ChatConversation[]
  setConversations: ConversationListSetter
  getFilteredConversations: () => ChatConversation[]
  getCurrentConversation: () => ChatConversation | null
  /** 会话列表面板（对应 Vue `conversationListPanelRef`） */
  getConversationListPanel?: () => ChatViewNewConversationFlowConversationListPanelLike | null
  stripConversationIdQuery: () => void
  loadMessages: (conversationId: string) => Promise<void>
  refreshConversationsFromDexie: () => Promise<void>
  syncConversationsFromServer: () => Promise<void>
  loadConversationLocalPrefs: () => Promise<void> | void
  persistConversationPref: (
    conversationId: string,
    patch: { pinned?: boolean; muted?: boolean; chatBackground?: string | null },
  ) => Promise<void>
  applyConversationMessagesCleared: (conversationId: string) => Promise<void> | void
  applyConversationGone: (conversationId: string) => Promise<void> | void
  getActiveConversationHistoryContext: () => ChatConversationHistoryContext | undefined
  requestComposerFocus?: () => void
  // —— 生命周期所需 ——
  pinChatMessagesToBottom: () => void
  scheduleScrollMessagesToBottom: (force?: boolean) => void
  updateChatMediaBubbleMaxFromEl: (el: HTMLElement | null) => void
  getMessagesViewport: () => HTMLElement | null
  setupImSocket: () => void
  loadComposerDraftsFromDexie?: () => Promise<void>
  abandonPendingOutboundOnAppExit: () => Promise<void>
  syncChatShellMobileTabbarVisibility: () => void
  teardownMessagesAreaResizeObserver: () => void
  localMediaPreviewUrls: Map<string, string>
}

export interface ChatViewConversationManageHookResult {
  onConversationManageUpdated: () => Promise<void>
  onConversationManagePrefsChanged: () => void
  onConversationMessagesCleared: (conversationId: string) => void
  onConversationGone: (conversationId: string) => void
  handleOpenConversationManage: () => void
}

export interface CreateUseChatViewPageConversationSwitchDeps {
  useChatViewNewConversationFlow: ReturnType<typeof createUseChatViewNewConversationFlow>
  useChatViewConversationManage: (
    opts: UseChatViewConversationManageOptions<ChatConversationHistoryContext | undefined>,
  ) => ChatViewConversationManageHookResult
}

export function createUseChatViewPageConversationSwitch(
  deps: CreateUseChatViewPageConversationSwitchDeps,
) {
  return function useChatViewPageConversationSwitch(
    options: UseChatViewPageConversationSwitchOptions,
  ) {
    const optionsRef = useRef(options)
    optionsRef.current = options

    const routerDeps: MobileStackRouterDeps = {
      getQuery: () => optionsRef.current.routeQuery,
      getPath: () => optionsRef.current.routePath,
      push: (location) =>
        optionsRef.current.push({ path: location.path ?? '', query: location.query }),
      replace: (location) =>
        optionsRef.current.replace({ path: location.path ?? '', query: location.query }),
      back: () => optionsRef.current.back(),
    }

    const mobileDetailRouter = useMobileStackRouter(options.isBelowMd, routerDeps)
    const mobileManageRouter = useMobileStackRouter(options.isBelowMd, routerDeps)

    // 窄屏路由同步（query.c / conv_manage）
    const { syncMobileConversationInRoute, mobileBackFromManage, mobileBackToList } =
      useChatViewMobileRouteSync({
        routeQuery: options.routeQuery,
        routePath: options.routePath,
        replace: options.replace,
        isBelowMd: options.isBelowMd,
        setMobileChatStack: options.setMobileChatStack,
        setMobileMessagePane: options.setMobileMessagePane,
        mobileDetailRouter,
        mobileManageRouter,
        stripConversationIdQuery: options.stripConversationIdQuery,
      })

    const {
      onConversationManageUpdated,
      onConversationManagePrefsChanged,
      onConversationMessagesCleared,
      onConversationGone,
      handleOpenConversationManage,
    } = deps.useChatViewConversationManage({
      currentConversation: options.getCurrentConversation(),
      isBelowMd: options.isBelowMd,
      getRouteQuery: () => optionsRef.current.routeQuery,
      mobileManageRouter,
      setMobileMessagePane: (pane) => optionsRef.current.setMobileMessagePane(pane),
      historyContext: () => optionsRef.current.getActiveConversationHistoryContext(),
      syncConversationsFromServer: () => optionsRef.current.syncConversationsFromServer(),
      loadConversationLocalPrefs: () => optionsRef.current.loadConversationLocalPrefs(),
      applyConversationMessagesCleared: (conversationId) =>
        optionsRef.current.applyConversationMessagesCleared(conversationId),
      applyConversationGone: (conversationId) =>
        optionsRef.current.applyConversationGone(conversationId),
    })

    const {
      newConvInlinePanel,
      setNewConvInlinePanel,
      newPeerUserIdInput,
      setNewPeerUserIdInput,
      memberPickerIdsRaw,
      setMemberPickerIdsRaw,
      newConvSubmitting,
      aiChatAgentOptions,
      newConvPopupPlugins,
      resetNewConversationPopupState,
      loadAiChatAgentOptions,
      onNewConvPopupVisibleChange,
      openAgentSelectDialog,
      openNewConversationByPeerInputDialog,
      createAndOpenMemberPickerConversation,
      closeInlineNewConversationPanel,
      createAndOpenConversationByPeerInput,
      createAndOpenAiConversation,
      hideNewConvPopup,
    } = deps.useChatViewNewConversationFlow({
      imApi: options.imApi,
      getConversationListPanel: () => optionsRef.current.getConversationListPanel?.() ?? null,
      getConversations: () => optionsRef.current.getConversations(),
      getActiveId: () => optionsRef.current.getActiveId(),
      getMessages: () => optionsRef.current.getMessages(),
      setActiveId: (conversationId) => optionsRef.current.setActiveId(conversationId),
      setMessages: (messages) => optionsRef.current.setMessages(messages),
      isBelowMd: options.isBelowMd,
      getMobileChatStack: () => optionsRef.current.getMobileChatStack(),
      setMobileChatStack: (stack) => optionsRef.current.setMobileChatStack(stack),
      refreshConversationsFromDexie: () => optionsRef.current.refreshConversationsFromDexie(),
      loadMessages: (conversationId) => optionsRef.current.loadMessages(conversationId),
      syncMobileConversationInRoute,
      requestComposerFocus: () => optionsRef.current.requestComposerFocus?.(),
    })

    const {
      closeConversationContextMenu,
      onConversationListContextMenu,
      onConversationSwipeRowAction,
      onSelectConversation,
    } = useChatViewConversationSidebar({
      getFilteredConversations: () => optionsRef.current.getFilteredConversations(),
      getConversations: () => optionsRef.current.getConversations(),
      setConversations: (updater) => optionsRef.current.setConversations(updater),
      getActiveId: () => optionsRef.current.getActiveId(),
      setActiveId: (conversationId) => optionsRef.current.setActiveId(conversationId),
      getMessages: () => optionsRef.current.getMessages(),
      setMessages: (updater) => optionsRef.current.setMessages(updater),
      isBelowMd: options.isBelowMd,
      getMobileChatStack: () => optionsRef.current.getMobileChatStack(),
      setMobileChatStack: (stack) => optionsRef.current.setMobileChatStack(stack),
      loadMessages: (conversationId) => optionsRef.current.loadMessages(conversationId),
      refreshConversationsFromDexie: () => optionsRef.current.refreshConversationsFromDexie(),
      persistConversationPref: (conversationId, patch) =>
        optionsRef.current.persistConversationPref(conversationId, patch),
      deleteConversation: (conversationId) =>
        optionsRef.current.imApi.deleteConversation(conversationId),
      syncMobileConversationInRoute,
      stripConversationIdQuery: () => optionsRef.current.stripConversationIdQuery(),
    })

    const imConversationSelectDeps: SelectConversationAfterImCreateDeps = {
      setActiveId: (conversationId) => optionsRef.current.setActiveId(conversationId),
      setMessages: (messages) => optionsRef.current.setMessages(messages),
      isBelowMd: options.isBelowMd,
      setMobileChatStack: (stack) => optionsRef.current.setMobileChatStack(stack),
      refreshConversationsFromDexie: () => optionsRef.current.refreshConversationsFromDexie(),
      loadMessages: (conversationId) => optionsRef.current.loadMessages(conversationId),
      syncMobileConversationInRoute,
      requestComposerFocus: () => optionsRef.current.requestComposerFocus?.(),
    }

    const { resyncOnActivate } = useChatViewPageLifecycle({
      getActiveId: () => optionsRef.current.getActiveId(),
      isBelowMd: options.isBelowMd,
      setMobileChatStack: (stack) => optionsRef.current.setMobileChatStack(stack),
      pinChatMessagesToBottom: () => optionsRef.current.pinChatMessagesToBottom(),
      scheduleScrollMessagesToBottom: (force) =>
        optionsRef.current.scheduleScrollMessagesToBottom(force),
      updateChatMediaBubbleMaxFromEl: (el) =>
        optionsRef.current.updateChatMediaBubbleMaxFromEl(el),
      getMessagesViewport: () => optionsRef.current.getMessagesViewport(),
      setupImSocket: () => optionsRef.current.setupImSocket(),
      syncConversationsFromServer: () => optionsRef.current.syncConversationsFromServer(),
      loadComposerDraftsFromDexie: async () => {
        await optionsRef.current.loadComposerDraftsFromDexie?.()
      },
      abandonPendingOutboundOnAppExit: () =>
        optionsRef.current.abandonPendingOutboundOnAppExit(),
      syncChatShellMobileTabbarVisibility: () =>
        optionsRef.current.syncChatShellMobileTabbarVisibility(),
      teardownMessagesAreaResizeObserver: () =>
        optionsRef.current.teardownMessagesAreaResizeObserver(),
      localMediaPreviewUrls: options.localMediaPreviewUrls,
      imConversationSelectDeps,
      getOrCreateConversationWithPeer: (peer) => {
        const uid = getAuthSub()
        if (!uid) return Promise.reject(new Error('未登录'))
        return optionsRef.current.imApi.getOrCreateConversationWithPeer(peer, uid)
      },
    })

    return {
      syncMobileConversationInRoute,
      mobileBackFromManage,
      mobileBackToList,
      resyncOnActivate,
      onConversationManageUpdated,
      onConversationManagePrefsChanged,
      onConversationMessagesCleared,
      onConversationGone,
      handleOpenConversationManage,
      newConvInlinePanel,
      setNewConvInlinePanel,
      newPeerUserIdInput,
      setNewPeerUserIdInput,
      memberPickerIdsRaw,
      setMemberPickerIdsRaw,
      newConvSubmitting,
      aiChatAgentOptions,
      newConvPopupPlugins,
      resetNewConversationPopupState,
      loadAiChatAgentOptions,
      onNewConvPopupVisibleChange,
      openAgentSelectDialog,
      openNewConversationByPeerInputDialog,
      createAndOpenMemberPickerConversation,
      closeInlineNewConversationPanel,
      createAndOpenConversationByPeerInput,
      createAndOpenAiConversation,
      hideNewConvPopup,
      closeConversationContextMenu,
      onConversationListContextMenu,
      onConversationSwipeRowAction,
      onSelectConversation,
    }
  }
}