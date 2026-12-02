import type { ReactNode } from 'react'
import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'

/** 下注口：名称 + 赔率，全部由服务端 symbols 驱动 */
export interface MachineSymbol {
  key: string
  name: string
  multiplier: number
}

/** 开奖记录条目 */
export interface MachineHistoryItem {
  round: number
  winner: string
  winnerName: string
  summary?: string
}

/** 本人在机台的资金与押注 */
export interface MachineBetMyState {
  chips?: AmountInput | null
  bets?: Record<string, AmountInput>
  totalBet?: AmountInput
  payout?: AmountInput
}

/**
 * 下注面板展示状态。
 * 页面适配层把响应式数据聚合成这一个对象，模板只消费 state，新增字段不再扩散到模板。
 */
export interface BsMachineBetTableState {
  title: string
  columns: number
  /** 可选筹码面值 */
  chips: number[]
  /** 当前选中的筹码 */
  chip: number
  symbols: MachineSymbol[]
  history: MachineHistoryItem[]
  result: Record<string, unknown> | null
  round: number
  playerCount: number
  myChips: bigint | null
  myBets: Record<string, bigint>
  myTotalBet: bigint
  myPayout: bigint
  isBetting: boolean
  isSettled: boolean
  loading: boolean
  actionLoading: boolean
  error: string | null
  actingCountdownSec: number | null
  nextRoundCountdownSec: number | null
  /** 筹码真机贴图；不传则用组件库内置圆环筹码 */
  chipImages?: Record<string, string>
  /** 筹码面值缩写（大面额如 10w），不传直接显示数值 */
  chipLabels?: Record<string, string>
}

/** 下注面板动作：路由 / composable 能力由宿主注入 */
export interface BsMachineBetTableActions {
  bet: (symbolKey: string, amount: number) => void | Promise<void>
  showHistory: () => void
  selectChip: (value: number) => void
  /** 某下注口全场总额 */
  poolOf: (key: string) => bigint
}

/** `table` 作用域插槽的数据 */
export interface BsMachineBetTableSlotScope {
  result: Record<string, unknown> | null
  settleText: string
  isSettled: boolean
  round: number
}

/** 下注面板属性 */
export interface BsMachineBetTableProps {
  state: BsMachineBetTableState
  actions: BsMachineBetTableActions
  /** `rank` 具名插槽（排行榜） */
  rank?: ReactNode
  /** `table` 作用域插槽（牌桌区） */
  table?: ReactNode | ((scope: BsMachineBetTableSlotScope) => ReactNode)
}