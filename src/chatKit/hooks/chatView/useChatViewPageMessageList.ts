import { useCallback, useRef, useState } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { RouteQueryRecord } from '@zengchaowu/shared/functions/router/readRouteQuery'
import { useChatViewMediaUploadDisplay } from './useChatViewMediaUploadDisplay'
import {
  useChatViewMessageHydration,
  type AppendFromSideBufferRef,
  type ChatViewMessageHydrationImApi,
} from './useChatViewMessageHydration'
import {
  useChatViewConversationSync,
  type ChatViewConversationSyncImApi,
} from './useChatViewConversationSync'
import type { ConversationListSetter } from '../../lib/refreshConversationOnlinePresence'

/**
 * 聊天页「消息列表与本地缓存」子 hook：本地预览 URL、media 上传展示态、
 * 消息 hydrate、会话/消息同步与加载更多。
 * 对应 Vue `useChatViewPageMessageList`；Vue 的 Ref 改为 getter / setter，
 * `route` / `router` 改为注入 `getRouteQuery` / `getRoutePath` / `replaceRoute`。
 */
export interface UseChatViewPageMessageListOptions {
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  getConversations: () => ChatConversation[]
  setConversations: ConversationListSetter
  getActiveId: () => string | null
  setActiveId: (conversationId: string | null) => void
  clearMessages: () => void
  imApi: ChatViewConversationSyncImApi & ChatViewMessageHydrationImApi
  getRouteQuery: () => RouteQueryRecord
  getRoutePath: () => string
  replaceRoute: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  isBelowMd: boolean
  getMobileChatStack: () => 'list' | 'detail'
  setMobileChatStack: (stack: 'list' | 'detail') => void
  getComposerDraftByConversation: () => ReadonlyMap<string, string> | undefined
  loadConversationLocalPrefs: () => Promise<void>
  getMessagesViewport: () => HTMLElement | null
}

export function useChatViewPageMessageList(
  options: UseChatViewPageMessageListOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const {
    displayMessages,
    setMediaUploadProgress,
    setMediaAwaitingServerOss,
    setActiveStandaloneMediaClientMessageId,
  } = useChatViewMediaUploadDisplay(options.getMessages())

  /** 与 AI 流式侧缓冲衔接：页面把该 ref 交给流式模块，由流式模块回填 fn */
  const appendFromSideBufferRef = useRef<AppendFromSideBufferRef>({ fn: null })

  const localMediaPreviewUrls = useRef(new Map<string, string>()).current

  const revokeLocalMediaPreview = useCallback(
    (clientMessageId: string) => {
      const k = clientMessageId.trim()
      if (!k) return
      const u = localMediaPreviewUrls.get(k)
      if (u) URL.revokeObjectURL(u)
      localMediaPreviewUrls.delete(k)
    },
    [localMediaPreviewUrls],
  )

  const [messagesHasOlder, setMessagesHasOlder] = useState(false)

  const {
    conversationMemberProfileCache,
    conversationMemberProfileCacheTick,
    knownUserProfileCache,
    knownUserProfileCacheTick,
    isMultiPartyConversationId,
    ensureConversationMemberProfiles,
    imRowsToChatMessagesWithProfiles,
    hydrateAndMapMessages,
    refreshConversationMessages,
    patchActiveConversationMessageFromImRow,
    patchActiveConversationMessageByClientId,
  } = useChatViewMessageHydration({
    getConversations: () => optionsRef.current.getConversations(),
    getMessages: () => optionsRef.current.getMessages(),
    setMessages: (updater) => optionsRef.current.setMessages(updater),
    getActiveId: () => optionsRef.current.getActiveId(),
    imApi: options.imApi,
    localMediaPreviewUrls,
    appendFromSideBuffer: appendFromSideBufferRef.current,
    getMessagesViewport: () => optionsRef.current.getMessagesViewport(),
    getMessagesHasOlder: () => messagesHasOlder,
    setMessagesHasOlder,
  })

  const {
    listLoading,
    msgLoading,
    messagesLoadingOlder,
    loadOlderMessages,
    alignActiveConversationFromRaw,
    refreshConversationsFromDexie,
    syncConversationsFromServer,
    loadMessages,
    stripConversationIdQuery,
    applyConversationReadAfterServerAck,
    buildConversationListAssemblyOpts,
  } = useChatViewConversationSync({
    imApi: options.imApi,
    getRouteQuery: () => optionsRef.current.getRouteQuery(),
    getRoutePath: () => optionsRef.current.getRoutePath(),
    replaceRoute: (location) => optionsRef.current.replaceRoute(location),
    getConversations: () => optionsRef.current.getConversations(),
    setConversations: (updater) => optionsRef.current.setConversations(updater),
    getActiveId: () => optionsRef.current.getActiveId(),
    setActiveId: (id) => optionsRef.current.setActiveId(id),
    clearMessages: () => optionsRef.current.clearMessages(),
    getMessages: () => optionsRef.current.getMessages(),
    setMessages: (updater) => optionsRef.current.setMessages(updater),
    isBelowMd: options.isBelowMd,
    getMobileChatStack: () => optionsRef.current.getMobileChatStack(),
    setMobileChatStack: (stack) => optionsRef.current.setMobileChatStack(stack),
    loadConversationLocalPrefs: () => optionsRef.current.loadConversationLocalPrefs(),
    hydrateAndMapMessages,
    imRowsToChatMessagesWithProfiles,
    isMultiPartyConversationId,
    ensureConversationMemberProfiles,
    appendFromSideBuffer: (id) => appendFromSideBufferRef.current.fn?.(id),
    getMessagesViewport: () => optionsRef.current.getMessagesViewport(),
    getComposerDraftByConversation: () => optionsRef.current.getComposerDraftByConversation(),
  })

  const onLoadOlderImMessages = useCallback(async () => {
    const cid = optionsRef.current.getActiveId()
    if (!cid) return
    await loadOlderMessages(cid)
  }, [loadOlderMessages])

  return {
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
    isMultiPartyConversationId,
    ensureConversationMemberProfiles,
    imRowsToChatMessagesWithProfiles,
    hydrateAndMapMessages,
    refreshConversationMessages,
    patchActiveConversationMessageFromImRow,
    patchActiveConversationMessageByClientId,
    listLoading,
    msgLoading,
    messagesLoadingOlder,
    loadOlderMessages,
    alignActiveConversationFromRaw,
    refreshConversationsFromDexie,
    syncConversationsFromServer,
    loadMessages,
    stripConversationIdQuery,
    applyConversationReadAfterServerAck,
    buildConversationListAssemblyOpts,
    onLoadOlderImMessages,
  }
}