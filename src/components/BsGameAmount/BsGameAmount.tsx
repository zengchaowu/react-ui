import { formatAmount } from '@zengchaowu/shared/functions/money/amount'
import { gameAmountBase } from './styles'
import type { BsGameAmountProps } from './types'

/** 统一的游戏金额展示：自动按 w / 亿 / 万亿 / 京… 缩写，等宽数字，不会撑破版面 */
export default function BsGameAmount({
  value,
  plus = false,
  className,
}: BsGameAmountProps) {
  const text = `${plus ? '+' : ''}${formatAmount(value)}`

  return (
    <span className={[gameAmountBase.root, className].filter(Boolean).join(' ')}>
      {text}
    </span>
  )
}