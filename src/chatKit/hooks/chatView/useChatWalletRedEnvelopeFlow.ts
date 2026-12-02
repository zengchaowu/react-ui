import { createElement, useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import { useImWalletApi } from '@zengchaowu/shared/functions/chat/api/imWallet'
import ChatRedEnvelopeOpenPanel from '../../../components/BsChatRedEnvelopeOpenPanel/BsChatRedEnvelopeOpenPanel'
import ChatRedEnvelopeDetailPanel from '../../../components/BsChatRedEnvelopeDetailPanel/BsChatRedEnvelopeDetailPanel'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../constants/chatDefaultAvatar'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  getAdminImDb,
  imDbApplyIncomingMessage,
  imDbUpsertMessages,
} from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { upsertImMessageInList } from '@zengchaowu/shared/functions/im/imMessageList'
import { parseRedEnvelopeFromExtra } from '@zengchaowu/shared/functions/im/imWalletExtra'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { showMessage } from '../../../utils/appMessage'
import { useChatLayoutViewport } from '../chatLayout/useChatLayoutViewport'
import { walletFlowDialogRootLeadingNav } from '@zengchaowu/shared/constants/chat/walletFlowLeadingNav'
import {
  canViewerClaimRedEnvelope,
  extractViewerRedEnvelopeClaimAmount,
  viewerHasClaimedRedEnvelope,
} from '@zengchaowu/shared/functions/im/imWalletEnvelopeClaim'
import { useChatImText } from '../../../i18n/domains/chatIm'
import { translateCwText } from '../../../i18n'
// 副作用：注册 chatIm 域文案（命令式提示语只能走 translateCwText）
import '../../../i18n/domains/chatIm'
import {
  openChatWalletOverlayDialog,
  resolveWalletLayoutHost,
} from '../../lib/openChatWalletOverlayDialog'

export interface UseChatWalletRedEnvelopeFlowOptions {
  /** 当前会话 id（对应 Vue `activeId.value`） */
  getActiveId: () => string | null
  /** 当前消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  /** 更新消息列表（对应 Vue `messages.value = ...`） */
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  /** 当前会话对象（对应 Vue `currentConversation.value`） */
  getCurrentConversation?: () => ChatConversation | null
  imRowsToChatMessagesWithProfiles: (
    rows: ImMessage[],
    uid: string | null,
  ) => Promise<ChatMessage[]>
  refreshConversationsFromDexie?: () => Promise<void>
  scheduleScrollMessagesToBottom: (force?: boolean) => void
  resolveUserProfile?: (
    userId: string,
  ) => { name: string; avatar?: string } | undefined
  /** 订阅消息列表变化（对应 Vue 对 `messages.value` 的响应式依赖），详情浮层据此刷新 */
  subscribeMessages?: (listener: () => void) => () => void
}

const noopSubscribe = () => () => {}

interface ChatRedEnvelopeDetailHostProps {
  messageId: string
  envelopeNo: string
  senderName: string
  senderAvatar?: string
  senderUserId?: string
  alternateViewerUserIds: string[]
  isViewerSender?: boolean
  fallbackViewerClaimAmount?: number
  isBelowMd: boolean
  layoutHost: 'fullscreen' | 'dialog'
  getMessageById: (messageId: string) => ChatMessage | undefined
  subscribeMessages: (listener: () => void) => () => void
  syncRedEnvelope: (envelopeNo: string) => Promise<void>
  getClaimAmount: (envelopeNo: string) => number | undefined
  resolveUserProfile?: (
    userId: string,
  ) => { name: string; avatar?: string } | undefined
  onBack: () => void
}

/**
 * 红包详情浮层宿主：随消息列表变化刷新红包数据，并在打开 / 数据变化时 sync 一次。
 * 对应 Vue `ChatRedEnvelopeDetailHost`（`defineComponent` 内 `computed` + `watch`）。
 */
