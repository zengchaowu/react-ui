import type { ReactNode } from 'react'

/** 万人机台底部筹码坞属性 */
export interface BsMachineChipDockProps {
  /** 可选筹码面值 */
  values: number[]
  /** 当前选中的面值 */
  activeChip: number
  /** 我的余额；为空不限制 */
  chips?: bigint | null
  /** 每枚筹码的最小余额倍数（多线注机台传线数） */
  multiplier?: number
  /** 整体禁用（开奖中） */
  disabled?: boolean
  /** 面值说明文字 */
  label?: string
  /** 筹码图解析（缺省只显示数值） */
  srcOf?: (value: number) => string | undefined
  /** `actions` 具名插槽（右侧操作区） */
  actions?: ReactNode
  /** 选中筹码（Vue `chip`） */
  onChip?: (value: number) => void
}

/** 万人机台底部筹码坞事件 */
export interface BsMachineChipDockEmits {
  /** 选中筹码 */
  onChip?: (value: number) => void
}