import type { TransferMemberOption } from '../BsChatTransferMemberPickerPanel/types'

/** 钱包发送（转账 / 红包）提交载荷 */
export interface ChatWalletSendSubmitPayload {
  amount: number
  greeting: string
  packetType?: 'fixed' | 'lucky'
  packetCount?: number
  receiverId?: string
  receiverName?: string
}

export interface BsChatWalletSendFlowHostProps {
  mode: 'transfer' | 'red_envelope'
  memberCount?: number
  transferMembers?: TransferMemberOption[]
  availableBalance?: number | null
  /** 宽屏 Dialog 宿主：去掉全屏 safe-area，填满弹窗高度 */
  layoutHost?: 'fullscreen' | 'dialog'
  /** 宽屏 CwDynamicDialog 已有框架 header 时，Stack 内不再重复 list 顶栏 */
  dialogFrameHeader?: boolean
  submitWithPayPassword: (
    payload: ChatWalletSendSubmitPayload,
    payPassword: string,
  ) => Promise<void>
  /** 对应 Vue `emit('close')` */
  onClose?: () => void
}