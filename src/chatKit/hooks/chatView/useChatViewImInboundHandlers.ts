import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImConversation, ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { ImMessage as ImApiMessage } from '@zengchaowu/shared/types/im-api'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbApplyIncomingMessage,
  imDbClearConversationDismiss,
  imDbClearConversationMessagesLocal,
  imDbDeleteMessageById,
  imDbDeletePendingByClientMessageId,
  imDbGetAllConversationsForViewer,
  imDbGetMessages,
  imDbGetRecentMessages,
  imDbPurgeConversationLocalData,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { imConversationIdsEqual } from '@zengchaowu/shared/functions/im/imConversationId'
import { resolveRecentMessageRefreshLimit } from '@zengchaowu/shared/functions/im/imMessageViewPagination'
import { isServerPersistedImMessageId } from '@zengchaowu/shared/functions/im/imMessageId'
import { mergeImMessagesPreservingLocalOutbound } from '@zengchaowu/shared/functions/im/imMessageList'
import {
  chatMessagesToImRowsExcludingAiStream,
  filterChatMessagesAfterServerDelete,
  isConversationMissingFromDexieList,
  mergeFallbackImRowsWithIncoming,
  shouldClearActiveConversationMessages,
} from '@zengchaowu/shared/functions/im/imInboundMessageUi'
import {
  applyIncomingImRowToImMessages,
  viewMessageToImRow,
} from '@zengchaowu/shared/functions/im/imMessageInbound'
import { asImApiMessage } from '@zengchaowu/shared/functions/im/imApiBridge'
import {
  assembleConversationListFromDexie,
  type AssembleConversationListFromDexieOpts,
} from '@zengchaowu/shared/functions/chat/lib/assembleConversationListFromDexie'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import {
  replaceConversationsPreservingDualOnline,
  type ConversationListSetter,
} from '../../lib/refreshConversationOnlinePresence'
import type { AppendFromSideBufferRef } from './useChatViewMessageHydration'