function ChatRedEnvelopeDetailHost(props: ChatRedEnvelopeDetailHostProps) {
  const t = useChatImText()
  const { messageId, envelopeNo, alternateViewerUserIds, isBelowMd } = props

  const message = useSyncExternalStore(
    props.subscribeMessages,
    () => props.getMessageById(messageId),
    () => props.getMessageById(messageId),
  )
  const envelope = message?.redEnvelope

  const [syncing, setSyncing] = useState(false)
  const syncingRef = useRef(false)
  const syncRef = useRef(props.syncRedEnvelope)
  syncRef.current = props.syncRedEnvelope

  useEffect(() => {
    if (!envelope || syncingRef.current) return
    let cancelled = false
    syncingRef.current = true
    setSyncing(true)
    void syncRef.current(envelopeNo).catch(() => {
      /* 仍展示本地 cached 数据 */
    }).finally(() => {
      syncingRef.current = false
      if (!cancelled) setSyncing(false)
    })
    return () => {
      cancelled = true
    }
  }, [envelope, envelopeNo])

  if (!envelope) {
    return createElement(
      'div',
      {
        className: [
          'flex h-full min-h-0 w-full items-center justify-center bg-[#2e2e2e] text-[var(--text-color-placeholder)]',
          isBelowMd ? 'min-h-full' : '',
        ].join(' '),
      },
      t('chatIm.redEnvelope.loading'),
    )
  }

  const viewerUserId = getAuthSub() ?? undefined
  const fallbackViewerClaimAmount = extractViewerRedEnvelopeClaimAmount(
    envelope,
    viewerUserId,
    props.fallbackViewerClaimAmount ?? props.getClaimAmount(envelopeNo),
    alternateViewerUserIds,
  )

  return createElement(ChatRedEnvelopeDetailPanel, {
    layoutHost: props.layoutHost,
    leadingNav: walletFlowDialogRootLeadingNav(props.layoutHost),
    senderName: props.senderName,
    senderAvatar: props.senderAvatar,
    senderUserId: props.senderUserId,
    greeting: envelope.greeting,
    totalAmount: envelope.amount,
    currency: envelope.currency,
    packetType: envelope.packet_type,
    packetCount: envelope.packet_count,
    claimedCount: envelope.claimed_count,
    claims: envelope.claims,
    status: envelope.status,
    claimedBy: envelope.claimed_by,
    claimedAt: envelope.claimed_at,
    viewerUserId,
    alternateViewerUserIds,
    isViewerSender: props.isViewerSender,
    fallbackViewerClaimAmount,
    claimsLoading: syncing,
    resolveUserProfile: props.resolveUserProfile,
    onBack: props.onBack,
  })
}

/**
 * 红包：领取 / 合并服务端红包消息 / 详情与开红包浮层。
 * 对应 Vue `useChatWalletRedEnvelopeFlow`；React 侧消息列表通过 getter + setter 读写，
 * 详情浮层用 `subscribeMessages` 订阅变化（Vue 是 `computed` 响应式）。
 */
