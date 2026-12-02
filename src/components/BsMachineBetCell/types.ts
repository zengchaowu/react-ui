import type { ReactNode } from 'react'

/** 机台下注格状态 */
export type BsMachineBetCellState = 'idle' | 'bet' | 'win' | 'lose'

/** 机台下注格属性 */
export interface BsMachineBetCellProps {
  /** 名称 */
  name: string
  /** 赔率倍数 */
  multiplier: number | string
  /** 我的押注 */
  bet?: bigint | null
  /** 全场押注池 */
  pool?: bigint | null
  /** 状态：未下注 / 已押 / 中奖 / 未中 */
  state?: BsMachineBetCellState
  /** 无图标时的文字徽章 */
  badge?: string
  /** 无障碍描述 */
  ariaLabel?: string
  /** `icon` 具名插槽（默认渲染文字徽章） */
  icon?: ReactNode
  /** `hint` 具名插槽 */
  hint?: ReactNode
}