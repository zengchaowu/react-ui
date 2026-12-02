import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'

/** 下注格金额角标属性 */
export interface BsBetChipStackProps {
  /** 我的投注额 */
  amount: AmountInput | bigint
  /** 该下注口的全场合计投注额 */
  pool?: AmountInput | bigint
  /** xs：下注格角标；sm：稍大的独立展示 */
  size?: 'xs' | 'sm'
  /** Vue `class` 透传 */
  className?: string
}