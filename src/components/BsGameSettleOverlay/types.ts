import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'

/** 一条结算明细：中奖下注口、命中灯数、派彩金额 */
export interface BsGameSettleRow {
  key: string
  name: string
  count: number
  amount: AmountInput
  /** 可选图标（没有真机贴图的口不传） */
  icon?: string | null
}

/** 中奖结算浮层属性 */
export interface BsGameSettleOverlayProps {
  show: boolean
  payout: AmountInput
  /** 本局总投注额：用来算净赚 */
  totalBet?: AmountInput
  rows: BsGameSettleRow[]
  /** 结算阶段到下一局的秒数 */
  countdown?: number | null
}