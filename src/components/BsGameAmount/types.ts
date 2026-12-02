import type { AmountInput } from '@zengchaowu/shared/functions/money/amount'

/** 金额展示属性：兼容接口十进制字符串与本地 bigint/number */
export interface BsGameAmountProps {
  /** 金额值 */
  value: AmountInput | null | undefined
  /** 是否在数字前带 + 号（赢的金额） */
  plus?: boolean
  /** Vue `class` 透传 */
  className?: string
}