export function useChatWalletRedEnvelopeFlow(
  options: UseChatWalletRedEnvelopeFlowOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const { isBelowMd } = useChatLayoutViewport()
  const imWalletApi = useImWalletApi()

  const claimingEnvelopeNosRef = useRef<Set<string>>(new Set())
  /** claims 尚未写入消息 extra 时，暂存当前用户领到的金额 */
  const claimAmountCacheRef = useRef<Map<string, number>>(new Map())

  const getClaimAmount = useCallback(
    (envelopeNo: string) => claimAmountCacheRef.current.get(envelopeNo),
    [],
  )

  const rememberViewerClaimAmount = useCallback(
    (envelopeNo: string, amount: number | undefined) => {
      if (amount == null || !Number.isFinite(amount) || amount <= 0) return
      claimAmountCacheRef.current.set(envelopeNo.trim(), Math.round(amount * 100) / 100)
    },
    [],
  )

  const mergeServerWalletMessage = useCallback(
    async (row: ImMessage) => {
      const uid = getAuthSub()
      if (!uid) return
      const current = optionsRef.current
      const db = await getAdminImDb(uid)
      if (db) {
        await imDbUpsertMessages(db, [row])
        await imDbApplyIncomingMessage(db, row, {
          activeConversationId: current.getActiveId(),
          myUserId: uid,
        })
      }
      const mapped = (await current.imRowsToChatMessagesWithProfiles([row], uid))[0]
      if (mapped && current.getActiveId() === row.conversation_id) {
        current.setMessages((prev) => upsertImMessageInList(prev, mapped))
        current.scheduleScrollMessagesToBottom(true)
      }
      await current.refreshConversationsFromDexie?.()
      const parsed = parseRedEnvelopeFromExtra(
        row.extra_data && typeof row.extra_data === 'object'
          ? (row.extra_data as Record<string, unknown>)
          : undefined,
      )
      if (parsed?.envelope_no) {
        rememberViewerClaimAmount(
          parsed.envelope_no,
          extractViewerRedEnvelopeClaimAmount(parsed, uid, undefined, []),
        )
      }
    },
    [rememberViewerClaimAmount],
  )

  const claimRedEnvelope = useCallback(
    async (envelopeNo: string) => {
      const claiming = claimingEnvelopeNosRef.current
      if (claiming.has(envelopeNo)) {
        throw new Error(translateCwText('chatIm.walletFlow.claiming'))
      }
      claiming.add(envelopeNo)
      try {
        const result = await imWalletApi.claimRedEnvelope(envelopeNo)
        await mergeServerWalletMessage(result.message)
        if (result.claimAmount != null) {
          rememberViewerClaimAmount(envelopeNo, result.claimAmount)
        }
        const parsed = parseRedEnvelopeFromExtra(
          result.message.extra_data && typeof result.message.extra_data === 'object'
            ? (result.message.extra_data as Record<string, unknown>)
            : undefined,
        )
        if (parsed?.packet_type === 'lucky') {
          try {
            const synced = await imWalletApi.syncRedEnvelope(envelopeNo)
            await mergeServerWalletMessage(synced.message)
            if (synced.viewerClaimAmount != null) {
              rememberViewerClaimAmount(envelopeNo, synced.viewerClaimAmount)
            }
          } catch {
            /* 详情页打开时会再次 sync */
          }
        }
        return result
      } finally {
        claiming.delete(envelopeNo)
      }
    },
    [imWalletApi, mergeServerWalletMessage, rememberViewerClaimAmount],
  )

  const syncRedEnvelope = useCallback(
    async (envelopeNo: string) => {
      const result = await imWalletApi.syncRedEnvelope(envelopeNo)
      await mergeServerWalletMessage(result.message)
      if (result.viewerClaimAmount != null) {
        rememberViewerClaimAmount(envelopeNo, result.viewerClaimAmount)
      }
    },
    [imWalletApi, mergeServerWalletMessage, rememberViewerClaimAmount],
  )

  const viewerIdAlternates = useCallback((message: ChatMessage): string[] => {
    const ids = new Set<string>()
    const senderId = message.sender.id?.trim()
    if (message.isOwn && senderId) ids.add(senderId)
    return [...ids]
  }, [])

  const openRedEnvelopeDetailOverlay = useCallback(
    (ctx: {
      messageId: string
      envelopeNo: string
      senderName: string
      senderAvatar?: string
      senderUserId?: string
      alternateViewerUserIds?: string[]
      isViewerSender?: boolean
      fallbackViewerClaimAmount?: number
    }) => {
      let closer = () => {}
      const layoutHost = resolveWalletLayoutHost(isBelowMd)

      const open = openChatWalletOverlayDialog({
        isBelowMd,
        host: 'redEnvelopeDetail',
        render: ({ close }) => {
          closer = close
          return createElement(ChatRedEnvelopeDetailHost, {
            messageId: ctx.messageId,
            envelopeNo: ctx.envelopeNo,
            senderName: ctx.senderName,
            senderAvatar: ctx.senderAvatar,
            senderUserId: ctx.senderUserId,
            alternateViewerUserIds: ctx.alternateViewerUserIds ?? [],
            isViewerSender: ctx.isViewerSender,
            fallbackViewerClaimAmount: ctx.fallbackViewerClaimAmount,
            isBelowMd,
            layoutHost,
            getMessageById: (messageId) =>
              optionsRef.current.getMessages().find((m) => m.id === messageId),
            subscribeMessages: optionsRef.current.subscribeMessages ?? noopSubscribe,
            syncRedEnvelope,
            getClaimAmount,
            resolveUserProfile: optionsRef.current.resolveUserProfile,
            onBack: () => closer(),
          })
        },
      })

      closer = open.close
      void open.promise.finally(() => {})
    },
    [getClaimAmount, isBelowMd, syncRedEnvelope],
  )

  const openRedEnvelopeDetailForMessage = useCallback(
    (message: ChatMessage, opts?: { fallbackViewerClaimAmount?: number }) => {
      const env = message.redEnvelope
      if (!env) return
      const viewerUserId = getAuthSub() ?? undefined
      const alternateIds = viewerIdAlternates(message)
      const fallbackViewerClaimAmount = extractViewerRedEnvelopeClaimAmount(
        env,
        viewerUserId,
        opts?.fallbackViewerClaimAmount ?? getClaimAmount(env.envelope_no),
        alternateIds,
      )
      openRedEnvelopeDetailOverlay({
        messageId: message.id,
        envelopeNo: env.envelope_no,
        senderName: message.sender.name,
        senderAvatar: message.sender.avatar || CHAT_DEFAULT_AVATAR_SRC,
        senderUserId: message.sender.id,
        alternateViewerUserIds: alternateIds,
        isViewerSender: message.isOwn,
        fallbackViewerClaimAmount,
      })
    },
    [getClaimAmount, openRedEnvelopeDetailOverlay, viewerIdAlternates],
  )

  const openRedEnvelopeOverlay = useCallback(
    (message: ChatMessage) => {
      const env = message.redEnvelope
      if (!env) return

      const viewerUserId = getAuthSub() ?? undefined
      const alternateIds = viewerIdAlternates(message)

      if (
        viewerHasClaimedRedEnvelope(env, viewerUserId, claimAmountCacheRef.current, alternateIds)
      ) {
        openRedEnvelopeDetailForMessage(message)
        return
      }

      if (!canViewerClaimRedEnvelope(env, viewerUserId, claimAmountCacheRef.current)) {
        openRedEnvelopeDetailForMessage(message)
        return
      }

      void openChatWalletOverlayDialog({
        isBelowMd,
        host: 'redEnvelopeOpen',
        render: ({ close }) =>
          createElement(ChatRedEnvelopeOpenPanel, {
            layoutHost: resolveWalletLayoutHost(isBelowMd),
            senderName: message.sender.name,
            senderAvatar: message.sender.avatar || CHAT_DEFAULT_AVATAR_SRC,
            senderUserId: message.sender.id,
            greeting: env.greeting,
            status: env.status,
            amount: env.amount,
            currency: env.currency,
            packetType: env.packet_type,
            packetCount: env.packet_count,
            claimedCount: env.claimed_count,
            claims: env.claims,
            viewerUserId: getAuthSub() ?? undefined,
            claimedBy: env.claimed_by,
            onClaim: async () => {
              try {
                const result = await claimRedEnvelope(env.envelope_no)
                if (result.claimAmount != null) {
                  return result.claimAmount
                }
                const uid = getAuthSub()?.trim()
                const parsed = parseRedEnvelopeFromExtra(
                  result.message.extra_data && typeof result.message.extra_data === 'object'
                    ? (result.message.extra_data as Record<string, unknown>)
                    : undefined,
                )
                let amount = extractViewerRedEnvelopeClaimAmount(
                  parsed,
                  uid,
                  undefined,
                  alternateIds,
                )
                if (amount == null) {
                  const synced = await imWalletApi.syncRedEnvelope(env.envelope_no)
                  await mergeServerWalletMessage(synced.message)
                  amount =
                    synced.viewerClaimAmount ??
                    extractViewerRedEnvelopeClaimAmount(
                      parseRedEnvelopeFromExtra(synced.message.extra_data),
                      uid,
                      undefined,
                      alternateIds,
                    )
                }
                rememberViewerClaimAmount(env.envelope_no, amount)
                return amount
              } catch (e) {
                showMessage(apiErrorMessageFrom(e), 'error')
                throw e
              }
            },
            onClaimed: (amount?: number) => {
              if (amount != null) {
                rememberViewerClaimAmount(env.envelope_no, amount)
              }
              close()
              openRedEnvelopeDetailForMessage(message, {
                fallbackViewerClaimAmount: amount ?? getClaimAmount(env.envelope_no),
              })
            },
            onViewDetail: () => {
              close()
              openRedEnvelopeDetailForMessage(message, {
                fallbackViewerClaimAmount: getClaimAmount(env.envelope_no),
              })
            },
            onClose: close,
          }),
      })
    },
    [
      claimRedEnvelope,
      getClaimAmount,
      imWalletApi,
      isBelowMd,
      mergeServerWalletMessage,
      openRedEnvelopeDetailForMessage,
      rememberViewerClaimAmount,
      viewerIdAlternates,
    ],
  )

  return {
    claimRedEnvelope,
    mergeServerWalletMessage,
    rememberViewerClaimAmount,
    openRedEnvelopeDetailForMessage,
    openRedEnvelopeOverlay,
  }
}