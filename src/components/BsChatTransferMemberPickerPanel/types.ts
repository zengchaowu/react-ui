/** 转账成员候选 */
export interface TransferMemberOption {
  userId: string
  name: string
  avatar?: string
}

export interface BsChatTransferMemberPickerPanelProps {
  layoutHost?: 'fullscreen' | 'dialog'
  /** Stack 外层已提供顶栏时隐藏面板内 nav */
  embedded?: boolean
  leadingNav?: 'back' | 'close'
  members: TransferMemberOption[]
  /** 对应 Vue `emit('cancel')` */
  onCancel?: () => void
  /** 对应 Vue `emit('select', member)` */
  onSelect?: (member: TransferMemberOption) => void
}