export interface UseChatViewImInboundHandlersOptions {
  /** 当前会话 id（对应 Vue `activeId.value`） */
  getActiveId: () => string | null
  /** 切换当前会话（对应 Vue `activeId.value = ...`） */
  setActiveId?: (conversationId: string | null) => void
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  /** 更新消息列表（对应 Vue `messages.value = ...`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  /** 当前会话列表（对应 Vue `conversations.value`） */
  getConversations: () => ChatConversation[]
  setConversations: ConversationListSetter
  hydrateAndMapMessages: (
    db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  alignActiveConversationFromRaw: (raw: ImConversation[]) => void
  syncConversationsFromServer: () => Promise<void>
  appendFromSideBufferRef: AppendFromSideBufferRef
  getMessagesViewport?: () => HTMLElement | null
  outboundInflight?: Set<string>
  revokeLocalMediaPreview?: (clientMessageId: string) => void
  getConversationListAssemblyOpts?: () => AssembleConversationListFromDexieOpts
}

/**
 * IM 入站事件落到本地 UI：new_message / message_deleted / 会话清空 / 会话删除。
 * 对应 Vue `useChatViewImInboundHandlers`；Vue 的 Ref 改为 getter + setter。
 */
export function useChatViewImInboundHandlers(
  options: UseChatViewImInboundHandlersOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const conversationListAssemblyOpts = useCallback((): AssembleConversationListFromDexieOpts => {
    return optionsRef.current.getConversationListAssemblyOpts?.() ?? {}
  }, [])

  const appendActiveConversationMessage = useCallback(
    async (
      db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
      msg: ImMessage,
      uid: string | null,
    ) => {
      const current = optionsRef.current
      const mapped = await current.hydrateAndMapMessages(db, [msg], uid)
      if (mapped.length === 0) return
      current.setMessages((prev) =>
        applyIncomingImRowToImMessages(
          prev,
          mapped[0]!,
          msg as unknown as ImApiMessage,
          uid,
        ),
      )
    },
    [],
  )

  const reloadActiveConversationRecentWindow = useCallback(
    async (
      db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
      conversationId: string,
      uid: string | null,
    ) => {
      const current = optionsRef.current
      const priorDisplayed = current.getMessages()
      const limit = resolveRecentMessageRefreshLimit(
        current.getMessagesViewport?.() ?? null,
        priorDisplayed,
      )
      const rows = await imDbGetRecentMessages(db, conversationId, limit, {
        myUserId: uid,
      })
      const hydrated = await current.hydrateAndMapMessages(db, rows, uid)
      current.setMessages(() => mergeImMessagesPreservingLocalOutbound(priorDisplayed, hydrated))
    },
    [],
  )

  const applyConversationMessagesCleared = useCallback(
    async (conversationId: string) => {
      const current = optionsRef.current
      const cid = String(conversationId ?? '').trim()
      if (!cid) return
      const uid = getAuthSub()
      if (shouldClearActiveConversationMessages(cid, current.getActiveId(), imConversationIdsEqual)) {
        current.setMessages(() => [])
      }
      const db = await getAdminImDb(uid)
      if (db) {
        try {
          const rows = await imDbGetMessages(db, cid)
          for (const m of rows) {
            const cmid = m.client_message_id?.trim()
            if (!cmid) continue
            current.outboundInflight?.delete(cmid)
            current.revokeLocalMediaPreview?.(cmid)
          }
          await imDbClearConversationMessagesLocal(db, cid)
          const list = await imDbGetAllConversationsForViewer(db, uid)
          replaceConversationsPreservingDualOnline(
            await assembleConversationListFromDexie(
              db,
              list,
              uid,
              conversationListAssemblyOpts(),
            ),
            current.setConversations,
          )
          current.alignActiveConversationFromRaw(list)
        } catch (e) {
          console.warn('[ChatView] applyConversationMessagesCleared', e)
        }
      } else {
        void current.syncConversationsFromServer()
      }
    },
    [conversationListAssemblyOpts],
  )

  const applyConversationGone = useCallback(
    async (conversationId: string) => {
      const current = optionsRef.current
      const cid = String(conversationId ?? '').trim()
      if (!cid) return
      const uid = getAuthSub()
      if (shouldClearActiveConversationMessages(cid, current.getActiveId(), imConversationIdsEqual)) {
        current.setMessages(() => [])
      }
      const db = await getAdminImDb(uid)
      if (db) {
        try {
          const rows = await imDbGetMessages(db, cid)
          for (const m of rows) {
            const cmid = m.client_message_id?.trim()
            if (!cmid) continue
            current.outboundInflight?.delete(cmid)
            current.revokeLocalMediaPreview?.(cmid)
          }
          await imDbPurgeConversationLocalData(db, cid)
          const list = await imDbGetAllConversationsForViewer(db, uid)
          replaceConversationsPreservingDualOnline(
            await assembleConversationListFromDexie(
              db,
              list,
              uid,
              conversationListAssemblyOpts(),
            ),
            current.setConversations,
          )
          current.alignActiveConversationFromRaw(list)
        } catch (e) {
          console.warn('[ChatView] applyConversationGone', e)
        }
      } else {
        const remaining = current.getConversations().filter((x) => !imConversationIdsEqual(x.id, cid))
        current.setConversations(() => remaining)
        if (imConversationIdsEqual(current.getActiveId(), cid)) {
          current.setActiveId?.(remaining[0]?.id ?? null)
        }
        void current.syncConversationsFromServer()
      }
    },
    [conversationListAssemblyOpts],
  )

  const imHandleMessageDeleted = useCallback(
    async (payload: { id: string | number; conversation_id: string }) => {
      const current = optionsRef.current
      const uid = getAuthSub()
      if (
        shouldClearActiveConversationMessages(
          payload.conversation_id,
          current.getActiveId(),
          imConversationIdsEqual,
        )
      ) {
        current.setMessages((prev) => filterChatMessagesAfterServerDelete(prev, payload.id))
      }
      const db = await getAdminImDb(uid)
      if (db) {
        try {
          await imDbDeleteMessageById(db, payload.id)
        } catch (e) {
          console.warn('[ChatView] imDbDeleteMessageById (message_deleted)', e)
        }
        try {
          const list = await imDbGetAllConversationsForViewer(db, uid)
          replaceConversationsPreservingDualOnline(
            await assembleConversationListFromDexie(
              db,
              list,
              uid,
              conversationListAssemblyOpts(),
            ),
            current.setConversations,
          )
          current.alignActiveConversationFromRaw(list)
        } catch (e) {
          console.warn('[ChatView] refresh conversations after message_deleted', e)
        }
      } else {
        void current.syncConversationsFromServer()
      }
    },
    [conversationListAssemblyOpts],
  )

  const imHandleNewMessage = useCallback(
    async (msg: ImMessage) => {
      const current = optionsRef.current
      const uid = getAuthSub()
      const db = await getAdminImDb(uid)
      if (db && msg.client_message_id && isServerPersistedImMessageId(msg.id)) {
        await imDbDeletePendingByClientMessageId(db, msg.conversation_id, msg.client_message_id)
      }
      if (db) {
        try {
          await imDbClearConversationDismiss(db, msg.conversation_id)
          await imDbApplyIncomingMessage(db, msg, {
            activeConversationId: current.getActiveId(),
            myUserId: uid,
          })
        } catch (e) {
          console.error('[ChatView] Dexie imDbApplyIncomingMessage (new_message)', e)
        }
        try {
          const list = await imDbGetAllConversationsForViewer(db, uid)
          if (
            isConversationMissingFromDexieList(list, msg.conversation_id, imConversationIdsEqual)
          ) {
            await current.syncConversationsFromServer()
            if (imConversationIdsEqual(msg.conversation_id, current.getActiveId())) {
              await reloadActiveConversationRecentWindow(db, msg.conversation_id, uid)
              current.appendFromSideBufferRef.fn?.(msg.conversation_id)
            }
            return
          }
          replaceConversationsPreservingDualOnline(
            await assembleConversationListFromDexie(
              db,
              list,
              uid,
              conversationListAssemblyOpts(),
            ),
            current.setConversations,
          )
          current.alignActiveConversationFromRaw(list)
          if (imConversationIdsEqual(msg.conversation_id, current.getActiveId())) {
            await appendActiveConversationMessage(db, msg, uid)
            current.appendFromSideBufferRef.fn?.(msg.conversation_id)
          }
        } catch (e) {
          console.error('[ChatView] refresh UI from Dexie after new_message', e)
        }
        return
      }
      const cid = current.getActiveId()
      if (cid && imConversationIdsEqual(msg.conversation_id, cid)) {
        const ims = chatMessagesToImRowsExcludingAiStream(
          current.getMessages(),
          cid,
          viewMessageToImRow,
        )
        const next = await current.imRowsToChatMessagesWithProfiles(
          mergeFallbackImRowsWithIncoming(ims, asImApiMessage(msg)),
          uid,
        )
        current.setMessages(() => next)
      }
      void current.syncConversationsFromServer()
    },
    [
      appendActiveConversationMessage,
      conversationListAssemblyOpts,
      reloadActiveConversationRecentWindow,
    ],
  )

  return {
    applyConversationMessagesCleared,
    applyConversationGone,
    imHandleMessageDeleted,
    imHandleNewMessage,
  }
}