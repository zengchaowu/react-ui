import type { ReactNode } from 'react'
import type {
  CwWindowTitleBarBackground,
  CwWindowTitleBarTitleSize,
} from '@zengchaowu/ui-shared/components/CwWindowTitleBar/types'

export interface CwChatElectronWindowTitleBarProps {
  /** 窗口标题；传 getter 可随项目名等动态值变化 */
  title: string | (() => string)
  background?: CwWindowTitleBarBackground
  titleSize?: CwWindowTitleBarTitleSize
  /** `start` 具名插槽 */
  startSlot?: ReactNode
  /** `end` 具名插槽 */
  endSlot?: ReactNode
}