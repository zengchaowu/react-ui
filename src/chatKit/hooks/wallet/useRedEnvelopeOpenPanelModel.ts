import { useMemo, useState } from 'react'
import type {
  ImRedEnvelopeClaim,
  ImRedEnvelopePacketType,
  ImRedEnvelopeStatus,
} from '@zengchaowu/shared/types/im-wallet-message'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../constants/chatDefaultAvatar'
import { useChatImText } from '../../../i18n/domains/chatIm'

export interface RedEnvelopeOpenPanelModelProps {
  senderAvatar?: string
  greeting?: string
  status: ImRedEnvelopeStatus
  amount: number
  currency?: string
  packetType?: ImRedEnvelopePacketType
  packetCount?: number
  claimedCount?: number
  claims?: ImRedEnvelopeClaim[]
  viewerUserId?: string
  senderUserId?: string
  claimedBy?: string
  onClaim: () => Promise<number | undefined>
}

/** 对应 Vue `emit('viewDetail')` / `emit('claimed', amount)` */
export interface RedEnvelopeOpenPanelModelEmits {
  viewDetail: () => void
  claimed: (amount?: number) => void
}

type RedEnvelopeOpenPhase = 'open' | 'result' | 'idle'

export function useRedEnvelopeOpenPanelModel(
  props: RedEnvelopeOpenPanelModelProps,
  emits: RedEnvelopeOpenPanelModelEmits,
) {
  const t = useChatImText()
  const {
    senderAvatar,
    greeting,
    status,
    amount,
    currency,
    packetType,
    packetCount,
    claimedCount,
    claims,
    viewerUserId,
    senderUserId,
    claimedBy,
    onClaim,
  } = props

  function resolveInitialPhase(): RedEnvelopeOpenPhase {
    const uid = viewerUserId?.trim()
    const senderId = senderUserId?.trim()
    const candidateIds = [uid, senderId].filter((id): id is string => Boolean(id?.trim()))
    const alreadyClaimed = candidateIds.some(
      (id) =>
        claims?.some((c) => c.user_id.trim() === id) ||
        (packetType !== 'lucky' && claimedBy?.trim() === id),
    )
    if (status === 'expired') return 'idle'
    if (alreadyClaimed) return 'result'
    if (packetType === 'lucky') {
      const total = packetCount ?? 1
      const claimed = claimedCount ?? 0
      return claimed < total ? 'open' : 'idle'
    }
    return status === 'pending' ? 'open' : 'idle'
  }

  const [claiming, setClaiming] = useState(false)
  const [spinning, setSpinning] = useState(false)
  const [locallyClaimedAmount, setLocallyClaimedAmount] = useState<number | null>(null)
  const [phase, setPhase] = useState<RedEnvelopeOpenPhase>(() => resolveInitialPhase())

  const isLucky = packetType === 'lucky'

  const viewerClaim = useMemo(() => {
    const uid = viewerUserId?.trim()
    const senderId = senderUserId?.trim()
    const candidateIds = [...new Set([uid, senderId].filter((id): id is string => Boolean(id?.trim())))]

    for (const id of candidateIds) {
      const fromClaims = claims?.find((c) => c.user_id.trim() === id)
      if (fromClaims) return fromClaims
      if (packetType !== 'lucky' && claimedBy?.trim() === id) {
        return { user_id: id, amount }
      }
    }
    return undefined
  }, [viewerUserId, senderUserId, claims, packetType, claimedBy, amount])

  const viewerHasClaimed = locallyClaimedAmount != null || !!viewerClaim

  const remainingCount = (() => {
    if (!isLucky) return status === 'pending' ? 1 : 0
    const total = packetCount ?? 1
    const claimed = claimedCount ?? 0
    return Math.max(0, total - claimed)
  })()

  const canClaim = (() => {
    if (status === 'expired') return false
    if (viewerHasClaimed) return false
    if (isLucky) return remainingCount > 0
    return status === 'pending'
  })()

  const avatarSrc = senderAvatar?.trim() || CHAT_DEFAULT_AVATAR_SRC

  const greetingText = greeting?.trim() || t('chatIm.redEnvelope.greetingPlaceholder')

  const amountLabel = (() => {
    const cur = currency?.trim() || 'CNY'
    const sym = cur === 'CNY' ? '¥' : `${cur} `
    const claimAmount = locallyClaimedAmount ?? viewerClaim?.amount ?? amount
    return `${sym}${claimAmount.toFixed(2)}`
  })()

  const showOpenButton = phase === 'open' && canClaim && status !== 'expired'

  const showResultAmount =
    phase === 'result' && (locallyClaimedAmount != null || viewerClaim != null)

  const centerTitle = showResultAmount ? amountLabel : greetingText

  const centerTitleClass = showResultAmount
    ? 'chat-red-envelope-open__amount'
    : 'chat-red-envelope-open__greeting'

  const showDetailLink = viewerHasClaimed

  const detailLinkText = isLucky
    ? t('chatIm.redEnvelope.viewLuckDetail')
    : t('chatIm.redEnvelope.viewDetail')

  const isFullyClaimed = (() => {
    if (isLucky) {
      const total = Math.max(1, packetCount ?? 1)
      const claimed = claimedCount ?? 0
      return claimed > 0 && claimed >= total
    }
    return status === 'claimed'
  })()

  const footerHint = (() => {
    if (status === 'expired') {
      return viewerHasClaimed
        ? t('chatIm.redEnvelope.deposited')
        : t('chatIm.redEnvelope.expiredHint')
    }
    if (showResultAmount) return t('chatIm.redEnvelope.deposited')
    if (isFullyClaimed && !viewerHasClaimed) {
      return t('chatIm.redEnvelope.claimedOut')
    }
    if (!isLucky && status === 'claimed' && !viewerHasClaimed) {
      return t('chatIm.redEnvelope.alreadyClaimed')
    }
    return ''
  })()

  function onViewDetailClick() {
    if (!showDetailLink) return
    emits.viewDetail()
  }

  async function onOpenClick() {
    if (!showOpenButton || claiming) return
    setClaiming(true)
    setSpinning(true)
    try {
      const claimedAmount = await onClaim()
      if (claimedAmount != null) {
        setLocallyClaimedAmount(claimedAmount)
      }
      setPhase('result')
      emits.claimed(claimedAmount ?? undefined)
    } finally {
      setClaiming(false)
      setSpinning(false)
    }
  }

  return {
    claiming,
    spinning,
    avatarSrc,
    centerTitle,
    centerTitleClass,
    showOpenButton,
    showResultAmount,
    showDetailLink,
    detailLinkText,
    footerHint,
    onViewDetailClick,
    onOpenClick,
  }
}