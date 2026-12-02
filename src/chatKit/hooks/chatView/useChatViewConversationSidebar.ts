import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { showCwContextMenu } from '../../../components/CwContextMenu/showCwContextMenu'
import type { CwContextMenuItem } from '../../../components/CwContextMenu/types'
import { showApiError } from '../../../utils/appMessage'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbDismissConversation,
  imDbPurgeConversationLocalData,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { takePendingChatConversation } from '@zengchaowu/shared/functions/im/imPendingOpenConversation'
import {
  buildConversationDismissConfirmCopy,
  buildConversationSidebarAfterRemovePatch,
  planConversationSidebarSelectState,
  resolveChatConversationFromListById,
  resolveChatConversationIdFromListContextTarget,
} from '@zengchaowu/shared/functions/im/imConversationSidebar'
import { buildImConversationContextMenuItems } from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'
import { showConfirmAfterContextMenu } from '../../lib/showConfirmAfterContextMenu'
import type { ConversationListSetter } from '../../lib/refreshConversationOnlinePresence'

export interface UseChatViewConversationSidebarOptions {
  /** 过滤后的会话列表（对应 Vue `filteredConversations.value`） */
  getFilteredConversations: () => ChatConversation[]
  /** 当前会话列表（对应 Vue `conversations.value`） */
  getConversations: () => ChatConversation[]
  setConversations: ConversationListSetter
  getActiveId: () => string | null
  setActiveId: (conversationId: string | null) => void
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  isBelowMd: boolean
  getMobileChatStack: () => 'list' | 'detail'
  setMobileChatStack: (stack: 'list' | 'detail') => void
  loadMessages: (conversationId: string) => Promise<void>
  refreshConversationsFromDexie: () => Promise<void>
  persistConversationPref: (
    conversationId: string,
    patch: { pinned?: boolean; muted?: boolean },
  ) => Promise<void>
  deleteConversation?: (conversationId: string) => Promise<void>
  /**
   * 窄屏：把当前会话写入路由 query（列表→详情用 push 产生历史，便于系统返回键回到列表）
   */
  syncMobileConversationInRoute?: (
    conversationId: string,
    wasList: boolean,
    forcePush?: boolean,
  ) => void
  /** 桌面端手动点选时清除残留的 ?c=，避免后续同步抢回旧会话 */
  stripConversationIdQuery?: () => void
}

/**
 * 会话列表交互：右键菜单（置顶 / 免打扰 / 移除 / 删除）与点选会话。
 * 对应 Vue `useChatViewConversationSidebar`；Vue 的 Ref 改为 getter / setter。
 */
