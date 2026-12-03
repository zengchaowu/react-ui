import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { showApiError, showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { getUseMock } from '@zengchaowu/shared/functions/browser/getUseMock'
import {
  getAdminImDb,
  imDbDeleteMessageById,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { showConfirmAfterContextMenu } from '../../lib/showConfirmAfterContextMenu'
import { messageIdForImApiDelete } from '@zengchaowu/shared/functions/im/imMessageIdForApiDelete'
import {
  buildBatchDeleteConfirmMessage,
  canUserDeleteImChatMessage,
  filterDeletableImChatMessagesForViewer,
} from '@zengchaowu/shared/functions/im/canUserDeleteImChatMessage'
import {
  filterImMessagesExcludingId,
  filterImMessagesExcludingIds,
} from '@zengchaowu/shared/functions/im/imMessageList'
import {
  collectServerPersistedMessageApiIdsForDelete,
} from '@zengchaowu/shared/functions/im/collectServerPersistedMessageApiIdsForDelete'
import { isServerPersistedImMessageId } from '@zengchaowu/shared/functions/im/imMessageId'

export interface ChatViewMessageSurfaceImApi {
  softDeleteMessage: (messageId: string) => Promise<unknown>
  softDeleteMessagesBatch: (conversationId: string, messageIds: string[]) => Promise<unknown>
}

export interface UseChatViewMessageDeleteActionsOptions {
  /** 当前会话（对应 Vue `currentConversation.value`） */
  getCurrentConversation: () => ChatConversation | null
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  imApi: ChatViewMessageSurfaceImApi
  refreshConversationsFromDexie?: () => Promise<void>
}

/**
 * 消息右键菜单中的单条 / 批量删除实现（对应 Vue `useChatViewMessageDeleteActions`）。
 * Vue 直接写 `messages.value`，React 改为 `setMessages(prev => ...)`。
 */
export function useChatViewMessageDeleteActions(
  options: UseChatViewMessageDeleteActionsOptions,
) {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  const canUserDeleteMessage = useCallback((m: ChatMessage, uid: string): boolean => {
    return canUserDeleteImChatMessage(m, uid, optionsRef.current.getCurrentConversation())
  }, [])

  const softDeleteMessageInStores = useCallback(
    async (m: ChatMessage, opts?: { silent?: boolean }): Promise<boolean> => {
      const { imApi, setMessages, refreshConversationsFromDexie } = optionsRef.current
      const silent = opts?.silent === true
      const uid = getAuthSub()
      if (!uid) return false
      const apiId = messageIdForImApiDelete(m.id)
      try {
        if (!getUseMock() && isServerPersistedImMessageId(m.id)) {
          if (!apiId) {
            if (!silent) showMessage(t('commonChatKit.chatView.removedLocally'), 'warning')
          } else {
            await imApi.softDeleteMessage(apiId)
          }
        }
      } catch (e) {
        console.warn('[ChatView] softDeleteMessage', e)
        if (!silent) {
          showApiError(e)
        }
        return false
      }
      setMessages((prev) => filterImMessagesExcludingId(prev, m.id))
      const db = await getAdminImDb(uid)
      if (db) {
        try {
          await imDbDeleteMessageById(db, m.id)
        } catch (e) {
          console.warn('[ChatView] imDbDeleteMessageById', e)
        }
      }
      await refreshConversationsFromDexie?.()
      return true
    },
    [],
  )

  const onBatchDeleteContextMenuSelect = useCallback(
    async (batch: ChatMessage[] | null, exit: (() => void) | null) => {
      if (!batch?.length) return
      const { imApi, getCurrentConversation, setMessages, refreshConversationsFromDexie } =
        optionsRef.current
      const uid = getAuthSub()
      if (!uid) return
      const allowed = filterDeletableImChatMessagesForViewer(
        batch,
        uid,
        getCurrentConversation(),
      )
      if (allowed.length === 0) {
        showMessage(t('commonChatKit.chatView.deleteOthersForbidden'), 'warning')
        return
      }

      const confirmResult = await showConfirmAfterContextMenu({
        title: t('commonChatKit.chatView.deleteMessageTitle'),
        message: buildBatchDeleteConfirmMessage(batch.length, allowed.length),
        confirmText: t('commonChatKit.chatView.deleteAction'),
        cancelText: t('commonChatKit.chatView.cancelAction'),
        confirmType: 'danger',
      })
      if (confirmResult !== 'confirm') return

      const convId = getCurrentConversation()?.id?.trim()
      const serverApiIds = getUseMock()
        ? []
        : collectServerPersistedMessageApiIdsForDelete(allowed)

      try {
        if (serverApiIds.length > 0) {
          if (!convId) {
            showMessage(t('commonChatKit.chatView.noConversationSelected'), 'error')
            return
          }
          await imApi.softDeleteMessagesBatch(convId, serverApiIds)
        }
      } catch (e) {
        console.warn('[ChatView] softDeleteMessagesBatch', e)
        showApiError(e)
        return
      }

      const deletedIds = allowed.map((m) => m.id)
      setMessages((prev) => filterImMessagesExcludingIds(prev, deletedIds))
      for (const m of allowed) {
        const db = await getAdminImDb(uid)
        if (db) {
          try {
            await imDbDeleteMessageById(db, m.id)
          } catch (e) {
            console.warn('[ChatView] imDbDeleteMessageById (batch)', e)
          }
        }
      }
      await refreshConversationsFromDexie?.()
      showMessage(
        t('commonChatKit.chatView.deletedCount', { count: allowed.length }),
        'success',
      )
      exit?.()
    },
    [],
  )

  return {
    canUserDeleteMessage,
    softDeleteMessageInStores,
    onBatchDeleteContextMenuSelect,
  }
}