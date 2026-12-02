import { useEffect, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { DexieDatabase } from '@zengchaowu/shared/functions/storage/useDexieShortcuts'
import { registerDesktopImNotifyEnricher } from '@zengchaowu/shared/functions/chat/lib/desktopImNotifications'
import {
  imDbApplyIncomingMessage,
  imDbDeleteMessageById,
  imDbDeletePendingByClientMessageId,
  imDbFinalizeOutboundDraft,
  imDbUpsertMessages,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { normalizeOutboundAckMessageId } from '@zengchaowu/shared/functions/im/imOutboundPatch'
import { isServerPersistedImMessageId } from '@zengchaowu/shared/functions/im/imMessageId'
import { filterListExcludingIds } from '@zengchaowu/shared/functions/array/filterListExcludingIds'
import type { AiReplyStreamPayload } from './chatViewAiReplyStreamTypes'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'

/** IM 网关 Socket 的最小结构（`on` / `off`），避免 react-ui 依赖 socket.io 类型 */
export type ChatImSocketHandler = (...args: any[]) => void

export type ChatImSocketLike = {
  on: (event: string, handler: ChatImSocketHandler) => unknown
  off: (event: string, handler?: ChatImSocketHandler) => unknown
}

export interface ChatImChannelHandlers {
  outboundInflight: Set<string>
  markOutboundFailed: (
    conversationId: string,
    clientMessageId: string,
    errorText: string,
  ) => Promise<void>
  patchActiveConversationMessageFromImRow: (
    conversationId: string,
    row: ImMessage,
  ) => Promise<void>
  refreshConversationsFromDexie?: () => Promise<void>
  onAiReplyStart: (p: AiReplyStreamPayload) => void
  onAiReplyDelta: (p: AiReplyStreamPayload & { delta: string }) => void
  onAiReplyThoughtDelta?: (p: AiReplyStreamPayload & { delta: string }) => void
  onAiReplyTaskNote?: (
    p: AiReplyStreamPayload & { toolCallId?: string; delta: string },
  ) => void
  onAiReplyDone: (
    p: AiReplyStreamPayload & {
      messageId?: string | number
      empty?: boolean
      error?: string
      retryable?: boolean
      aborted?: boolean
    },
  ) => void
  onAiReplyToolStart?: (raw: unknown) => void
  onAiReplyToolDone?: (raw: unknown) => void
}

export interface ChatImChannelActiveWatchHooks {
  /** 激活会话变更、重建监听前的额外副作用（清选中态 / 回到底部等） */
  onBeforeRebind?: (cid: string | null) => void
  /** 返回 false 时跳过绑定（如草稿会话不入房） */
  shouldBind?: (cid: string | null) => boolean
  /** 建连实现；默认不建连（由宿主的 `getSocket` 决定 socket 生命周期） */
  ensureSocket?: () => void
}

export interface UseChatImChannelOptions extends ChatImChannelActiveWatchHooks {
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  handlers: ChatImChannelHandlers
  /** 当前激活的会话：只处理该会话的入站 / ack / 删除事件 */
  activeConversationId: string | null
  /** 桌面通知会话标题；返回 null 表示不补全标题，返回空串则用 i18n 兜底 */
  resolveConversationTitle?: () => string | null | undefined
  /** 取当前 IM 网关 Socket（替代 Vue `imGatewaySocketRef`） */
  getSocket?: () => ChatImSocketLike | null
}

/** 站点注入：登录态与本地 IM 缓存实例 */
export interface ChatImChannelDeps {
  getAuthSub: () => string | null
  getAdminImDb: (uid: string | null) => Promise<DexieDatabase | null>
}

/**
 * 项目房间等「单会话视角」页面的 IM Socket 绑定：
 * 与 Messages 主聊天共用同一套 ack / 入站 / AI 流事件，但只处理当前激活会话的事件。
 * 站点差异（登录态、Dexie 实例）由 `createUseChatImChannel` 的 deps 注入。
 *
 * 对应 Vue `createUseChatImChannel`：
 * - Vue `watch(activeConversationId)` → 内部 `useEffect`（仅按会话切换重绑）
 * - Vue `messages.value` 读写 → `getMessages` / `setMessages`
 * - Vue `imGatewaySocketRef` → `options.getSocket`
 */
export function createUseChatImChannel(deps: ChatImChannelDeps) {
  return function useChatImChannel(options: UseChatImChannelOptions) {
    const t = useCommonChatKitText()
    const optionsRef = useRef(options)
    optionsRef.current = options
    const depsRef = useRef(deps)
    depsRef.current = deps
    const tRef = useRef(t)
    tRef.current = t

    const offImHandlersRef = useRef<(() => void) | null>(null)
    const unregisterDesktopEnricherRef = useRef<(() => void) | null>(null)

    function getActiveConversationId(): string | null {
      return optionsRef.current.activeConversationId?.trim() || null
    }

    async function persistIncoming(msg: ImMessage) {
      const uid = depsRef.current.getAuthSub()
      const db = await depsRef.current.getAdminImDb(uid)
      if (!db) return
      try {
        await imDbUpsertMessages(db, [msg])
        await imDbApplyIncomingMessage(db, msg, {
          activeConversationId: getActiveConversationId(),
          myUserId: uid,
        })
      } catch {
        /* 本地库可选 */
      }
    }

    function imJoinRoom(_cid: string) {}
    function imLeaveRoom() {}

    function bindImHandlers() {
      offImHandlersRef.current?.()
      unregisterDesktopEnricherRef.current?.()
      unregisterDesktopEnricherRef.current = null

      const s = optionsRef.current.getSocket?.() ?? null
      if (!s) return

      unregisterDesktopEnricherRef.current = registerDesktopImNotifyEnricher((msg) => {
        const activeCid = getActiveConversationId()
        if (!activeCid || String(msg.conversation_id) !== String(activeCid)) {
          return undefined
        }
        const rawTitle = optionsRef.current.resolveConversationTitle?.()
        if (rawTitle == null) return undefined
        return {
          conversationTitle:
            rawTitle.trim() || tRef.current('commonChatKit.imChannel.projectFallbackTitle'),
        }
      })

      const onNewMessage = async (payload: unknown) => {
        const msg = payload as ImMessage
        const cid = getActiveConversationId()
        if (!cid || String(msg.conversation_id) !== cid) return
        const uid = depsRef.current.getAuthSub()
        const db = await depsRef.current.getAdminImDb(uid)
        if (db && msg.client_message_id && isServerPersistedImMessageId(msg.id)) {
          await imDbDeletePendingByClientMessageId(db, cid, msg.client_message_id)
        }
        void persistIncoming(msg)
        await optionsRef.current.handlers.patchActiveConversationMessageFromImRow(cid, msg)
      }

      const onMessageDeleted = (payload: {
        id: string | number
        conversation_id: string
      }) => {
        const cid = getActiveConversationId()
        if (!cid || String(payload.conversation_id) !== cid) return
        optionsRef.current.setMessages((prev) =>
          filterListExcludingIds(prev, [payload.id]),
        )
        void (async () => {
          const uid = depsRef.current.getAuthSub()
          const db = await depsRef.current.getAdminImDb(uid)
          if (!db) return
          try {
            await imDbDeleteMessageById(db, payload.id)
          } catch {
            /* 本地库可选 */
          }
        })()
      }

      const onMessageSent = async (data: {
        messageId: string | number
        conversationId: string
        clientMessageId?: string
      }) => {
        const cid = getActiveConversationId()
        const cmid = data.clientMessageId?.trim()
        if (!cid || !cmid || data.conversationId !== cid) return
        try {
          const uid = depsRef.current.getAuthSub()
          const db = await depsRef.current.getAdminImDb(uid)
          if (!db || !uid) return
          const serverId = normalizeOutboundAckMessageId(data.messageId)
          if (serverId == null) return
          const merged = await imDbFinalizeOutboundDraft(db, cid, cmid, serverId)
          if (merged) {
            await imDbApplyIncomingMessage(db, merged, {
              activeConversationId: cid,
              myUserId: uid,
            })
            await optionsRef.current.handlers.patchActiveConversationMessageFromImRow(cid, merged)
            await optionsRef.current.handlers.refreshConversationsFromDexie?.()
          }
        } finally {
          optionsRef.current.handlers.outboundInflight.delete(cmid)
        }
      }

      const onSendFailed = (data: {
        clientMessageId?: string
        conversationId?: string
        message?: string
      }) => {
        const cmid = data.clientMessageId?.trim()
        const cid = data.conversationId?.trim()
        if (!cmid || !cid || cid !== getActiveConversationId()) return
        optionsRef.current.handlers.outboundInflight.delete(cmid)
        void optionsRef.current.handlers.markOutboundFailed(
          cid,
          cmid,
          String(data.message ?? '').trim(),
        )
      }

      s.on('new_message', onNewMessage)
      s.on('message_deleted', onMessageDeleted)
      s.on('message_sent', onMessageSent)
      s.on('send_failed', onSendFailed)
      s.on('ai_reply_start', optionsRef.current.handlers.onAiReplyStart)
      s.on('ai_reply_delta', optionsRef.current.handlers.onAiReplyDelta)
      if (optionsRef.current.handlers.onAiReplyThoughtDelta) {
        s.on('ai_reply_thought_delta', optionsRef.current.handlers.onAiReplyThoughtDelta)
      }
      if (optionsRef.current.handlers.onAiReplyTaskNote) {
        s.on('ai_reply_task_note', optionsRef.current.handlers.onAiReplyTaskNote)
      }
      s.on('ai_reply_done', optionsRef.current.handlers.onAiReplyDone)
      if (optionsRef.current.handlers.onAiReplyToolStart) {
        s.on('ai_reply_tool_start', optionsRef.current.handlers.onAiReplyToolStart)
      }
      if (optionsRef.current.handlers.onAiReplyToolDone) {
        s.on('ai_reply_tool_done', optionsRef.current.handlers.onAiReplyToolDone)
      }

      offImHandlersRef.current = () => {
        unregisterDesktopEnricherRef.current?.()
        unregisterDesktopEnricherRef.current = null
        const handlers = optionsRef.current.handlers
        s.off('new_message', onNewMessage)
        s.off('message_deleted', onMessageDeleted)
        s.off('message_sent', onMessageSent)
        s.off('send_failed', onSendFailed)
        s.off('ai_reply_start', handlers.onAiReplyStart)
        s.off('ai_reply_delta', handlers.onAiReplyDelta)
        if (handlers.onAiReplyThoughtDelta) {
          s.off('ai_reply_thought_delta', handlers.onAiReplyThoughtDelta)
        }
        if (handlers.onAiReplyTaskNote) {
          s.off('ai_reply_task_note', handlers.onAiReplyTaskNote)
        }
        s.off('ai_reply_done', handlers.onAiReplyDone)
        if (handlers.onAiReplyToolStart) {
          s.off('ai_reply_tool_start', handlers.onAiReplyToolStart)
        }
        if (handlers.onAiReplyToolDone) {
          s.off('ai_reply_tool_done', handlers.onAiReplyToolDone)
        }
        offImHandlersRef.current = null
      }
    }

    function teardownImHandlers() {
      offImHandlersRef.current?.()
      unregisterDesktopEnricherRef.current?.()
      unregisterDesktopEnricherRef.current = null
    }

    /** 激活会话变更 → 先撤销旧监听，再按需建连并重新绑定（等价 Vue `watchActiveConversation`） */
    const activeConversationId = options.activeConversationId
    useEffect(() => {
      const cid = activeConversationId?.trim() || null
      optionsRef.current.onBeforeRebind?.(cid)
      imLeaveRoom()
      teardownImHandlers()
      if (!cid) return
      if (optionsRef.current.shouldBind && !optionsRef.current.shouldBind(cid)) return
      optionsRef.current.ensureSocket?.()
      imJoinRoom(cid)
      bindImHandlers()
      // 只在会话切换时重绑
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeConversationId])

    useEffect(() => {
      return () => {
        teardownImHandlers()
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return {
      imJoinRoom,
      imLeaveRoom,
      bindImHandlers,
      teardownImHandlers,
    }
  }
}