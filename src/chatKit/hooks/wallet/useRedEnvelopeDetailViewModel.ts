import { useCallback, useMemo } from 'react'
import type {
  ImRedEnvelopeClaim,
  ImRedEnvelopePacketType,
  ImRedEnvelopeStatus,
} from '@zengchaowu/shared/types/im-wallet-message'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { formatImMessageDisplayTime } from '@zengchaowu/shared/functions/im/imMessageDisplayTime'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../constants/chatDefaultAvatar'
import type { RedEnvelopeClaimRow } from '../../../components/BsChatRedEnvelopeDetailPanel/types'
import { useChatImText } from '../../../i18n/domains/chatIm'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'

export type { RedEnvelopeClaimRow }

export interface RedEnvelopeDetailViewModelProps {
  senderName: string
  senderAvatar?: string
  senderUserId?: string
  greeting?: string
  totalAmount: number
  packetType?: ImRedEnvelopePacketType
  packetCount?: number
  claimedCount?: number
  claims?: ImRedEnvelopeClaim[]
  status: ImRedEnvelopeStatus
  claimedBy?: string
  claimedAt?: string
  viewerUserId?: string
  alternateViewerUserIds?: string[]
  isViewerSender?: boolean
  fallbackViewerClaimAmount?: number
  resolveUserProfile?: (userId: string) => { name: string; avatar?: string } | undefined
}

