import type { RedEnvelopeSendRequestPayload } from '../../chatKit/hooks/wallet/useRedEnvelopeSendPanelForm'

export interface BsChatRedEnvelopeSendPanelProps {
  layoutHost?: 'fullscreen' | 'dialog'
  /** Stack 外层已提供顶栏时隐藏面板内 nav */
  embedded?: boolean
  leadingNav?: 'back' | 'close'
  memberCount: number
  availableBalance?: number | null
  submitRequest: (payload: RedEnvelopeSendRequestPayload) => Promise<void>
  /** 对应 Vue `emit('cancel')` */
  onCancel?: () => void
  /** 对应 Vue `emit('success')` */
  onSuccess?: () => void
}