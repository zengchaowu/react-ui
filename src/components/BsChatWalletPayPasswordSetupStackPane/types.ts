export interface BsChatWalletPayPasswordSetupStackPaneProps {
  /** 对应 Vue `emit('cancel')` */
  onCancel?: () => void
  /** 对应 Vue `emit('complete', password)` */
  onComplete?: (password: string) => void
}