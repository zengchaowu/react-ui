import { readAmount } from '@zengchaowu/shared/functions/money/amount'
import { useGameText } from '../../i18n/domains/game'
import './BsGameSettleOverlay.css'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import type { BsGameSettleOverlayProps } from './types'

/**
 * 中奖结算浮层：只在净赚 > 0 时出现，直接展示赢了多少。
 * 亏损不弹面板、不显示负数，结算节奏与各机台一致。
 */
export default function BsGameSettleOverlay({
  show,
  payout,
  totalBet = 0,
  rows,
  countdown = null,
}: BsGameSettleOverlayProps) {
  const t = useGameText()

  /** 净赚 = 派彩 - 本局投入；派彩不够本金算亏损，不弹面板 */
  const net = (readAmount(payout) ?? 0n) - (readAmount(totalBet) ?? 0n)
  const netWin = net > 0n ? net : 0n
  const visible = show && netWin > 0n

  if (!visible) return null

  return (
    <div className="bs-game-settle is-win" role="status">
      <div className="bs-game-settle__head">
        <span className="bs-game-settle__title">{t('game.settle.netWin')}</span>
        <BsGameAmount className="bs-game-settle__total" value={netWin} plus />
      </div>
      {rows.length ? (
        <div className="bs-game-settle__rows">
          {rows.map((row) => (
            <div key={row.key} className="bs-game-settle__row">
              {row.icon ? (
                <img
                  className="bs-game-settle__icon"
                  src={row.icon}
                  alt=""
                  draggable="false"
                />
              ) : null}
              <span className="bs-game-settle__name">
                {row.name}
                {row.count > 1 ? (
                  <i> {t('game.settle.countUnit', { count: row.count })}</i>
                ) : null}
              </span>
              <BsGameAmount className="bs-game-settle__amt" value={row.amount} plus />
            </div>
          ))}
        </div>
      ) : null}
      {countdown != null ? (
        <div className="bs-game-settle__foot tabular-nums">
          {t('game.settle.countdown', { countdown })}
        </div>
      ) : null}
    </div>
  )
}