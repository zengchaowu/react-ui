import { useCallback, useRef, useState } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage as ImApiMessage } from '@zengchaowu/shared/types/im-api'
import type {
  ImMessage,
  ImMessageListOrder,
  ImMessageListPayload,
} from '@zengchaowu/shared/functions/chat/api/im'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { showApiError, showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import {
  captureMessagesViewportScrollAnchor,
  restoreMessagesViewportScrollAfterPrepend,
} from '../../../hooks/useChatMessagesPanelScroll'
import {
  getAdminImDb,
  imDbClearConversationMessagesLocalExceptOutboundDrafts,
  imDbCountConversationMessages,
  imDbCountHistoryMessages,
  imDbGetRecentMessages,
  imDbLocalOutboundForDisplayedServerIds,
  imDbMarkConversationRead,
  imDbMarkMessagesReadByIds,
  imDbUpsertMessagesFromApi,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import {
  patchChatConversationUnreadCountZero,
  resolveConversationMessagesApiPageDexieAction,
  resolveMessagesHasOlderFromDexieSnapshot,
  shouldRefreshDualOnlineAfterMessagesLoad,
  shouldSkipLoadOlderMessages,
} from '@zengchaowu/shared/functions/im/imConversationMessageSyncUi'
import { resolveConversationMessageLoadFailurePolicy } from '@zengchaowu/shared/functions/im/imConversationMessageLoadFailurePolicy'
import { isNormalizedImConversationActive } from '@zengchaowu/shared/functions/im/alignActiveImConversationSelection'
import {
  estimateInitialMessageLimit,
  IM_MESSAGE_VIEW_MAX_FILL_PASSES,
  isImMessageViewViewportUnderfilled,
  resolveInitialMessagesPageLimitFromLocal,
  resolveLoadOlderMessagesLimit,
} from '@zengchaowu/shared/functions/im/imMessageViewPagination'
import {
  displayedServerMessageIdsFromView,
  filterImMessagesPrependNotInDisplayed,
  mergeImMessagesAfterPrepend,
  resolveLoadOlderBeforeMessageId,
} from '@zengchaowu/shared/functions/im/imMessageList'
import {
  refreshDualConversationOnlinePresence,
  type ConversationListSetter,
} from '../../lib/refreshConversationOnlinePresence'

export interface ChatViewMessageHistoryImApi {
  getMessages: (
    conversationId: string,
    params?: {
      limit?: number
      order?: ImMessageListOrder
      before?: string | null
      offset?: number
    },
  ) => Promise<ImMessageListPayload>
  markConversationMessagesRead: (
    conversationId: string,
    messageIds?: string[],
  ) => Promise<{ markedCount: number }>
}

export interface UseChatViewMessageHistoryLoadOptions {
  imApi: ChatViewMessageHistoryImApi
  /** 当前会话列表（对应 Vue `conversations.value`） */
  getConversations: () => ChatConversation[]
  setConversations: ConversationListSetter
  getActiveId: () => string | null
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  hydrateAndMapMessages: (
    db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  isMultiPartyConversationId: (conversationId: string) => boolean
  ensureConversationMemberProfiles: (conversationId: string, force?: boolean) => Promise<void>
  /** 与 AI 流式侧缓冲衔接，通常为 appendFromSideBufferRef.fn */
  appendFromSideBuffer: (conversationId: string) => void
  getMessagesViewport?: () => HTMLElement | null
}

/** Vue `nextTick` 的等价：等一帧让 setState 提交到 DOM 后再测量视口 */
function waitForNextPaint(): Promise<void> {
  return new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve())
    } else {
      resolve()
    }
  })
}

/**
 * 会话消息历史加载：本地 Hydrate → 服务端分页 → 已读回写 → 上滑加载更早消息。
 * 对应 Vue `useChatViewMessageHistoryLoad`；`messages` / `conversations` 用 getter + setter，
 * `messagesHasOlder` 由本 hook 持有并返回（Vue 侧由页面创建 Ref 传入，等价）。
 */