export function useRedEnvelopeDetailViewModel(props: RedEnvelopeDetailViewModelProps) {
  const t = useChatImText()
  const tChat = useCommonChatKitText()
  const {
    senderName,
    senderAvatar,
    senderUserId,
    greeting,
    totalAmount,
    packetType,
    packetCount,
    claimedCount,
    claims,
    status,
    claimedBy,
    claimedAt,
    viewerUserId,
    alternateViewerUserIds,
    isViewerSender,
    fallbackViewerClaimAmount,
    resolveUserProfile,
  } = props

  const isLucky = packetType === 'lucky'

  const greetingText = greeting?.trim() || t('chatIm.redEnvelope.greetingPlaceholder')

  const senderAvatarSrc = senderAvatar?.trim() || CHAT_DEFAULT_AVATAR_SRC

  const senderTitle = t('chatIm.redEnvelope.senderEnvelope', { name: senderName.trim() })

  const viewerIsSender =
    isViewerSender === true ||
    Boolean(
      viewerUserId?.trim() &&
        senderUserId?.trim() &&
        viewerUserId.trim() === senderUserId.trim(),
    )

  const viewerIdentityIds = useMemo(
    () =>
      [
        ...new Set(
          [viewerUserId?.trim(), ...(alternateViewerUserIds ?? [])].filter(
            (id): id is string => Boolean(id),
          ),
        ),
      ],
    [viewerUserId, alternateViewerUserIds],
  )

  const isViewerIdentity = useCallback(
    (userId: string) => viewerIdentityIds.includes(userId.trim()),
    [viewerIdentityIds],
  )

  const resolveProfile = useCallback(
    (userId: string): { name: string; avatar?: string } => {
      const uid = userId.trim()
      const viewerId = viewerUserId?.trim()
      const senderId = senderUserId?.trim()

      if (viewerId && senderId && viewerId === senderId && uid === senderId) {
        return {
          name: senderName.trim() || imMessageShortId(uid),
          ...(senderAvatar?.trim() ? { avatar: senderAvatar.trim() } : {}),
        }
      }

      if (viewerId && isViewerIdentity(uid)) {
        return { name: tChat('commonChatKit.chatProfiles.me') }
      }
      const fromResolver = resolveUserProfile?.(uid)
      if (fromResolver?.name?.trim()) {
        return {
          name: fromResolver.name.trim(),
          ...(fromResolver.avatar?.trim() ? { avatar: fromResolver.avatar.trim() } : {}),
        }
      }
      return { name: imMessageShortId(uid) }
    },
    [
      viewerUserId,
      senderUserId,
      senderName,
      senderAvatar,
      isViewerIdentity,
      resolveUserProfile,
      tChat,
    ],
  )

  const normalizedClaims = useMemo((): ImRedEnvelopeClaim[] => {
    if (claims?.length) return claims
    if (isLucky) {
      const fallbackAmount = fallbackViewerClaimAmount
      const viewerId = viewerUserId?.trim()
      if (
        viewerId &&
        fallbackAmount != null &&
        Number.isFinite(fallbackAmount) &&
        fallbackAmount > 0
      ) {
        return [{ user_id: viewerId, amount: fallbackAmount }]
      }
      return []
    }
    if (claimedBy?.trim() && status === 'claimed') {
      return [
        {
          user_id: claimedBy.trim(),
          amount: totalAmount,
          ...(claimedAt?.trim() ? { claimed_at: claimedAt.trim() } : {}),
        },
      ]
    }
    return []
  }, [
    claims,
    isLucky,
    fallbackViewerClaimAmount,
    viewerUserId,
    claimedBy,
    status,
    totalAmount,
    claimedAt,
  ])

  const claimedTotal = useMemo(
    () => normalizedClaims.reduce((sum, c) => sum + c.amount, 0),
    [normalizedClaims],
  )

  const displayClaimedCount = (() => {
    const fromClaims = normalizedClaims.length
    if (fromClaims > 0) return fromClaims
    return claimedCount ?? 0
  })()

  const isFullyClaimed = (() => {
    if (isLucky) {
      const total = Math.max(1, packetCount ?? 1)
      const claimed = claimedCount ?? displayClaimedCount
      return claimed > 0 && claimed >= total
    }
    return status === 'claimed'
  })()

  const viewerClaimAmount = useMemo(() => {
    for (const id of viewerIdentityIds) {
      const fromClaims = normalizedClaims.find((c) => c.user_id.trim() === id)
      if (fromClaims) return fromClaims.amount
      if (packetType !== 'lucky' && claimedBy?.trim() === id) {
        return totalAmount
      }
    }

    const fallback = fallbackViewerClaimAmount
    if (fallback != null && Number.isFinite(fallback) && fallback > 0) {
      return fallback
    }
    return undefined
  }, [
    viewerIdentityIds,
    normalizedClaims,
    packetType,
    claimedBy,
    totalAmount,
    fallbackViewerClaimAmount,
  ])

  const viewerHasClaimed = viewerClaimAmount != null

  const formattedClaimAmount = (viewerClaimAmount ?? 0).toFixed(2)

  const formattedParts = formattedClaimAmount.split('.')

  const amountInteger = formattedParts[0] ?? '0'

  const amountFraction = formattedParts[1] ? `.${formattedParts[1]}` : '.00'

  const statsText = (() => {
    const total = totalAmount.toFixed(2)
    if (isLucky) {
      const count = packetCount ?? 1
      const claimed = displayClaimedCount
      if (isFullyClaimed) {
        return t('chatIm.redEnvelope.stats.allClaimed', { count })
      }
      if (viewerHasClaimed || !viewerIsSender) {
        return t('chatIm.redEnvelope.stats.claimProgress', { claimed, count })
      }
      return t('chatIm.redEnvelope.stats.luckySummary', {
        count,
        total,
        claimed,
      })
    }
    return isFullyClaimed
      ? t('chatIm.redEnvelope.stats.singleSummaryClaimed', { total })
      : t('chatIm.redEnvelope.stats.singleSummary', { total })
  })()

  const senderHeroStatsText = (() => {
    if (!viewerIsSender || !isLucky || isFullyClaimed || viewerHasClaimed) {
      return ''
    }
    const count = packetCount ?? 1
    const claimed = displayClaimedCount
    const total = totalAmount.toFixed(2)
    const claimedAmount = claimedTotal.toFixed(2)
    return t('chatIm.redEnvelope.stats.senderSummary', {
      claimed,
      count,
      claimedAmount,
      total,
    })
  })()

  const statsBarText = (() => {
    if (
      viewerIsSender &&
      isLucky &&
      !isFullyClaimed &&
      !viewerHasClaimed &&
      displayClaimedCount <= 0
    ) {
      return ''
    }
    return statsText
  })()

  const showRefundHint =
    viewerIsSender && !viewerHasClaimed && !isFullyClaimed && status !== 'expired'

  const claimRows = useMemo((): RedEnvelopeClaimRow[] => {
    const senderId = senderUserId?.trim()
    const rows: RedEnvelopeClaimRow[] = normalizedClaims.map((claim) => {
      const profile = resolveProfile(claim.user_id)
      const claimedAtLabel = formatImMessageDisplayTime(claim.claimed_at)
      return {
        userId: claim.user_id,
        name: profile.name,
        avatar: profile.avatar,
        amount: claim.amount,
        ...(claimedAtLabel ? { claimedAtLabel } : {}),
        isSenderRow: Boolean(senderId && claim.user_id.trim() === senderId),
      }
    })
    rows.sort(
      (a, b) =>
        b.amount - a.amount ||
        (b.claimedAtLabel ?? '').localeCompare(a.claimedAtLabel ?? '', 'zh-CN') ||
        a.name.localeCompare(b.name, 'zh-CN'),
    )
    if (isLucky && isFullyClaimed && rows.length > 0) {
      const maxAmount = rows[0]!.amount
      for (const row of rows) {
        if (row.amount === maxAmount) row.isBestLuck = true
      }
    }
    return rows
  }, [normalizedClaims, resolveProfile, senderUserId, isLucky, isFullyClaimed])

  return {
    isLucky,
    greetingText,
    senderAvatarSrc,
    senderTitle,
    viewerHasClaimed,
    amountInteger,
    amountFraction,
    senderHeroStatsText,
    statsBarText,
    showRefundHint,
    claimRows,
  }
}