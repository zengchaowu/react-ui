import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { DexieDatabase } from '@zengchaowu/shared/functions/storage/useDexieShortcuts'
import { imConversationIdsEqual } from '@zengchaowu/shared/functions/im/imConversationId'
import { applyIncomingImRowToImMessages } from '@zengchaowu/shared/functions/im/imMessageInbound'
import { asImApiMessage } from '@zengchaowu/shared/functions/im/imApiBridge'
import {
  imDbDeletePendingByClientMessageId,
  imDbGetByClientMessageId,
  imDbHydrateLocalMediaInMessages,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import type { AiStreamOutboundHoldSurface } from '@zengchaowu/shared/functions/im/imAiStreamOutboundQueue'
import type { AiReplyStreamSocket } from './chatViewAiReplyStreamTypes'
import {
  useChatViewOutboundDispatch,
  type ChatViewOutboundDeps,
  type ChatViewOutboundImApi,
} from './useChatViewOutboundDispatch'
import {
  useChatViewMessageComposerSubmit,
  type PendingOutboundQueueItem,
} from './useChatViewMessageComposerSubmit'
import { useChatViewAiReplyStream } from './aiReplyStream/useChatViewAiReplyStream'

export interface ImConversationAiReplyStreamOptions {
  getConversations: () => ChatConversation[]
  getCurrentConversation: () => ChatConversation | null
  resolveStreamSender?: (
    conversationId: string,
    userId: string,
  ) => { name?: string; avatar?: string } | null | undefined
  getStreamSenderProfileEpoch?: () => number
  /** 出站 hold 表面 */
  outboundHoldSurface: AiStreamOutboundHoldSurface
}

export interface UseImConversationSendStackOptions {
  imApi?: ChatViewOutboundImApi
  /** 当前会话 id（对应 Vue `activeId`） */
  getActiveId: () => string | null
  /** 当前消息列表（对应 Vue `messages`） */
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  scheduleScrollMessagesToBottom: (force?: boolean) => void
  pinChatMessagesToBottom?: () => void
  refreshConversationsFromDexie?: () => Promise<void>
  refreshConversationMessages?: (conversationId: string | null) => Promise<void>
  patchActiveConversationMessageFromImRow?: (
    conversationId: string,
    row: ImMessage,
  ) => Promise<void>
  patchActiveConversationMessageByClientId?: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  getOutboundExtraData?: () => Record<string, unknown> | undefined
  onTextOutboundQueued?: () => void
  onOpenConversationHistory?: () => void
  sendToolbarPickedAsStandaloneMedia: (toolKey: string, files: File[]) => Promise<void>
  aiReplyStream: ImConversationAiReplyStreamOptions
  localMediaPreviewUrls?: Map<string, string>
}

/** 站点注入：登录态、本地 Dexie、出站 API 适配、IM 长连接 */
export interface ImConversationSendStackDeps {
  getAuthSub: () => string | null
  getAdminImDb: (sub: string | null) => Promise<DexieDatabase | null>
  createChatViewOutboundImApi: () => ChatViewOutboundImApi
  chatViewOutboundDeps: ChatViewOutboundDeps
  getSocket: () => AiReplyStreamSocket | null | undefined
  emitJoinConversation: (conversationId: string | null) => void
}

/**
 * Messages 主聊天与项目房间等会话页共用的乐观发送 + WebSocket/HTTP 出站栈。
 * 对应 Vue `createUseImConversationSendStack`：站点差异（Dexie 实例、出站 API、IM 长连接）
 * 由工厂 `deps` 注入；Vue 的 `Ref` 一律改为 getter。
 */
export function createUseImConversationSendStack(deps: ImConversationSendStackDeps) {
  return function useImConversationSendStack(options: UseImConversationSendStackOptions) {
    const optionsRef = useRef(options)
    optionsRef.current = options

    const imApiRef = useRef<ChatViewOutboundImApi | null>(null)
    if (!imApiRef.current) {
      imApiRef.current = options.imApi ?? deps.createChatViewOutboundImApi()
    }
    const imApi = imApiRef.current

    const localMediaPreviewUrlsRef = useRef<Map<string, string> | null>(null)
    if (!localMediaPreviewUrlsRef.current) {
      localMediaPreviewUrlsRef.current = options.localMediaPreviewUrls ?? new Map()
    }
    const localMediaPreviewUrls = localMediaPreviewUrlsRef.current

    const refreshConversationMessages = useCallback(
      async (conversationId: string | null) => {
        await optionsRef.current.refreshConversationMessages?.(conversationId)
      },
      [],
    )

    const defaultPatchActiveConversationMessageFromImRow = useCallback(
      async (conversationId: string, row: ImMessage) => {
        const current = optionsRef.current
        if (!imConversationIdsEqual(conversationId, current.getActiveId())) return
        const uid = deps.getAuthSub()
        const db = await deps.getAdminImDb(uid)
        let mapped: ChatMessage | undefined
        if (db) {
          const hydrated = await imDbHydrateLocalMediaInMessages(
            db,
            [row],
            localMediaPreviewUrls,
          )
          mapped = (await current.imRowsToChatMessagesWithProfiles(hydrated, uid))[0]
        } else {
          mapped = (await current.imRowsToChatMessagesWithProfiles([row], uid))[0]
        }
        if (!mapped) return
        const nextMapped = mapped
        current.setMessages((prev) =>
          applyIncomingImRowToImMessages(prev, nextMapped, asImApiMessage(row), uid),
        )
      },
      [localMediaPreviewUrls],
    )

    const patchActiveConversationMessageFromImRow =
      options.patchActiveConversationMessageFromImRow ??
      defaultPatchActiveConversationMessageFromImRow

    const defaultPatchActiveConversationMessageByClientId = useCallback(
      async (conversationId: string, clientMessageId: string) => {
        const cmid = clientMessageId.trim()
        if (!cmid) return
        if (!imConversationIdsEqual(conversationId, optionsRef.current.getActiveId())) return
        const uid = deps.getAuthSub()
        const db = await deps.getAdminImDb(uid)
        if (!db || !uid) return
        const row = await imDbGetByClientMessageId(db, conversationId, cmid)
        if (!row) return
        await patchActiveConversationMessageFromImRow(conversationId, row)
      },
      [patchActiveConversationMessageFromImRow],
    )

    const patchActiveConversationMessageByClientId =
      options.patchActiveConversationMessageByClientId ??
      defaultPatchActiveConversationMessageByClientId

    const {
      outboundInflight,
      mergeServerAckToDexie,
      markOutboundFailed,
      dispatchOutboundSend,
      retryOutboundSend,
      abandonPendingOutboundOnAppExit,
    } = useChatViewOutboundDispatch({
      imApi,
      getActiveId: () => optionsRef.current.getActiveId(),
      conversations: options.aiReplyStream.getConversations(),
      refreshConversationMessages,
      patchActiveConversationMessageFromImRow,
      patchActiveConversationMessageByClientId,
      refreshConversationsFromDexie: options.refreshConversationsFromDexie,
      deps: deps.chatViewOutboundDeps,
    })

    const aiReply = useChatViewAiReplyStream({
      getMessages: () => optionsRef.current.getMessages(),
      setMessages: (updater) => optionsRef.current.setMessages(updater),
      getActiveId: () => optionsRef.current.getActiveId(),
      getConversations: () => optionsRef.current.aiReplyStream.getConversations(),
      getCurrentConversation: () =>
        optionsRef.current.aiReplyStream.getCurrentConversation(),
      dispatchOutboundSend,
      resolveStreamSender: options.aiReplyStream.resolveStreamSender,
      getStreamSenderProfileEpoch: options.aiReplyStream.getStreamSenderProfileEpoch,
      outboundHoldSurface: options.aiReplyStream.outboundHoldSurface,
      getSocket: deps.getSocket,
      emitJoinConversation: deps.emitJoinConversation,
    })

    const enqueueOrDispatchOutbound = useCallback(
      async (item: PendingOutboundQueueItem): Promise<void> => {
        await aiReply.enqueueOrDispatchOutbound(item)
      },
      [aiReply.enqueueOrDispatchOutbound],
    )

    const removePendingOutbound = useCallback(
      async (clientMessageId: string): Promise<void> => {
        const removed = aiReply.removePendingOutbound(clientMessageId)
        if (!removed) return
        const cmid = removed.clientMessageId.trim()
        const cid = removed.conversationId.trim()
        if (!cmid || !cid) return
        optionsRef.current.setMessages((prev) =>
          prev.filter((m) => String(m.clientMessageId ?? '').trim() !== cmid),
        )
        const uid = deps.getAuthSub()
        const db = await deps.getAdminImDb(uid)
        if (db) {
          await imDbDeletePendingByClientMessageId(db, cid, cmid)
          void optionsRef.current.refreshConversationsFromDexie?.()
        }
      },
      [aiReply.removePendingOutbound],
    )

    const {
      handleMessageInputSubmit,
      handleMessageInputToolbarAction,
      onComposerToolbarFilesPicked,
      handleStickerPick,
    } = useChatViewMessageComposerSubmit({
      getActiveId: () => optionsRef.current.getActiveId(),
      setMessages: (updater) => optionsRef.current.setMessages(updater),
      scheduleScrollMessagesToBottom: (force) =>
        optionsRef.current.scheduleScrollMessagesToBottom(force),
      pinChatMessagesToBottom: options.pinChatMessagesToBottom,
      patchActiveConversationMessageByClientId,
      refreshConversationsFromDexie: options.refreshConversationsFromDexie,
      imRowsToChatMessagesWithProfiles: (rows, uid) =>
        optionsRef.current.imRowsToChatMessagesWithProfiles(rows, uid),
      enqueueOrDispatchOutbound,
      sendToolbarPickedAsStandaloneMedia: (toolKey, files) =>
        optionsRef.current.sendToolbarPickedAsStandaloneMedia(toolKey, files),
      getOutboundExtraData: options.getOutboundExtraData,
      onTextOutboundQueued: options.onTextOutboundQueued,
      onOpenConversationHistory: options.onOpenConversationHistory,
    })

    return {
      outboundInflight,
      mergeServerAckToDexie,
      markOutboundFailed,
      dispatchOutboundSend,
      retryOutboundSend,
      abandonPendingOutboundOnAppExit,
      patchActiveConversationMessageFromImRow,
      patchActiveConversationMessageByClientId,
      handleMessageInputSubmit,
      handleMessageInputToolbarAction,
      onComposerToolbarFilesPicked,
      handleStickerPick,
      activeAiStreamRunId: aiReply.activeAiStreamRunId,
      outboundHoldActive: aiReply.outboundHoldActive,
      aiReplyingByConversationId: aiReply.aiReplyingByConversationId,
      isConversationAiReplying: aiReply.isConversationAiReplying,
      pendingOutboundQueue: aiReply.pendingOutboundQueue,
      removePendingOutbound,
      onAiReplyStart: aiReply.onAiReplyStart,
      onAiReplyDelta: aiReply.onAiReplyDelta,
      onAiReplyThoughtDelta: aiReply.onAiReplyThoughtDelta,
      onAiReplyTaskNote: aiReply.onAiReplyTaskNote,
      onAiReplyDone: aiReply.onAiReplyDone,
      onAiReplyToolStart: aiReply.onAiReplyToolStart,
      onAiReplyToolDone: aiReply.onAiReplyToolDone,
      onRetryAgentProxy: aiReply.onRetryAgentProxy,
      onStopActiveAiReply: aiReply.onStopActiveAiReply,
    }
  }
}