export function useChatViewConversationSidebar(
  options: UseChatViewConversationSidebarOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const activeContextMenuCloseRef = useRef<(() => void) | null>(null)
  const contextMenuTargetRowRef = useRef<ChatConversation | null>(null)

  const closeConversationContextMenu = useCallback(() => {
    activeContextMenuCloseRef.current?.()
    activeContextMenuCloseRef.current = null
  }, [])

  const removeConversationFromSidebarUi = useCallback(async (cid: string) => {
    const { getConversations, setConversations, getActiveId, setActiveId, getMessages, setMessages, getFilteredConversations, loadMessages, refreshConversationsFromDexie } =
      optionsRef.current
    const activeId = getActiveId()
    const patch = buildConversationSidebarAfterRemovePatch({
      conversations: getConversations(),
      removedId: cid,
      activeId,
      filteredListAfterRemove: getFilteredConversations().filter((x) => x.id !== cid),
    })
    setConversations(() => patch.conversations)
    if (patch.clearMessages) setMessages(() => [])
    if (patch.activeId !== activeId) setActiveId(patch.activeId)
    if (patch.loadMessagesId) void loadMessages(patch.loadMessagesId)
    void refreshConversationsFromDexie()
  }, [])

  const applyConversationDismissFromList = useCallback(
    async (c: ChatConversation) => {
      const db = await getAdminImDb(getAuthSub())
      if (db) {
        try {
          await imDbDismissConversation(db, c.id)
        } catch (e) {
          console.warn('[ChatView] imDbDismissConversation', e)
        }
      }
      await removeConversationFromSidebarUi(c.id)
    },
    [removeConversationFromSidebarUi],
  )

  const onConversationContextMenuSelect = useCallback(
    async (key: string, c: ChatConversation) => {
      const { persistConversationPref, deleteConversation } = optionsRef.current
      if (key === 'pin') {
        await persistConversationPref(c.id, { pinned: true })
        return
      }
      if (key === 'unpin') {
        await persistConversationPref(c.id, { pinned: false })
        return
      }
      if (key === 'mute') {
        await persistConversationPref(c.id, { muted: true })
        return
      }
      if (key === 'unmute') {
        await persistConversationPref(c.id, { muted: false })
        return
      }
      if (key === 'remove') {
        const copy = buildConversationDismissConfirmCopy('remove')
        const confirmResult = await showConfirmAfterContextMenu(copy)
        if (confirmResult !== 'confirm') return
        await applyConversationDismissFromList(c)
        return
      }
      if (key === 'delete') {
        const copy = buildConversationDismissConfirmCopy('delete')
        const confirmResult = await showConfirmAfterContextMenu(copy)
        if (confirmResult !== 'confirm') return
        try {
          await deleteConversation?.(c.id)
        } catch (e) {
          showApiError(e, 'error')
          return
        }
        const db = await getAdminImDb(getAuthSub())
        if (db) {
          try {
            await imDbPurgeConversationLocalData(db, c.id)
          } catch (err) {
            console.warn('[ChatView] imDbPurgeConversationLocalData', err)
          }
        }
        await removeConversationFromSidebarUi(c.id)
      }
    },
    [applyConversationDismissFromList, removeConversationFromSidebarUi],
  )

  const onSharedConversationContextMenuSelect = useCallback(
    (key: string, _item?: CwContextMenuItem) => {
      const c = contextMenuTargetRowRef.current
      if (!c) return
      void onConversationContextMenuSelect(key, c)
    },
    [onConversationContextMenuSelect],
  )

  const onConversationListContextMenu = useCallback(
    (e: MouseEvent) => {
      const { getFilteredConversations } = optionsRef.current
      const idRaw = resolveChatConversationIdFromListContextTarget(e.target)
      if (!idRaw) return
      const c = resolveChatConversationFromListById(getFilteredConversations(), idRaw)
      if (!c) return
      e.preventDefault()
      closeConversationContextMenu()
      contextMenuTargetRowRef.current = c
      const items = buildImConversationContextMenuItems(c, getAuthSub())
      const { close } = showCwContextMenu({
        x: e.clientX,
        y: e.clientY,
        items,
        appearance: 'glass-frosted',
        onSelect: (key) => onSharedConversationContextMenuSelect(key),
        onClose: () => {
          activeContextMenuCloseRef.current = null
        },
      })
      activeContextMenuCloseRef.current = close
    },
    [closeConversationContextMenu, onSharedConversationContextMenuSelect],
  )

  const onConversationSwipeRowAction = useCallback(
    (key: string, c: ChatConversation) => {
      void onConversationContextMenuSelect(key, c)
    },
    [onConversationContextMenuSelect],
  )

  const onSelectConversation = useCallback(async (c: ChatConversation) => {
    const {
      getActiveId,
      setActiveId,
      isBelowMd,
      getMobileChatStack,
      setMobileChatStack,
      setMessages,
      syncMobileConversationInRoute,
      stripConversationIdQuery,
      loadMessages,
    } = optionsRef.current
    const plan = planConversationSidebarSelectState({
      currentActiveId: getActiveId(),
      conversationId: c.id,
      isBelowMd,
      mobileChatStack: getMobileChatStack(),
    })

    void takePendingChatConversation()
    if (!isBelowMd) {
      stripConversationIdQuery?.()
    }

    if (plan.clearMessages) {
      setMessages(() => [])
    }
    setActiveId(plan.nextActiveId)
    if (isBelowMd) setMobileChatStack(plan.mobileStack)

    if (plan.routeSync && syncMobileConversationInRoute) {
      syncMobileConversationInRoute(
        plan.routeSync.conversationId,
        plan.routeSync.wasList,
        plan.routeSync.forcePush,
      )
    }

    if (plan.skipLoadMessages) return

    await loadMessages(c.id)
  }, [])

  return {
    closeConversationContextMenu,
    onConversationListContextMenu,
    onConversationSwipeRowAction,
    onSelectConversation,
  }
}