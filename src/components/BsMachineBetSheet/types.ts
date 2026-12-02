import type { ReactNode } from 'react'

/** 机台下注抽屉属性 */
export interface BsMachineBetSheetProps {
  /** 抽屉是否展开 */
  open: boolean
  /** 抽屉手柄的无障碍描述 */
  ariaLabel?: string
  /** 默认插槽（抽屉内容） */
  children?: ReactNode
  /** 点击手柄切换展开（Vue `toggle`） */
  onToggle?: () => void
}

/** 机台下注抽屉事件 */
export interface BsMachineBetSheetEmits {
  /** 点击手柄切换展开 */
  onToggle?: () => void
}