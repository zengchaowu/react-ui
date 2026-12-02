import './BsMachineBetCell.css'
import { useGameText } from '../../i18n/domains/game'
import BsBetChipStack from '../BsBetChipStack/BsBetChipStack'
import type { BsMachineBetCellProps } from './types'

/**
 * 机台下注格：图标 / 名称 / 赔率 / 筹码堆，带已押、中奖、未中三态。
 * 底色与图片由宿主通过 icon 插槽和 --bs-mbc-* 变量负责，组件只保留结构与状态。
 */
export default function BsMachineBetCell({
  name,
  multiplier,
  bet = null,
  pool = null,
  state = 'idle',
  badge = '',
  ariaLabel = '',
  icon,
  hint,
}: BsMachineBetCellProps) {
  const t = useGameText()

  return (
    <button
      type="button"
      className={[
        'bs-mbc',
        state === 'bet' ? 'is-bet' : '',
        state === 'win' ? 'is-win' : '',
        state === 'lose' ? 'is-lose' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={ariaLabel || t('game.machineBetCell.ariaLabel', { name, multiplier })}
    >
      {icon ?? (badge ? <b className="bs-mbc__badge">{badge}</b> : null)}
      <span className="bs-mbc__name">{name}</span>
      <span className="bs-mbc__mult tabular-nums">×{multiplier}</span>
      {hint}
      {(bet ?? 0n) > 0n || (pool ?? 0n) > 0n ? (
        <BsBetChipStack
          className="bs-mbc__chips"
          amount={bet ?? 0n}
          pool={pool ?? 0n}
        />
      ) : null}
    </button>
  )
}