import { useCallback, useRef, useState } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import type { ImConversation as ImApiConversation } from '@zengchaowu/shared/types/im-api'
import type { ImConversation } from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { getAuthToken } from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import { showApiError, showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import {
  getAdminImDb,
  imDbClearConversationDismiss,
  imDbFilterDismissedConversations,
  imDbGetAllConversationsForViewer,
  imDbReadMergedConversationsAfterUpsert,
  imDbRestoreDismissedConversationsIfActivityAfterDismiss,
  imDbUpsertConversations,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import {
  imConversationIdsEqual,
  normalizeImConversationId,
} from '@zengchaowu/shared/functions/im/imConversationId'
import {
  alignActiveImConversationSelection,
} from '@zengchaowu/shared/functions/im/alignActiveImConversationSelection'
import { buildConversationListAssemblyOpts as buildConversationListAssemblyOptsFromState } from '@zengchaowu/shared/functions/im/buildConversationListAssemblyOpts'
import {
  readConversationIdFromRouteQuery,
  stripConversationIdRouteQuery,
} from '@zengchaowu/shared/functions/im/imConversationRouteQuery'
import {
  getPendingChatConversation,
  takePendingChatConversation,
} from '@zengchaowu/shared/functions/im/imPendingOpenConversation'
import {
  assembleConversationListFromDexie,
  type AssembleConversationListFromDexieOpts,
} from '@zengchaowu/shared/functions/chat/lib/assembleConversationListFromDexie'
import type { RouteQueryRecord } from '@zengchaowu/shared/functions/router/readRouteQuery'
import { imToChatConversation } from '../../lib/chatConversationListUi'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../constants/chatDefaultAvatar'
import {
  replaceConversationsPreservingDualOnline,
  type ConversationListSetter,
} from '../../lib/refreshConversationOnlinePresence'
import {
  resolveConversationSyncFailurePolicy,
  resolveDismissClearForMissingActiveConversation,
} from '@zengchaowu/shared/functions/im/imConversationSyncFailurePolicy'

export interface ChatViewConversationListSyncImApi {
  getConversations: (params?: { limit?: number; offset?: number }) => Promise<ImConversation[]>
}

export interface UseChatViewConversationListSyncOptions {
  imApi: ChatViewConversationListSyncImApi
  /** 当前路由 query（对应 Vue `route.query`，按调用时读取） */
  getRouteQuery: () => RouteQueryRecord
  /** 当前路由 path（`replace` 时保留） */
  getRoutePath: () => string
  replaceRoute: (location: { path: string; query: RouteQueryRecord }) => void | Promise<void>
  /** 当前会话列表（对应 Vue `conversations.value`） */
  getConversations: () => ChatConversation[]
  setConversations: ConversationListSetter
  getActiveId: () => string | null
  setActiveId: (conversationId: string | null) => void
  /** 清空当前消息列表（对应 Vue `messages.value = []`） */
  clearMessages: () => void
  isBelowMd: boolean
  getMobileChatStack: () => 'list' | 'detail'
  setMobileChatStack: (stack: 'list' | 'detail') => void
  loadConversationLocalPrefs: () => Promise<void>
  getComposerDraftByConversation?: () => ReadonlyMap<string, string> | undefined
}

/**
 * 会话列表同步：Dexie 缓存回读、服务端拉取、路由 `?c=` 清理与活跃会话对齐。
 * 对应 Vue `useChatViewConversationListSync`；Vue 的 `route` / `router` 改为注入，
 * `conversations` / `activeId` / `messages` 改为 getter + setter。
 */
export function useChatViewConversationListSync(
  options: UseChatViewConversationListSyncOptions,
) {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 首屏为 true，避免会话尚未拉取时列表误展示空状态 */
  const [listLoading, setListLoading] = useState(true)

  const syncConversationsInFlightRef = useRef<Promise<void> | null>(null)

  const buildConversationListAssemblyOpts =
    useCallback((): AssembleConversationListFromDexieOpts => {
      const {
        getComposerDraftByConversation,
        getActiveId,
        isBelowMd,
        getMobileChatStack,
      } = optionsRef.current
      return {
        ...buildConversationListAssemblyOptsFromState({
          composerDraftByConversation: getComposerDraftByConversation?.(),
          activeId: getActiveId(),
          isBelowMd,
          mobileChatStack: getMobileChatStack(),
        }),
        defaultAvatarSrc: CHAT_DEFAULT_AVATAR_SRC,
      }
    }, [])

  const stripConversationIdQuery = useCallback(() => {
    const { getRouteQuery, getRoutePath, replaceRoute } = optionsRef.current
    const query = getRouteQuery()
    if (query.c == null) return
    const nextQ = stripConversationIdRouteQuery(query)
    void replaceRoute({ path: getRoutePath(), query: nextQ as RouteQueryRecord })
  }, [])

  const applyAlignActiveConversationResult = useCallback(
    (result: ReturnType<typeof alignActiveImConversationSelection>) => {
      const { clearMessages, setActiveId, isBelowMd, setMobileChatStack } = optionsRef.current
      if (result.consumePending) void takePendingChatConversation()
      if (result.stripConversationQuery) stripConversationIdQuery()
      if (result.clearMessages) clearMessages()
      setActiveId(result.activeId)
      if (result.mobileStack !== 'unchanged' && isBelowMd) {
        setMobileChatStack(result.mobileStack)
      }
    },
    [stripConversationIdQuery],
  )

  /**
   * 同步列表后对齐当前选中会话。
   * - pending：一次性跳入（其它模块 / 进页前 navigate），消费后不再覆盖手动选中
   * - query ?c=：仅在没有有效选中时用于首屏/刷新深链；桌面手动点选后勿被旧 query 抢回
   */
  const alignActiveConversationFromRaw = useCallback(
    (raw: ImConversation[]) => {
      const { getActiveId, getRouteQuery, isBelowMd } = optionsRef.current
      applyAlignActiveConversationResult(
        alignActiveImConversationSelection({
          conversations: raw,
          currentActiveId: getActiveId(),
          pendingConversationId: getPendingChatConversation(),
          queryConversationId: readConversationIdFromRouteQuery(getRouteQuery()),
          isNarrowLayout: isBelowMd,
          normalizeConversationId: normalizeImConversationId,
        }),
      )
    },
    [applyAlignActiveConversationResult],
  )

  const refreshConversationsFromDexie = useCallback(async (): Promise<void> => {
    const {
      getConversations,
      setConversations,
      loadConversationLocalPrefs,
      getActiveId,
    } = optionsRef.current
    const uid = getAuthSub()
    setListLoading(getConversations().length === 0)
    const db = await getAdminImDb(uid)
    if (!db) {
      setListLoading(false)
      return
    }
    try {
      await loadConversationLocalPrefs()
      let cached = await imDbGetAllConversationsForViewer(db, uid)
      const dismissClearId = resolveDismissClearForMissingActiveConversation({
        activeConversationId: getActiveId(),
        normalizeConversationId: normalizeImConversationId,
        cachedConversations: cached,
        idsEqual: imConversationIdsEqual,
      })
      if (dismissClearId) {
        await imDbClearConversationDismiss(db, dismissClearId)
        cached = await imDbGetAllConversationsForViewer(db, uid)
      }
      replaceConversationsPreservingDualOnline(
        await assembleConversationListFromDexie(
          db,
          cached,
          uid,
          buildConversationListAssemblyOpts(),
        ),
        setConversations,
      )
      alignActiveConversationFromRaw(cached)
    } catch (e) {
      console.error('[ChatView] refreshConversationsFromDexie', e)
    } finally {
      setListLoading(false)
    }
  }, [alignActiveConversationFromRaw, buildConversationListAssemblyOpts])

  const doSyncConversationsFromServer = useCallback(async (): Promise<void> => {
    const {
      imApi,
      getConversations,
      setConversations,
      loadConversationLocalPrefs,
      setActiveId,
      clearMessages,
    } = optionsRef.current
    const uid = getAuthSub()
    if (!getAuthToken()) {
      setListLoading(false)
      return
    }
    setListLoading(getConversations().length === 0)
    await loadConversationLocalPrefs()

    const db = await getAdminImDb(uid)
    if (db) {
      try {
        const cached = await imDbGetAllConversationsForViewer(db, uid)
        if (cached.length > 0) {
          replaceConversationsPreservingDualOnline(
            await assembleConversationListFromDexie(
              db,
              cached,
              uid,
              buildConversationListAssemblyOpts(),
            ),
            setConversations,
          )
          alignActiveConversationFromRaw(cached)
          setListLoading(false)
        }
      } catch (e) {
        console.error('[ChatView] read conversations from Dexie', e)
      }
    }

    try {
      const raw = await imApi.getConversations({ limit: 50, offset: 0 })
      if (db && raw.length > 0) {
        await imDbUpsertConversations(db, raw)
        await imDbRestoreDismissedConversationsIfActivityAfterDismiss(db, raw)
      }
      const mergedRows =
        db && raw.length > 0 ? await imDbReadMergedConversationsAfterUpsert(db, raw) : raw
      const forUiVisible = db
        ? await imDbFilterDismissedConversations(db, mergedRows)
        : mergedRows
      replaceConversationsPreservingDualOnline(
        db && uid
          ? await assembleConversationListFromDexie(
              db,
              forUiVisible,
              uid,
              buildConversationListAssemblyOpts(),
            )
          : forUiVisible.map((c) => imToChatConversation(c as unknown as ImApiConversation, uid)),
        setConversations,
      )
      alignActiveConversationFromRaw(forUiVisible)
    } catch (e) {
      const policy = resolveConversationSyncFailurePolicy(getConversations().length)
      if (policy === 'clear_all') {
        showApiError(e, 'error')
        setConversations(() => [])
        setActiveId(null)
        clearMessages()
      } else {
        showMessage(t('commonChatKit.chatView.conversationListOffline'), 'warning')
      }
    } finally {
      setListLoading(false)
    }
  }, [alignActiveConversationFromRaw, buildConversationListAssemblyOpts])

  const syncConversationsFromServer = useCallback(async (): Promise<void> => {
    if (syncConversationsInFlightRef.current) return syncConversationsInFlightRef.current
    syncConversationsInFlightRef.current = doSyncConversationsFromServer().finally(() => {
      syncConversationsInFlightRef.current = null
    })
    return syncConversationsInFlightRef.current
  }, [doSyncConversationsFromServer])

  return {
    listLoading,
    alignActiveConversationFromRaw,
    refreshConversationsFromDexie,
    syncConversationsFromServer,
    stripConversationIdQuery,
    buildConversationListAssemblyOpts,
  }
}