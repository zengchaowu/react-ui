import type {
  ImRedEnvelopeClaim,
  ImRedEnvelopePacketType,
  ImRedEnvelopeStatus,
} from '@zengchaowu/shared/types/im-wallet-message'

export interface BsChatRedEnvelopeOpenPanelProps {
  senderName: string
  senderAvatar?: string
  senderUserId?: string
  greeting?: string
  status: ImRedEnvelopeStatus
  amount: number
  currency?: string
  packetType?: ImRedEnvelopePacketType
  packetCount?: number
  claimedCount?: number
  claims?: ImRedEnvelopeClaim[]
  viewerUserId?: string
  claimedBy?: string
  /** 全屏 overlay 或宽屏 Dialog 宿主 */
  layoutHost?: 'fullscreen' | 'dialog'
  /** 领取请求（对应 Vue 同名 prop） */
  onClaim: () => Promise<number | undefined>
  /** 对应 Vue `emit('close')` */
  onClose?: () => void
  /** 对应 Vue `emit('viewDetail')` */
  onViewDetail?: () => void
  /** 对应 Vue `emit('claimed', amount)` */
  onClaimed?: (amount?: number) => void
}