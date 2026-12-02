import type { ReactNode } from 'react'

export interface CwChatMobileNavBarProps {
  title?: string
  backAriaLabel?: string
  leadingNav?: 'back' | 'close'
  surface?: 'default' | 'container'
  /** `right` 具名插槽 */
  rightSlot?: ReactNode
  /** 对应 Vue `back` */
  onBack?: () => void
}