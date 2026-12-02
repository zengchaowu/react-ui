import { useRef } from 'react'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbApplyIncomingMessage,
  imDbFinalizeOutboundDraft,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { normalizeOutboundAckMessageId } from '@zengchaowu/shared/functions/im/imOutboundPatch'
import {
  ensureImCallSocketConnection,
  type ImCallSocketLike,
} from '../imCall/imCallRuntimeConfig'
import type { AiReplyStreamPayload } from './chatViewAiReplyStreamTypes'

export type AiReplyDeltaPayload = AiReplyStreamPayload & { delta: string }

export interface UseChatViewImSocketOptions {
  activeId: string | null
  outboundInflight: Set<string>
  patchActiveConversationMessageFromImRow: (
    conversationId: string,
    row: ImMessage,
  ) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
  markOutboundFailed: (
    conversationId: string,
    clientMessageId: string,
    errorText: string,
  ) => Promise<void>
  imHandleNewMessage: (msg: ImMessage) => Promise<void>
  imHandleMessageDeleted: (payload: { id: string | number; conversation_id: string }) => Promise<void>
  applyConversationMessagesCleared: (conversationId: string) => Promise<void>
  applyConversationGone: (conversationId: string) => Promise<void>
  onAiReplyStart: (p: AiReplyStreamPayload) => void
  onAiReplyDelta: (p: AiReplyDeltaPayload) => void
  onAiReplyThoughtDelta?: (p: AiReplyDeltaPayload) => void
  onAiReplyTaskNote?: (p: AiReplyDeltaPayload & { toolCallId?: string }) => void
  onAiReplyDone: (
    p: AiReplyStreamPayload & {
      messageId?: string | number
      empty?: boolean
      error?: string
      reason?: string
      retryable?: boolean
      aborted?: boolean
      abortSource?: string
    },
  ) => void
  onAiReplyToolStart?: (raw: unknown) => void
  onAiReplyToolDone?: (raw: unknown) => void
}

/**
 * ChatView 的 IM Socket 数据面绑定（new_message / message_deleted / ack / AI 回复流）。
 *
 * 与 Vue 一致：只做一次绑定（WeakSet 去重），socket 由宿主经
 * `configureImCallRuntime({ ensureSocketConnection })` 注入 —— React 侧不内置 socket 单例。
 */
export function useChatViewImSocket(options: UseChatViewImSocketOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const imSocketChatDataBoundRef = useRef(new WeakSet<ImCallSocketLike>())

  function setupImSocket() {
    const s = ensureImCallSocketConnection()
    if (!s) return

    const bound = imSocketChatDataBoundRef.current
    if (bound.has(s)) return
    bound.add(s)

    s.on('new_message', (...args: unknown[]) => {
      void optionsRef.current.imHandleNewMessage(args[0] as ImMessage)
    })
    s.on('message_deleted', (...args: unknown[]) => {
      void optionsRef.current.imHandleMessageDeleted(
        args[0] as { id: string | number; conversation_id: string },
      )
    })
    s.on('conversation_messages_cleared', (...args: unknown[]) => {
      const payload = args[0] as { conversation_id: string } | undefined
      if (!payload?.conversation_id) return
      void optionsRef.current.applyConversationMessagesCleared(payload.conversation_id)
    })
    s.on('conversation_deleted', (...args: unknown[]) => {
      const payload = args[0] as { conversation_id: string } | undefined
      if (!payload?.conversation_id) return
      void optionsRef.current.applyConversationGone(payload.conversation_id)
    })
    s.on('message_sent', (...args: unknown[]) => {
      const data = args[0] as {
        messageId: string | number
        conversationId: string
        clientMessageId?: string
      }
      void (async () => {
        const current = optionsRef.current
        const cmid = data?.clientMessageId
        if (!cmid) return
        try {
          const uid = getAuthSub()
          const db = await getAdminImDb(uid)
          if (!db || !uid) return
          const serverId = normalizeOutboundAckMessageId(data.messageId)
          if (serverId == null) return
          const merged = await imDbFinalizeOutboundDraft(db, data.conversationId, cmid, serverId)
          if (merged) {
            await imDbApplyIncomingMessage(db, merged, {
              activeConversationId: current.activeId,
              myUserId: uid,
            })
            await current.patchActiveConversationMessageFromImRow(data.conversationId, merged)
            await current.refreshConversationsFromDexie?.()
          }
        } finally {
          current.outboundInflight.delete(cmid)
        }
      })()
    })
    s.on('send_failed', (...args: unknown[]) => {
      const data = args[0] as {
        clientMessageId?: string
        conversationId?: string
        message?: string
      }
      const current = optionsRef.current
      const cmid = data?.clientMessageId
      const cid = data?.conversationId
      if (!cmid || !cid) return
      current.outboundInflight.delete(cmid)
      void current.markOutboundFailed(cid, cmid, String(data.message ?? '').trim())
    })
    s.on('ai_reply_start', (...args: unknown[]) => {
      optionsRef.current.onAiReplyStart(args[0] as AiReplyStreamPayload)
    })
    s.on('ai_reply_delta', (...args: unknown[]) => {
      optionsRef.current.onAiReplyDelta(args[0] as AiReplyDeltaPayload)
    })
    s.on('ai_reply_thought_delta', (...args: unknown[]) => {
      optionsRef.current.onAiReplyThoughtDelta?.(args[0] as AiReplyDeltaPayload)
    })
    s.on('ai_reply_task_note', (...args: unknown[]) => {
      optionsRef.current.onAiReplyTaskNote?.(
        args[0] as AiReplyDeltaPayload & { toolCallId?: string },
      )
    })
    s.on('ai_reply_done', (...args: unknown[]) => {
      optionsRef.current.onAiReplyDone(
        args[0] as Parameters<UseChatViewImSocketOptions['onAiReplyDone']>[0],
      )
    })
    s.on('ai_reply_tool_start', (...args: unknown[]) => {
      optionsRef.current.onAiReplyToolStart?.(args[0])
    })
    s.on('ai_reply_tool_done', (...args: unknown[]) => {
      optionsRef.current.onAiReplyToolDone?.(args[0])
    })
  }

  return { setupImSocket }
}