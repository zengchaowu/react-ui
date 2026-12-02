export interface BsChatRedEnvelopeSendNavProps {
  leadingNav?: 'back' | 'close'
  /** 对应 Vue `emit('cancel')` */
  onCancel?: () => void
}