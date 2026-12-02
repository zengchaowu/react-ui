import { useCallback, useRef } from 'react'
import { getUseMock } from '@zengchaowu/shared/functions/browser/getUseMock'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { buildImOutboundFailurePatchWithRetry } from '@zengchaowu/shared/functions/im/buildImOutboundFailurePatchWithRetry'
import {
  buildImOutboundSendPayload,
  mergeServerAckImMessage,
} from '@zengchaowu/shared/functions/im/buildImOutboundSendPayload'
import { buildImOutboundSendingStatusPatch } from '@zengchaowu/shared/functions/im/buildImOutboundSendingStatusPatch'
import { resolveImOutboundDispatchClientSentAt } from '@zengchaowu/shared/functions/im/resolveImOutboundDispatchClientSentAt'
import { resolveImOutboundSendExtraData } from '@zengchaowu/shared/functions/im/resolveImOutboundSendExtraData'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { runConversationOutboundSerial } from '@zengchaowu/shared/functions/im/conversationOutboundSerialSingleton'
import type { ImMessage as ImApiMessage } from '@zengchaowu/shared/types/im-api'
import { resolveImOutboundRetrySendParams } from '@zengchaowu/shared/functions/im/resolveImOutboundRetrySendParams'

export interface ChatViewOutboundImApi {
  sendMessage: (
    payload: ReturnType<typeof buildImOutboundSendPayload>,
  ) => Promise<ImApiMessage>
}

/** IM 网关 socket 的最小结构（app 侧 socket.io 实例满足该结构） */
export interface ChatViewOutboundSocket {
  connected: boolean
  emit: (event: string, payload: unknown) => void
}

/**
 * app 侧 Dexie（adminImDexie）动作注入。
 * 两 app 的 adminImDexie 目录已分叉、待 Wave 3 收敛，db 句柄类型暂用 `unknown`。
 */
export interface ChatViewOutboundDexieDeps {
  getAdminImDb: (uid: string | null) => Promise<unknown>
  imDbApplyIncomingMessage: (
    db: unknown,
    row: ImApiMessage,
    opts: { activeConversationId: string | null; myUserId: string },
  ) => Promise<unknown>
  imDbDeletePendingByClientMessageId: (
    db: unknown,
    conversationId: string,
    clientMessageId: string,
  ) => Promise<unknown>
  imDbGetByClientMessageId: (
    db: unknown,
    conversationId: string,
    clientMessageId: string,
  ) => Promise<unknown>
  imDbAbandonPendingOutboundOnAppExit: (db: unknown, uid: string) => Promise<number>
  imDbPatchOutboundAndSyncConversationLast: (
    db: unknown,
    conversationId: string,
    clientMessageId: string,
    patch: Partial<ImApiMessage>,
  ) => Promise<unknown>
}

/**
 * 出站发送的 app 侧依赖注入（jwt / dexie / socket 均带平台分叉）。
 * React 侧没有 `Ref`，socket 用 `getSocket()` 按调用时取最新值。
 */
export interface ChatViewOutboundDeps {
  getCurrentUserId: () => string | null
  getSocket: () => ChatViewOutboundSocket | null | undefined
  dexie: ChatViewOutboundDexieDeps
}

export interface UseChatViewOutboundDispatchOptions {
  imApi: ChatViewOutboundImApi
  /** 当前会话 id（对应 Vue `activeId.value`） */
  getActiveId: () => string | null
  /** 当前会话列表（对应 Vue `conversations`，出站流程目前不读取内容） */
  conversations: ChatConversation[]
  refreshConversationMessages: (conversationId: string | null) => Promise<void>
  patchActiveConversationMessageFromImRow: (
    conversationId: string,
    row: ImApiMessage,
  ) => Promise<void>
  patchActiveConversationMessageByClientId: (
    conversationId: string,
    clientMessageId: string,
  ) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
  deps: ChatViewOutboundDeps
}

/**
 * ChatView 出站发送（乐观更新 → 串行发送 → ACK 合并 / 失败标记 / 重试）。
 * 对应 Vue `useChatViewOutboundDispatch`；React 侧 options 用 getter 取最新活跃会话与 socket。
 */
