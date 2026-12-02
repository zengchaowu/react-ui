import type {
  ImRedEnvelopeClaim,
  ImRedEnvelopePacketType,
  ImRedEnvelopeStatus,
} from '@zengchaowu/shared/types/im-wallet-message'

/** 红包详情领取记录行 */
export interface RedEnvelopeClaimRow {
  userId: string
  name: string
  avatar?: string
  amount: number
  claimedAtLabel?: string
  isBestLuck?: boolean
  isSenderRow?: boolean
}

export interface BsChatRedEnvelopeDetailPanelProps {
  senderName: string
  senderAvatar?: string
  senderUserId?: string
  greeting?: string
  totalAmount: number
  currency?: string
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
  claimsLoading?: boolean
  resolveUserProfile?: (userId: string) => { name: string; avatar?: string } | undefined
  layoutHost?: 'fullscreen' | 'dialog'
  /** Stack 外层已提供顶栏时隐藏面板内 nav */
  embedded?: boolean
  leadingNav?: 'back' | 'close'
  /** 对应 Vue `emit('back')` */
  onBack?: () => void
}