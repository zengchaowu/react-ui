import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { RouteQueryRecord } from '@zengchaowu/shared/functions/router/readRouteQuery'
import type { getAdminImDb } from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import {
  useChatViewConversationListSync,
  type ChatViewConversationListSyncImApi,
} from './useChatViewConversationListSync'
import {
  useChatViewMessageHistoryLoad,
  type ChatViewMessageHistoryImApi,
} from './useChatViewMessageHistoryLoad'
import type { ConversationListSetter } from '../../lib/refreshConversationOnlinePresence'

export type ChatViewConversationSyncImApi = ChatViewConversationListSyncImApi &
  ChatViewMessageHistoryImApi

export interface UseChatViewConversationSyncOptions {
  imApi: ChatViewConversationSyncImApi
  getRouteQuery: () => RouteQueryRecord
  getRoutePath: () => string
  replaceRoute: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  getConversations: () => ChatConversation[]
  setConversations: ConversationListSetter
  getActiveId: () => string | null
  setActiveId: (conversationId: string | null) => void
  clearMessages: () => void
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  isBelowMd: boolean
  getMobileChatStack: () => 'list' | 'detail'
  setMobileChatStack: (stack: 'list' | 'detail') => void
  loadConversationLocalPrefs: () => Promise<void>
  hydrateAndMapMessages: (
    db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  isMultiPartyConversationId: (conversationId: string) => boolean
  ensureConversationMemberProfiles: (conversationId: string, force?: boolean) => Promise<void>
  /** 与 AI 流式侧缓冲衔接，通常为 appendFromSideBufferRef.fn */
  appendFromSideBuffer: (conversationId: string) => void
  getMessagesViewport?: () => HTMLElement | null
  getComposerDraftByConversation?: () => ReadonlyMap<string, string> | undefined
}

/**
 * 会话列表 + 消息历史的聚合入口（对应 Vue `useChatViewConversationSync`）。
 * `messagesHasOlder` 由消息历史 hook 持有并一并返回，Vue 侧等价于页面传入的 Ref。
 */
export function useChatViewConversationSync(options: UseChatViewConversationSyncOptions) {
  const listSync = useChatViewConversationListSync({
    imApi: options.imApi,
    getRouteQuery: options.getRouteQuery,
    getRoutePath: options.getRoutePath,
    replaceRoute: options.replaceRoute,
    getConversations: options.getConversations,
    setConversations: options.setConversations,
    getActiveId: options.getActiveId,
    setActiveId: options.setActiveId,
    clearMessages: options.clearMessages,
    isBelowMd: options.isBelowMd,
    getMobileChatStack: options.getMobileChatStack,
    setMobileChatStack: options.setMobileChatStack,
    loadConversationLocalPrefs: options.loadConversationLocalPrefs,
    getComposerDraftByConversation: options.getComposerDraftByConversation,
  })

  const messageHistory = useChatViewMessageHistoryLoad({
    imApi: options.imApi,
    getConversations: options.getConversations,
    setConversations: options.setConversations,
    getActiveId: options.getActiveId,
    getMessages: options.getMessages,
    setMessages: options.setMessages,
    hydrateAndMapMessages: options.hydrateAndMapMessages,
    imRowsToChatMessagesWithProfiles: options.imRowsToChatMessagesWithProfiles,
    isMultiPartyConversationId: options.isMultiPartyConversationId,
    ensureConversationMemberProfiles: options.ensureConversationMemberProfiles,
    appendFromSideBuffer: options.appendFromSideBuffer,
    getMessagesViewport: options.getMessagesViewport,
  })

  return {
    listLoading: listSync.listLoading,
    msgLoading: messageHistory.msgLoading,
    messagesLoadingOlder: messageHistory.messagesLoadingOlder,
    messagesHasOlder: messageHistory.messagesHasOlder,
    setMessagesHasOlder: messageHistory.setMessagesHasOlder,
    loadOlderMessages: messageHistory.loadOlderMessages,
    alignActiveConversationFromRaw: listSync.alignActiveConversationFromRaw,
    refreshConversationsFromDexie: listSync.refreshConversationsFromDexie,
    syncConversationsFromServer: listSync.syncConversationsFromServer,
    loadMessages: messageHistory.loadMessages,
    stripConversationIdQuery: listSync.stripConversationIdQuery,
    applyConversationReadAfterServerAck: messageHistory.applyConversationReadAfterServerAck,
    buildConversationListAssemblyOpts: listSync.buildConversationListAssemblyOpts,
  }
}