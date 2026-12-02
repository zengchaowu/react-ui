import { useMemo } from 'react'
import { readAmount } from '@zengchaowu/shared/functions/money/amount'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import { betChipStackBase } from './styles'
import type { BsBetChipStackProps } from './types'

/**
 * 下注格金额角标：铺满整个下注格，右上角是我的注、左下角是全场合计。
 * 只显示紧凑金额，不带「我 / 总」文字，金额再大也不撑版面。
 */
export default function BsBetChipStack({
  amount,
  pool = 0,
  size = 'xs',
  className,
}: BsBetChipStackProps) {
  const mine = useMemo(() => readAmount(amount) ?? 0n, [amount])
  const poolAmount = useMemo(() => readAmount(pool) ?? 0n, [pool])

  if (!(mine > 0n || poolAmount > 0n)) return null

  return (
    <span className={[betChipStackBase.root, className].filter(Boolean).join(' ')}>
      {mine > 0n ? (
        <b
          className={[
            betChipStackBase.badge,
            betChipStackBase.mine,
            size === 'sm' ? betChipStackBase.mineSm : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <BsGameAmount value={mine} />
        </b>
      ) : null}
      {poolAmount > 0n ? (
        <i
          className={[
            betChipStackBase.badge,
            betChipStackBase.pool,
            size === 'sm' ? betChipStackBase.poolSm : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <BsGameAmount value={poolAmount} />
        </i>
      ) : null}
    </span>
  )
}