export function useChatViewOutboundDispatch(options: UseChatViewOutboundDispatchOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const outboundInflightRef = useRef<Set<string>>(new Set())

  const mergeServerAckToDexie = useCallback(
    async (sent: ImApiMessage, conversationId: string) => {
      const { deps, getActiveId, patchActiveConversationMessageFromImRow } = optionsRef.current
      const { dexie } = deps
      const uid = deps.getCurrentUserId()
      if (!uid) return
      const db = await dexie.getAdminImDb(uid)
      if (!db) return
      const cmid = sent.client_message_id?.trim()
      if (cmid) {
        await dexie.imDbDeletePendingByClientMessageId(db, conversationId, cmid)
      }
      const merged = mergeServerAckImMessage(sent)
      await dexie.imDbApplyIncomingMessage(db, merged, {
        activeConversationId: getActiveId(),
        myUserId: uid,
      })
      await patchActiveConversationMessageFromImRow(conversationId, merged)
      await optionsRef.current.refreshConversationsFromDexie?.()
    },
    [],
  )

  const markOutboundFailed = useCallback(
    async (conversationId: string, clientMessageId: string, errorText: string) => {
      const { deps, patchActiveConversationMessageByClientId } = optionsRef.current
      const { dexie } = deps
      const uid = deps.getCurrentUserId()
      const db = await dexie.getAdminImDb(uid)
      if (!db || !uid) {
        console.warn('[ChatView] markOutboundFailed: no db or uid', errorText)
        return
      }
      const existing = await dexie.imDbGetByClientMessageId(db, conversationId, clientMessageId)
      const patch = buildImOutboundFailurePatchWithRetry(
        existing as ImApiMessage | undefined,
        errorText,
      )
      await dexie.imDbPatchOutboundAndSyncConversationLast(db, conversationId, clientMessageId, patch)
      await patchActiveConversationMessageByClientId(conversationId, clientMessageId)
      await optionsRef.current.refreshConversationsFromDexie?.()
    },
    [],
  )

  const dispatchOutboundSendNow = useCallback(
    async (
      conversationId: string,
      clientMessageId: string,
      content: string,
      clientSentAt: string,
      myUserId: string,
      sendRetryCount: number,
      messageType: string = 'text',
      extraDataFallback?: Record<string, unknown>,
    ) => {
      const { imApi, deps, patchActiveConversationMessageByClientId } = optionsRef.current
      const { dexie } = deps
      const outboundInflight = outboundInflightRef.current

      if (outboundInflight.has(clientMessageId)) return
      outboundInflight.add(clientMessageId)
      const db = await dexie.getAdminImDb(myUserId)
      let row: ImApiMessage | undefined
      if (db) {
        row = (await dexie.imDbGetByClientMessageId(db, conversationId, clientMessageId)) as
          | ImApiMessage
          | undefined
      }
      // hold 队列中的草稿：等到真正发出才打戳（等待中不算发送时间）
      const effectiveClientSentAt = resolveImOutboundDispatchClientSentAt(row, clientSentAt)
      if (db) {
        await dexie.imDbPatchOutboundAndSyncConversationLast(
          db,
          conversationId,
          clientMessageId,
          buildImOutboundSendingStatusPatch(row, effectiveClientSentAt),
        )
        await patchActiveConversationMessageByClientId(conversationId, clientMessageId)
        await optionsRef.current.refreshConversationsFromDexie?.()
      }

      if (db && !row) {
        row = (await dexie.imDbGetByClientMessageId(db, conversationId, clientMessageId)) as
          | ImApiMessage
          | undefined
      }
      const extraData = resolveImOutboundSendExtraData(row, extraDataFallback)
      const sendPayload = buildImOutboundSendPayload({
        conversationId,
        content,
        messageType,
        clientSentAt: effectiveClientSentAt,
        clientMessageId,
        sendRetryCount,
        extraData,
      })

      const clearInflight = () => outboundInflight.delete(clientMessageId)

      if (getUseMock()) {
        try {
          const sent = await imApi.sendMessage(sendPayload)
          await mergeServerAckToDexie(sent, conversationId)
        } catch (e) {
          await markOutboundFailed(conversationId, clientMessageId, apiErrorMessageFrom(e))
        } finally {
          clearInflight()
        }
        return
      }

      const s = deps.getSocket()
      if (s?.connected) {
        s.emit('send_message', sendPayload)
        return
      }

      try {
        const sent = await imApi.sendMessage(sendPayload)
        await mergeServerAckToDexie(sent, conversationId)
      } catch (e) {
        await markOutboundFailed(conversationId, clientMessageId, apiErrorMessageFrom(e))
      } finally {
        clearInflight()
      }
    },
    [mergeServerAckToDexie, markOutboundFailed],
  )

  const dispatchOutboundSend = useCallback(
    (
      conversationId: string,
      clientMessageId: string,
      content: string,
      clientSentAt: string,
      myUserId: string,
      sendRetryCount: number,
      messageType: string = 'text',
      extraDataFallback?: Record<string, unknown>,
    ): Promise<void> =>
      runConversationOutboundSerial(conversationId, () =>
        dispatchOutboundSendNow(
          conversationId,
          clientMessageId,
          content,
          clientSentAt,
          myUserId,
          sendRetryCount,
          messageType,
          extraDataFallback,
        ),
      ),
    [dispatchOutboundSendNow],
  )

  const retryOutboundSend = useCallback(
    async (conversationId: string, message: ChatMessage) => {
      const { deps } = optionsRef.current
      const { dexie } = deps
      const cmid = message.clientMessageId?.trim()
      if (!cmid || message.status !== 'failed') return
      const uid = deps.getCurrentUserId()
      if (!uid) return
      const db = await dexie.getAdminImDb(uid)
      if (!db) return
      const row = (await dexie.imDbGetByClientMessageId(db, conversationId, cmid)) as
        | ImApiMessage
        | undefined
      if (!row) return
      const params = resolveImOutboundRetrySendParams(row, message)
      if (!params) return
      await dispatchOutboundSend(
        conversationId,
        cmid,
        params.content,
        params.clientSentAt,
        uid,
        params.sendRetryCount,
        params.messageType,
        params.extraDataFallback,
      )
    },
    [dispatchOutboundSend],
  )

  /** 保留 API；不再自动重试 Dexie 中的待发消息（启动/重连由业务方自行决定是否 abandon） */
  const flushOutboundQueue = useCallback(async () => {}, [])

  const abandonPendingOutboundOnAppExit = useCallback(async () => {
    const { deps, getActiveId, refreshConversationMessages } = optionsRef.current
    const { dexie } = deps
    if (getUseMock()) return
    const uid = deps.getCurrentUserId()
    if (!uid) return
    const db = await dexie.getAdminImDb(uid)
    if (!db) return
    outboundInflightRef.current.clear()
    const abandoned = await dexie.imDbAbandonPendingOutboundOnAppExit(db, uid)
    if (abandoned <= 0) return
    await optionsRef.current.refreshConversationsFromDexie?.()
    await refreshConversationMessages(getActiveId())
  }, [])

  return {
    outboundInflight: outboundInflightRef.current,
    mergeServerAckToDexie,
    markOutboundFailed,
    dispatchOutboundSend,
    retryOutboundSend,
    flushOutboundQueue,
    abandonPendingOutboundOnAppExit,
  }
}