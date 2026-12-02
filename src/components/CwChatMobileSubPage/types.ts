import type { ReactNode } from 'react'

export interface CwChatMobileSubPageProps {
  title?: string
  backAriaLabel?: string
  leadingNav?: 'back' | 'close'
  /** 页面背景，默认二级页灰底；会话设置等与消息顶栏同色 */
  pageClass?: string
  /** `right` 具名插槽（顶栏右侧操作） */
  rightSlot?: ReactNode
  /** 默认插槽（页面内容） */
  children?: ReactNode
  /** 对应 Vue `back` */
  onBack?: () => void
}