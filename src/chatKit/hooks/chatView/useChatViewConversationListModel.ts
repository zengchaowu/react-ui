import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import {
  getAdminImDb,
  imDbGetAllConversationPrefs,
  imDbUpsertConversationPref,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  buildConversationListFilterFingerprint,
  mergeConversationListWithLocalPrefs,
  resolveActiveConversationAfterListFilter,
  shouldReloadMessagesAfterListFilterChange,
  sortConversationsForSidebarList,
} from '@zengchaowu/shared/functions/im/imConversationListPrefs'

/** 会话本地偏好（置顶 / 免打扰 / 背景） */
export type ChatConversationLocalPrefs = Record<
  string,
  { pinned?: boolean; muted?: boolean; chatBackground?: string }
>

export interface UseChatViewConversationListModelOptions {
  conversations: ChatConversation[]
  activeId: string | null
  setActiveId: (conversationId: string | null) => void
  /** 清空当前消息列表（对应 Vue `messages.value = []`） */
  clearMessages: () => void
  /** 当前消息条数（对应 Vue `messages.value.length`） */
  getMessageCount: () => number
}

/**
 * 会话列表展示模型：本地偏好合并 + 置顶排序 + 过滤后活跃会话对齐。
 * 对应 Vue `useChatViewConversationListModel`；Vue 的 `watch` 改为 hook 内部 effect
 * （`setupConversationListFilterWatch(loadMessages)` 只登记回调，指纹变化后执行）。
 */
export function useChatViewConversationListModel(
  options: UseChatViewConversationListModelOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [conversationLocalPrefs, setConversationLocalPrefs] =
    useState<ChatConversationLocalPrefs>({})

  const loadConversationLocalPrefs = useCallback(async (): Promise<void> => {
    const uid = getAuthSub()
    const db = await getAdminImDb(uid)
    if (!db) {
      setConversationLocalPrefs({})
      return
    }
    try {
      setConversationLocalPrefs(await imDbGetAllConversationPrefs(db))
    } catch (e) {
      console.error('[ChatView] loadConversationLocalPrefs', e)
      setConversationLocalPrefs({})
    }
  }, [])

  const persistConversationPref = useCallback(
    async (
      conversationId: string,
      patch: { pinned?: boolean; muted?: boolean; chatBackground?: string | null },
    ): Promise<void> => {
      const db = await getAdminImDb(getAuthSub())
      if (!db) return
      try {
        await imDbUpsertConversationPref(db, conversationId, patch)
        await loadConversationLocalPrefs()
      } catch (e) {
        console.warn('[ChatView] persistConversationPref', e)
      }
    },
    [loadConversationLocalPrefs],
  )

  const conversationsForList = useMemo(
    (): ChatConversation[] =>
      sortConversationsForSidebarList(
        mergeConversationListWithLocalPrefs(options.conversations, conversationLocalPrefs),
      ),
    [options.conversations, conversationLocalPrefs],
  )

  const filteredConversations = conversationsForList

  const conversationListFilterFingerprint = useMemo(
    () => buildConversationListFilterFingerprint(options.conversations),
    [options.conversations],
  )

  /** 过滤后对齐活跃会话；返回对齐后的 activeId（React 的 setActiveId 不会立刻回流） */
  const syncActiveConversationWithListFilter = useCallback(async (): Promise<
    string | null
  > => {
    const { activeId, setActiveId, clearMessages } = optionsRef.current
    const resolved = resolveActiveConversationAfterListFilter({
      activeId,
      filteredList: conversationsForList,
    })

    if (activeId == null) {
      clearMessages()
      return null
    }

    if (!resolved.changed) return activeId

    setActiveId(resolved.activeId)
    clearMessages()
    return resolved.activeId
  }, [conversationsForList])

  const applyConversationListFilterAndMaybeLoad = useCallback(
    async (loadMessages: (conversationId: string) => Promise<void>) => {
      const prev = optionsRef.current.activeId
      const id = await syncActiveConversationWithListFilter()
      if (
        !shouldReloadMessagesAfterListFilterChange({
          previousActiveId: prev,
          nextActiveId: id,
          displayedMessageCount: optionsRef.current.getMessageCount(),
        })
      ) {
        return
      }
      if (id == null) return
      await loadMessages(id)
    },
    [syncActiveConversationWithListFilter],
  )

  const loadMessagesRef = useRef<((conversationId: string) => Promise<void>) | null>(null)

  /** 对应 Vue `setupConversationListFilterWatch`：登记回调，指纹变化时执行 */
  const setupConversationListFilterWatch = useCallback(
    (loadMessages: (conversationId: string) => Promise<void>) => {
      loadMessagesRef.current = loadMessages
    },
    [],
  )

  // Vue 的 watch 非 immediate：首帧不触发
  const filterWatchMountedRef = useRef(false)
  useEffect(() => {
    if (!filterWatchMountedRef.current) {
      filterWatchMountedRef.current = true
      return
    }
    const loadMessages = loadMessagesRef.current
    if (!loadMessages) return
    void applyConversationListFilterAndMaybeLoad(loadMessages)
  }, [conversationListFilterFingerprint, applyConversationListFilterAndMaybeLoad])

  return {
    conversationLocalPrefs,
    loadConversationLocalPrefs,
    persistConversationPref,
    conversationsForList,
    filteredConversations,
    conversationListFilterFingerprint,
    syncActiveConversationWithListFilter,
    applyConversationListFilterAndMaybeLoad,
    setupConversationListFilterWatch,
  }
}