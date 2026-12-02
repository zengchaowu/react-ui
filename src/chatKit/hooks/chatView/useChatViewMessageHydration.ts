import { useCallback, useRef, useState } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import type { ImMessage as ImApiMessage } from '@zengchaowu/shared/types/im-api'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbCountConversationMessages,
  imDbCountHistoryMessages,
  imDbGetByClientMessageId,
  imDbGetRecentMessages,
  imDbGetUserProfilesBulk,
  imDbHydrateLocalMediaInMessages,
  imDbUpsertProfilesFromMemberProfileRows,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { imConversationIdsEqual } from '@zengchaowu/shared/functions/im/imConversationId'
import { countHistoryMessagesInRows } from '@zengchaowu/shared/functions/im/imOutboundPatch'
import { computeConversationMessagesHasOlder } from '@zengchaowu/shared/functions/im/computeConversationMessagesHasOlder'
import {
  mergeImMessagesPreservingLocalOutbound,
  upsertImMessageInList,
} from '@zengchaowu/shared/functions/im/imMessageList'
import { resolveRecentMessageRefreshLimit } from '@zengchaowu/shared/functions/im/imMessageViewPagination'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'
import { imRowsToChatMessages } from '@zengchaowu/shared/functions/im/imMessageToChatMessage'
import type { ImMentionLabelResolver } from '@zengchaowu/shared/functions/im/imQuotePreview'
import { collectImMessageRelatedUserIds } from '@zengchaowu/shared/functions/im/collectImMessageRelatedUserIds'
import {
  shouldEnsureConversationMemberProfiles,
  shouldRefetchMemberProfilesForMissingSenders,
} from '@zengchaowu/shared/functions/im/imMemberProfileEnsurePolicy'
import {
  buildImSenderProfileMapFromUserProfileRecords,
  createImMentionLabelResolverFromProfileMap,
  findSenderIdsMissingFromProfileSources,
  mergeImKnownUserProfileEntries,
  mergeImSenderProfileMapWithMemberCache,
  memberProfileApiRowsToMap,
  type ImSenderProfileLite,
} from '@zengchaowu/shared/functions/im/imSenderProfileMap'

export type ChatViewMessageHydrationImApi = Pick<
  ReturnType<typeof import('@zengchaowu/shared/functions/chat/api/im').useImApi>,
  'getConversationMemberProfiles'
>

/** AI 流式侧缓冲写入入口（对应 Vue `appendFromSideBufferRef.fn`） */
export interface AppendFromSideBufferRef {
  fn: ((conversationId: string) => void) | null
}

export interface UseChatViewMessageHydrationOptions {
  /** 当前会话列表（对应 Vue `conversations.value`） */
  getConversations: () => ChatConversation[]
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  /** 更新消息列表（对应 Vue `messages.value = ...`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  /** 当前会话 id（对应 Vue `activeId.value`） */
  getActiveId: () => string | null
  imApi: ChatViewMessageHydrationImApi
  localMediaPreviewUrls: Map<string, string>
  appendFromSideBuffer: AppendFromSideBufferRef
  getMessagesViewport?: () => HTMLElement | null
  getMessagesHasOlder?: () => boolean
  setMessagesHasOlder?: (value: boolean) => void
}

/**
 * 消息 hydrate 与会话成员资料缓存：Dexie 媒体本地化、发送者资料合并、@ 提及解析。
 * 对应 Vue `useChatViewMessageHydration`；Vue 的 Ref 改为 getter / setter，
 * 两个「缓存版本号」Ref 改为 React state（触发重渲染）。
 */
