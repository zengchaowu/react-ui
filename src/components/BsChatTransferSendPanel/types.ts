/** 转账收款人资料 */
export interface TransferReceiverProfile {
  userId: string
  name: string
  avatar?: string
}

export interface TransferSendRequestPayload {
  amount: number
  greeting: string
}

export interface BsChatTransferSendPanelProps {
  layoutHost?: 'fullscreen' | 'dialog'
  /** Stack 外层已提供顶栏时隐藏面板内 nav */
  embedded?: boolean
  leadingNav?: 'back' | 'close'
  receiver: TransferReceiverProfile
  availableBalance?: number | null
  submitRequest: (payload: TransferSendRequestPayload) => Promise<void>
  /** 对应 Vue `emit('cancel')` */
  onCancel?: () => void
  /** 对应 Vue `emit('success')` */
  onSuccess?: () => void
}