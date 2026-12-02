export interface CwChatForwardConversationPickerRowProps {
  name: string
  time: string
  avatar?: string
  selected?: boolean
  showBodyInsetDivider?: boolean
  /** 等价 Vue `@click` */
  onClick?: () => void
}