export function useChatViewMessageHydration(options: UseChatViewMessageHydrationOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const conversationMemberProfileCache = useRef(
    new Map<string, Map<string, { name: string; avatar?: string }>>(),
  ).current
  const [conversationMemberProfileCacheTick, setConversationMemberProfileCacheTick] = useState(0)
  const ensureMemberProfilesInFlight = useRef(new Map<string, Promise<void>>()).current

  /** 本会话已解析过的用户资料（imDb + 成员列表），供 @ tooltip 头像回退 */
  const knownUserProfileCache = useRef(
    new Map<string, { name: string; avatar?: string }>(),
  ).current
  const [knownUserProfileCacheTick, setKnownUserProfileCacheTick] = useState(0)

  const mergeKnownUserProfiles = useCallback(
    (entries: Iterable<[string, { name: string; avatar?: string }]>) => {
      if (mergeImKnownUserProfileEntries(knownUserProfileCache, entries)) {
        setKnownUserProfileCacheTick((v) => v + 1)
      }
    },
    [knownUserProfileCache],
  )

  const isMultiPartyConversationId = useCallback(
    (conversationId: string): boolean => {
      const id = conversationId.trim()
      if (!id) return false
      const c = optionsRef.current.getConversations().find((x) => x.id === id)
      return chatConversationIsMultiParty(c)
    },
    [],
  )

  const ensureConversationMemberProfiles = useCallback(
    async (conversationId: string, force = false): Promise<void> => {
      const cid = conversationId.trim()
      if (
        !shouldEnsureConversationMemberProfiles({
          conversationId: cid,
          isMultiParty: isMultiPartyConversationId(cid),
          hasCachedProfiles: conversationMemberProfileCache.has(cid),
          force,
        })
      ) {
        return
      }

      const inflight = ensureMemberProfilesInFlight.get(cid)
      if (!force && inflight) {
        await inflight
        return
      }

      const task = (async () => {
        try {
          const rows = await optionsRef.current.imApi.getConversationMemberProfiles(
            cid,
            force ? { bypassCache: true } : undefined,
          )
          const uid = getAuthSub()
          const db = await getAdminImDb(uid)
          if (db && rows.length > 0) {
            await imDbUpsertProfilesFromMemberProfileRows(db, rows)
          }
          const m = memberProfileApiRowsToMap(rows)
          conversationMemberProfileCache.set(cid, m)
          setConversationMemberProfileCacheTick((v) => v + 1)
          mergeKnownUserProfiles(m)
        } catch {
          // ignore：仅影响成员头像昵称展示，失败则回退为短 id
        }
      })()

      ensureMemberProfilesInFlight.set(cid, task)
      try {
        await task
      } finally {
        if (ensureMemberProfilesInFlight.get(cid) === task) {
          ensureMemberProfilesInFlight.delete(cid)
        }
      }
    },
    [
      conversationMemberProfileCache,
      ensureMemberProfilesInFlight,
      isMultiPartyConversationId,
      mergeKnownUserProfiles,
    ],
  )

  type SenderProfileLite = ImSenderProfileLite

  const buildSenderProfileMapForMessages = useCallback(
    async (
      db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
      rows: ImMessage[],
    ): Promise<Map<string, SenderProfileLite>> => {
      const senderIds = collectImMessageRelatedUserIds(rows as unknown as ImApiMessage[])
      if (senderIds.length === 0) return new Map()

      const fromDb = await imDbGetUserProfilesBulk(db, senderIds)
      const profileMap = buildImSenderProfileMapFromUserProfileRecords(senderIds, fromDb)

      const cid = String(rows[0]?.conversation_id ?? '').trim()
      if (cid && isMultiPartyConversationId(cid)) {
        let g = conversationMemberProfileCache.get(cid)

        const missingInCache = findSenderIdsMissingFromProfileSources(senderIds, profileMap, g)
        if (shouldRefetchMemberProfilesForMissingSenders(missingInCache.length)) {
          await ensureConversationMemberProfiles(cid, true)
          g = conversationMemberProfileCache.get(cid)
        }

        mergeImSenderProfileMapWithMemberCache(profileMap, g)
      }
      mergeKnownUserProfiles(profileMap)
      return profileMap
    },
    [conversationMemberProfileCache, ensureConversationMemberProfiles, isMultiPartyConversationId, mergeKnownUserProfiles],
  )

  const mentionLabelResolverForConversation = useCallback(
    (conversationId: string | undefined): ImMentionLabelResolver | undefined => {
      const cid = conversationId?.trim()
      if (!cid) return undefined
      return createImMentionLabelResolverFromProfileMap(conversationMemberProfileCache.get(cid))
    },
    [conversationMemberProfileCache],
  )

  const imRowsToChatMessagesWithProfiles = useCallback(
    async (rows: ImMessage[], uid: string | null): Promise<ChatMessage[]> => {
      if (rows.length === 0) return []
      const db = await getAdminImDb(uid)
      if (!db) {
        return imRowsToChatMessages(
          rows as unknown as ImApiMessage[],
          uid,
          undefined,
          mentionLabelResolverForConversation(rows[0]?.conversation_id),
        )
      }
      const profileMap = await buildSenderProfileMapForMessages(db, rows)
      return imRowsToChatMessages(
        rows as unknown as ImApiMessage[],
        uid,
        profileMap,
        mentionLabelResolverForConversation(rows[0]?.conversation_id),
      )
    },
    [buildSenderProfileMapForMessages, mentionLabelResolverForConversation],
  )

  const hydrateAndMapMessages = useCallback(
    async (
      db: NonNullable<Awaited<ReturnType<typeof getAdminImDb>>>,
      rows: ImMessage[],
      uid: string | null,
    ): Promise<ChatMessage[]> => {
      const hydrated = await imDbHydrateLocalMediaInMessages(
        db,
        rows,
        optionsRef.current.localMediaPreviewUrls,
      )
      const profileMap = await buildSenderProfileMapForMessages(db, hydrated)
      return imRowsToChatMessages(
        hydrated as unknown as ImApiMessage[],
        uid,
        profileMap,
        mentionLabelResolverForConversation(hydrated[0]?.conversation_id),
      )
    },
    [buildSenderProfileMapForMessages, mentionLabelResolverForConversation],
  )

  const refreshConversationMessages = useCallback(
    async (conversationId: string | null) => {
      const current = optionsRef.current
      if (!conversationId) return
      if (!imConversationIdsEqual(conversationId, current.getActiveId())) return
      await ensureConversationMemberProfiles(conversationId)
      const uid = getAuthSub()
      const db = await getAdminImDb(uid)
      if (!db) return
      const priorDisplayed = current.getMessages()
      const pageLimit = resolveRecentMessageRefreshLimit(
        current.getMessagesViewport?.() ?? null,
        priorDisplayed,
      )
      const rows = await imDbGetRecentMessages(db, conversationId, pageLimit, {
        myUserId: uid,
      })
      const hydrated = await hydrateAndMapMessages(db, rows, uid)
      current.setMessages(() => mergeImMessagesPreservingLocalOutbound(priorDisplayed, hydrated))
      if (current.setMessagesHasOlder) {
        const [historyTotal, totalAll] = await Promise.all([
          imDbCountHistoryMessages(db, conversationId, uid),
          imDbCountConversationMessages(db, conversationId),
        ])
        current.setMessagesHasOlder(
          computeConversationMessagesHasOlder({
            historyTotal,
            historyDisplayed: countHistoryMessagesInRows(
              rows as unknown as ImApiMessage[],
              uid,
            ),
            totalAll,
            windowRowCount: rows.length,
          }),
        )
      }
      current.appendFromSideBuffer.fn?.(conversationId)
    },
    [ensureConversationMemberProfiles, hydrateAndMapMessages],
  )

  const patchActiveConversationMessageFromImRow = useCallback(
    async (conversationId: string, row: ImMessage) => {
      const current = optionsRef.current
      if (!imConversationIdsEqual(conversationId, current.getActiveId())) return
      const uid = getAuthSub()
      const db = await getAdminImDb(uid)
      if (!db || !uid) return
      const mapped = (await hydrateAndMapMessages(db, [row], uid))[0]
      if (!mapped) return
      current.setMessages((prev) => upsertImMessageInList(prev, mapped))
      current.appendFromSideBuffer.fn?.(conversationId)
    },
    [hydrateAndMapMessages],
  )

  const patchActiveConversationMessageByClientId = useCallback(
    async (conversationId: string, clientMessageId: string) => {
      const cmid = clientMessageId.trim()
      if (!cmid) return
      const current = optionsRef.current
      if (!imConversationIdsEqual(conversationId, current.getActiveId())) return
      const uid = getAuthSub()
      const db = await getAdminImDb(uid)
      if (!db || !uid) return
      const row = await imDbGetByClientMessageId(db, conversationId, cmid)
      if (!row) return
      await patchActiveConversationMessageFromImRow(conversationId, row)
    },
    [patchActiveConversationMessageFromImRow],
  )

  return {
    conversationMemberProfileCache,
    conversationMemberProfileCacheTick,
    knownUserProfileCache,
    knownUserProfileCacheTick,
    isMultiPartyConversationId,
    ensureConversationMemberProfiles,
    imRowsToChatMessagesWithProfiles,
    hydrateAndMapMessages,
    refreshConversationMessages,
    patchActiveConversationMessageFromImRow,
    patchActiveConversationMessageByClientId,
  }
}