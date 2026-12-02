import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatOwnMessageEditSubmitPayload } from '../../../components/CwChatMessageCell/types'
import { showApiError, showMessage } from '../../../utils/appMessage'
import { translateCwText } from '../../../i18n'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { getUseMock } from '@zengchaowu/shared/functions/browser/getUseMock'
import {
  getAdminImDb,
  imDbDeleteMessageById,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { collectServerPersistedMessageApiIdsForDelete } from '@zengchaowu/shared/functions/im/collectServerPersistedMessageApiIdsForDelete'
import { chunk } from '@zengchaowu/shared/functions/array-object/chunk'
import { filterDeletableImChatMessagesForViewer } from '@zengchaowu/shared/functions/im/canUserDeleteImChatMessage'
import { filterImMessagesExcludingIds } from '@zengchaowu/shared/functions/im/imMessageList'
import type { useImApi } from '@zengchaowu/shared/functions/chat/api/im'

const BATCH_DELETE_LIMIT = 200

export type ChatOwnMessageEditImApi = Pick<
  ReturnType<typeof useImApi>,
  'softDeleteMessagesBatch'
>

export interface UseChatOwnMessageEditOptions {
  imApi: ChatOwnMessageEditImApi
  /** 当前会话 id（对应 Vue `conversationId.value`） */
  getConversationId: () => string | null
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  /** 更新消息列表（对应 Vue `messages.value = ...`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  /** 当前会话（对应 Vue `currentConversation.value`） */
  getCurrentConversation: () => ChatConversation | null
  /** 进行中的 AI 流式回复 id（对应 Vue `activeAiStreamRunId.value`） */
  getActiveAiStreamRunId: () => string | null
  stopAiReply: () => void
  pendingOutboundClientMessageIds: () => string[]
  removePendingOutbound: (clientMessageId: string) => void | Promise<void>
  submitComposer: (payload: { html: string; files: File[] }) => void | Promise<void>
}

/**
 * 「编辑我自己的消息」提交：从原消息起截断当前会话尾部并重新发送。
 * 截断前会停止进行中的 AI 回复、清空待发队列，并按查看者权限校验可删范围。
 * 对应 Vue `useChatOwnMessageEdit`。
 */
export function useChatOwnMessageEdit(options: UseChatOwnMessageEditOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options
  const busyRef = useRef(false)

  const onOwnMessageEditSubmit = useCallback(
    async (payload: CwChatOwnMessageEditSubmitPayload) => {
      const current = optionsRef.current
      const html = payload.html?.trim() ?? ''
      if (!html && payload.files.length === 0) return
      if (busyRef.current) return
      busyRef.current = true
      try {
        const cid = current.getConversationId()?.trim()
        if (!cid) {
          showMessage(translateCwText('commonChatKit.ownMessageEdit.noConversation'), 'error')
          return
        }
        const uid = getAuthSub()
        if (!uid) {
          showMessage(translateCwText('commonChatKit.ownMessageEdit.loginRequired'), 'warning')
          return
        }

        if (current.getActiveAiStreamRunId()) {
          current.stopAiReply()
        }

        const pendingIds = current.pendingOutboundClientMessageIds()
        for (const id of pendingIds) {
          await current.removePendingOutbound(id)
        }

        const messages = current.getMessages()
        const idx = messages.findIndex((m) => String(m.id) === String(payload.message.id))
        if (idx < 0) {
          showMessage(translateCwText('commonChatKit.ownMessageEdit.messageMissing'), 'warning')
          return
        }
        const toDelete = messages.slice(idx)
        const allowed = filterDeletableImChatMessagesForViewer(
          toDelete,
          uid,
          current.getCurrentConversation(),
        )
        if (allowed.length !== toDelete.length) {
          showMessage(
            translateCwText('commonChatKit.ownMessageEdit.cannotDeleteFollowing'),
            'warning',
          )
          return
        }

        const serverApiIds = getUseMock() ? [] : collectServerPersistedMessageApiIdsForDelete(allowed)
        try {
          for (const batch of chunk(serverApiIds, BATCH_DELETE_LIMIT)) {
            if (batch.length === 0) continue
            await current.imApi.softDeleteMessagesBatch(cid, batch)
          }
        } catch (e) {
          console.warn('[ChatView] own message edit batch-delete', e)
          showApiError(e)
          return
        }

        const deletedIds = allowed.map((m) => m.id)
        current.setMessages((prev) => filterImMessagesExcludingIds(prev, deletedIds))
        const db = await getAdminImDb(uid)
        if (db) {
          for (const m of allowed) {
            try {
              await imDbDeleteMessageById(db, m.id)
            } catch (e) {
              console.warn('[ChatView] imDbDeleteMessageById (edit fork)', e)
            }
          }
        }

        await current.submitComposer({ html: payload.html, files: payload.files })
      } finally {
        busyRef.current = false
      }
    },
    [],
  )

  return { onOwnMessageEditSubmit }
}