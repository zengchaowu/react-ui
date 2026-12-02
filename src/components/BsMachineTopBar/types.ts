import type { ReactNode } from 'react'
import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'

/** 顶部条开奖记录项：只描述展示所需字段 */
export interface BsMachineTopBarHistoryItem {
  /** 局号 */
  round: number | string
  /** 稳定 key，缺省用 局号 + 索引 */
  key?: string | number
  /** 玩法名，用于 title 提示 */
  name?: string
  /** 记录图标 */
  icon?: string | null
  /** 图标额外样式（如浅色托底） */
  iconStyle?: Record<string, string>
  /** 图标额外类名 */
  iconClass?: string
  /** 无图标时的文字（首字母 / 缩写 / —） */
  label?: string
  /** 特殊局：高亮描边 */
  special?: boolean
  /** 自定义 title 提示 */
  title?: string
  /** 单条记录的自定义样式（如按动物着色） */
  style?: Record<string, string>
}

/** 万人机台顶部条属性 */
export interface BsMachineTopBarProps {
  /** 局号；> 0 时显示「第 N 局」 */
  roundNo?: number
  /** 局号为 0 时展示的机台名 */
  title?: string
  /** 状态文案 */
  statusText: string
  /** 状态文案高亮（快超时） */
  urgent?: boolean
  /** 我的积分；为空显示 - */
  chips?: AmountInput | null
  /** 开奖记录 */
  history?: BsMachineTopBarHistoryItem[]
  /** 记录标题 */
  historyTitle?: string
  /** 记录为空时的占位文案；为空则不渲染记录条 */
  emptyText?: string
  /** `bar-extra` 具名插槽 */
  barExtra?: ReactNode
  /** `actions` 具名插槽 */
  actions?: ReactNode
  /** `history-item` 作用域插槽 */
  historyItem?: (scope: { item: BsMachineTopBarHistoryItem }) => ReactNode
}