export function useChatViewMessageHistoryLoad(
  options: UseChatViewMessageHistoryLoadOptions,
) {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [msgLoading, setMsgLoading] = useState(false)
  const [messagesLoadingOlder, setMessagesLoadingOlder] = useState(false)
  const [messagesHasOlder, setMessagesHasOlderState] = useState(false)

  /** 异步流程里要读最新值（setState 不会同步回流） */
  const messagesHasOlderRef = useRef(false)
  const messagesLoadingOlderRef = useRef(false)
  const msgLoadingRef = useRef(false)

  const setMessagesHasOlder = useCallback((value: boolean) => {
    messagesHasOlderRef.current = value
    setMessagesHasOlderState(value)
  }, [])

  const patchMsgLoading = useCallback((value: boolean) => {
    msgLoadingRef.current = value
    setMsgLoading(value)
  }, [])

  const patchMessagesLoadingOlder = useCallback((value: boolean) => {
    messagesLoadingOlderRef.current = value
    setMessagesLoadingOlder(value)
  }, [])

  const isActiveConversationLoad = useCallback((conversationId: string): boolean => {
    return isNormalizedImConversationActive(
      conversationId,
      optionsRef.current.getActiveId(),
      normalizeImConversationId,
    )
  }, [])

  /**
   * 服务端 batch-read 成功后再写 Dexie / 列表未读，避免 POST 失败时本地已清零而服务器仍计未读。
   * @param messageIds 指定要标已读的消息 id；省略时标本会话全部未读（进入会话）
   */
  const applyConversationReadAfterServerAck = useCallback(
    async (
      conversationId: string,
      db: Awaited<ReturnType<typeof getAdminImDb>>,
      messageIds?: string[],
    ): Promise<boolean> => {
      const { imApi, getConversations, setConversations } = optionsRef.current
      const markAll = !messageIds?.length
      try {
        const { markedCount } = await imApi.markConversationMessagesRead(
          conversationId,
          markAll ? undefined : messageIds,
        )
        if (db) {
          if (markAll) {
            await imDbMarkConversationRead(db, conversationId)
          } else if (markedCount > 0) {
            await imDbMarkMessagesReadByIds(db, conversationId, messageIds!)
          }
        }
        if (markAll || markedCount > 0) {
          setConversations(() =>
            patchChatConversationUnreadCountZero(getConversations(), conversationId),
          )
        }
        return true
      } catch (e) {
        console.warn('[ChatView] markConversationMessagesRead', e)
        showMessage(t('commonChatKit.chatView.markReadFailed'), 'warning')
        return false
      }
    },
    [],
  )

  const updateHasOlderFromDexie = useCallback(
    (
      db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
      conversationId: string,
      displayedRows: ImMessage[],
      serverPageFull: boolean,
    ) => {
      const uid = getAuthSub()
      void Promise.all([
        imDbCountHistoryMessages(db, conversationId, uid),
        imDbCountConversationMessages(db, conversationId),
      ]).then(([historyTotal, totalAll]) => {
        if (!isActiveConversationLoad(conversationId)) return
        setMessagesHasOlder(
          resolveMessagesHasOlderFromDexieSnapshot({
            serverPageFull: serverPageFull,
            historyTotal,
            displayedRows: displayedRows as unknown as ImApiMessage[],
            totalAll,
            myUserId: uid,
          }),
        )
      })
    },
    [isActiveConversationLoad, setMessagesHasOlder],
  )

  const loadOlderMessages = useCallback(
    async (conversationId: string, opts?: { fillGap?: boolean }) => {
      const {
        imApi,
        getMessages,
        setMessages,
        hydrateAndMapMessages,
        imRowsToChatMessagesWithProfiles,
        isMultiPartyConversationId,
        ensureConversationMemberProfiles,
        getMessagesViewport,
      } = optionsRef.current
      if (
        shouldSkipLoadOlderMessages({
          loadingOlder: messagesLoadingOlderRef.current,
          hasOlder: messagesHasOlderRef.current,
          isActiveConversation: isActiveConversationLoad(conversationId),
        })
      ) {
        return
      }
      const uid = getAuthSub()
      /** 须在首个 await 前快照：异步期间 refresh 可能改写 messages，导致失败出站丢失 */
      const priorMessages = getMessages()
      patchMessagesLoadingOlder(true)
      try {
        const viewport = getMessagesViewport?.() ?? null
        const limit = resolveLoadOlderMessagesLimit(viewport, priorMessages, opts)
        const beforeId = resolveLoadOlderBeforeMessageId(priorMessages)
        if (!beforeId) {
          setMessagesHasOlder(false)
          return
        }
        const page = await imApi.getMessages(conversationId, {
          limit,
          order: 'desc',
          before: beforeId,
        })
        if (!isActiveConversationLoad(conversationId)) return
        if (page.items.length === 0) {
          setMessagesHasOlder(false)
          return
        }

        const db = await getAdminImDb(uid)
        if (db) {
          await imDbUpsertMessagesFromApi(db, page.items, {
            myUserId: uid,
            conversationId,
          })
        }

        if (isMultiPartyConversationId(conversationId)) {
          await ensureConversationMemberProfiles(conversationId)
        }
        const olderRows = await imRowsToChatMessagesWithProfiles(page.items, uid)
        const prepend = filterImMessagesPrependNotInDisplayed(priorMessages, olderRows)
        if (prepend.length === 0) {
          setMessagesHasOlder(false)
          return
        }
        const scrollAnchor = captureMessagesViewportScrollAnchor(viewport)
        let merged = mergeImMessagesAfterPrepend(priorMessages, prepend)
        if (db && uid) {
          const localRows = await imDbLocalOutboundForDisplayedServerIds(
            db,
            conversationId,
            displayedServerMessageIdsFromView(merged),
            uid,
          )
          if (localRows.length > 0) {
            merged = mergeImMessagesAfterPrepend(
              merged,
              await hydrateAndMapMessages(db, localRows, uid),
            )
          }
        }
        setMessages(() => merged)
        setMessagesHasOlder(page.has_more)
        await waitForNextPaint()
        restoreMessagesViewportScrollAfterPrepend(viewport, scrollAnchor)
        if (db) {
          void imDbGetRecentMessages(db, conversationId, merged.length, {
            myUserId: uid,
          }).then((recent) => {
            updateHasOlderFromDexie(db, conversationId, recent, page.has_more)
          })
        }
      } catch (e) {
        console.warn('[ChatView] loadOlderMessages', e)
        showMessage(t('commonChatKit.chatView.loadEarlierFailed'), 'warning')
      } finally {
        patchMessagesLoadingOlder(false)
      }
    },
    [
      isActiveConversationLoad,
      patchMessagesLoadingOlder,
      setMessagesHasOlder,
      updateHasOlderFromDexie,
    ],
  )

  /** 首屏消息高度不足一屏时自动补拉历史，避免无法触发上滑加载 */
  const fillMessageViewportIfNeeded = useCallback(
    async (conversationId: string) => {
      const { getMessagesViewport } = optionsRef.current
      for (let pass = 0; pass < IM_MESSAGE_VIEW_MAX_FILL_PASSES; pass++) {
        await waitForNextPaint()
        if (!isActiveConversationLoad(conversationId)) return
        if (!messagesHasOlderRef.current || messagesLoadingOlderRef.current) return
        const viewport = getMessagesViewport?.()
        if (!viewport) return
        if (isImMessageViewViewportUnderfilled(viewport)) return
        await loadOlderMessages(conversationId, { fillGap: true })
      }
    },
    [isActiveConversationLoad, loadOlderMessages],
  )

  const loadMessages = useCallback(
    async (conversationId: string) => {
      const {
        imApi,
        getConversations,
        setConversations,
        setMessages,
        hydrateAndMapMessages,
        imRowsToChatMessagesWithProfiles,
        isMultiPartyConversationId,
        ensureConversationMemberProfiles,
        appendFromSideBuffer,
        getMessagesViewport,
      } = optionsRef.current
      const uid = getAuthSub()
      patchMsgLoading(true)
      setMessagesHasOlder(false)

      const pageLimit = estimateInitialMessageLimit(getMessagesViewport?.() ?? null)
      const db = await getAdminImDb(uid)
      let hydratedFromLocal = false
      let resolvedPageLimit = pageLimit
      if (db) {
        try {
          const local = await imDbGetRecentMessages(db, conversationId, pageLimit, {
            myUserId: uid,
          })
          resolvedPageLimit = resolveInitialMessagesPageLimitFromLocal(
            getMessagesViewport?.() ?? null,
            local as unknown as ImApiMessage[],
            pageLimit,
          )
          if (local.length > 0 && isActiveConversationLoad(conversationId)) {
            if (isMultiPartyConversationId(conversationId)) {
              await ensureConversationMemberProfiles(conversationId)
            }
            const hydrated = await hydrateAndMapMessages(db, local, uid)
            setMessages(() => hydrated)
            updateHasOlderFromDexie(db, conversationId, local, false)
            patchMsgLoading(false)
            hydratedFromLocal = true
          }
        } catch (e) {
          console.error('[ChatView] read messages from Dexie', e)
        }
      }

      if (!hydratedFromLocal && isActiveConversationLoad(conversationId)) {
        setMessages(() => [])
      }

      if (!isActiveConversationLoad(conversationId)) {
        patchMsgLoading(false)
        return
      }

      try {
        await applyConversationReadAfterServerAck(conversationId, db)

        const page = await imApi.getMessages(conversationId, {
          limit: resolvedPageLimit,
          order: 'desc',
        })
        if (!isActiveConversationLoad(conversationId)) return
        if (db) {
          const dexieAction = resolveConversationMessagesApiPageDexieAction(page.items.length)
          if (dexieAction === 'upsert') {
            await imDbUpsertMessagesFromApi(db, page.items, {
              myUserId: uid,
              conversationId,
            })
          } else {
            await imDbClearConversationMessagesLocalExceptOutboundDrafts(db, conversationId)
          }
        }
        if (!isActiveConversationLoad(conversationId)) return
        if (db) {
          const recent = await imDbGetRecentMessages(db, conversationId, resolvedPageLimit, {
            myUserId: uid,
          })
          if (isMultiPartyConversationId(conversationId)) {
            await ensureConversationMemberProfiles(conversationId)
          }
          const hydratedRecent = await hydrateAndMapMessages(db, recent, uid)
          setMessages(() => hydratedRecent)
          updateHasOlderFromDexie(db, conversationId, recent, page.has_more)
        } else {
          setMessagesHasOlder(page.has_more)
          if (isMultiPartyConversationId(conversationId)) {
            await ensureConversationMemberProfiles(conversationId)
          }
          const mappedItems = await imRowsToChatMessagesWithProfiles(page.items, uid)
          setMessages(() => mappedItems)
        }
      } catch (e) {
        if (!isActiveConversationLoad(conversationId)) return
        const policy = resolveConversationMessageLoadFailurePolicy(optionsRef.current.getMessages().length)
        if (policy === 'clear_messages') {
          showApiError(e, 'error')
          setMessages(() => [])
        } else {
          showMessage(t('commonChatKit.chatView.messagesOffline'), 'warning')
        }
      } finally {
        patchMsgLoading(false)
        if (isActiveConversationLoad(conversationId)) {
          appendFromSideBuffer(conversationId)
          void fillMessageViewportIfNeeded(conversationId)
          if (shouldRefreshDualOnlineAfterMessagesLoad(isMultiPartyConversationId(conversationId))) {
            void refreshDualConversationOnlinePresence(
              conversationId,
              getConversations(),
              setConversations,
            )
          }
        }
      }
    },
    [
      applyConversationReadAfterServerAck,
      fillMessageViewportIfNeeded,
      isActiveConversationLoad,
      patchMsgLoading,
      setMessagesHasOlder,
      updateHasOlderFromDexie,
    ],
  )

  return {
    msgLoading,
    messagesLoadingOlder,
    messagesHasOlder,
    setMessagesHasOlder,
    loadOlderMessages,
    loadMessages,
    applyConversationReadAfterServerAck,
  }
}