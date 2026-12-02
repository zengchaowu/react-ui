import { useMemo } from 'react'
import { readAmount } from '@zengchaowu/shared/functions/money/amount'
import { useGameText } from '../../i18n/domains/game'
import './BsGameTableSeat.css'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import BsGameTableCardRow from '../BsGameTableCardRow/BsGameTableCardRow'
import BsPlayingCard from '../BsPlayingCard/BsPlayingCard'
import type { BsPlayingCardData } from '../BsPlayingCard/types'
import type { BsGameTableSeatProps } from './types'

const AVATAR_TONES = [
  'var(--gp-table-avatar-tone-1)',
  'var(--gp-table-avatar-tone-2)',
  'var(--gp-table-avatar-tone-3)',
  'var(--gp-table-avatar-tone-4)',
  'var(--gp-table-avatar-tone-5)',
  'var(--gp-table-avatar-tone-6)',
]

const HIDDEN_CARD: BsPlayingCardData = { suit: 'spades', rank: 'A', hidden: true }

/**
 * 环桌座位：对面手牌 / 牌背、头像、昵称、积分、倒计时、投注额。
 * 座位高度固定，各项状态出现或消失都不会推挤头像。
 */
export default function BsGameTableSeat({
  seat,
  elementRegistry,
  onJoin,
  onBet,
}: BsGameTableSeatProps) {
  const t = useGameText()

  const occupied = !!seat.name
  const initial = (seat.name ?? '').trim().slice(0, 1) || '?'
  const tone = AVATAR_TONES[seat.index % AVATAR_TONES.length]!
  const visibleCards = useMemo(() => seat.cards ?? [], [seat.cards])
  const stackCount = Math.max(0, Math.min(3, seat.cardCount ?? 0))
  const betAmount = readAmount(seat.bet) ?? 0n

  function onTap() {
    if (seat.bettable) {
      onBet?.(seat.index)
      return
    }
    if (!seat.joinable || seat.joining) return
    onJoin?.(seat.index)
  }

  return (
    <div
      className={[
        'bs-gt-seat',
        !occupied ? 'bs-gt-seat--empty' : '',
        !occupied && seat.joinable ? 'bs-gt-seat--joinable' : '',
        seat.dimmed ? 'bs-gt-seat--dimmed' : '',
        seat.isTurn ? 'bs-gt-seat--turn' : '',
        seat.bettable ? 'bs-gt-seat--bettable' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onClick={onTap}
    >
      {occupied ? (
        <div className="bs-gt-seat__hand">
          {visibleCards.length ? (
            <BsGameTableCardRow
              cards={visibleCards}
              size={seat.cardSize ?? 'xs'}
              direction={seat.cardStack ? 'column' : 'row'}
              overlap={seat.cardStack ? 1.9 : 0.42}
              elementRegistry={elementRegistry}
            />
          ) : stackCount > 0 ? (
            <div className="bs-gt-seat__stack">
              {Array.from({ length: stackCount }, (_, i) => i + 1).map((n) => (
                <BsPlayingCard
                  key={n}
                  card={HIDDEN_CARD}
                  size="xs"
                  className="bs-gt-seat__stack-card"
                />
              ))}
              <span className="bs-gt-seat__count">×{seat.cardCount}</span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="bs-gt-seat__avatar">
        {occupied && seat.avatar ? (
          <img src={seat.avatar} alt="" />
        ) : occupied ? (
          <span
            className="bs-gt-seat__initial"
            style={{ backgroundImage: tone }}
          >
            {initial}
          </span>
        ) : (
          <span className="bs-gt-seat__plus">+</span>
        )}
        {seat.badge ? (
          <span className="bs-gt-seat__badge">{seat.badge}</span>
        ) : null}
      </div>

      <div className="bs-gt-seat__meta">
        <span className="bs-gt-seat__name">
          {occupied ? seat.name : t('game.table.emptySeat')}
        </span>
        {occupied && seat.chips != null ? (
          <span className="bs-gt-seat__chips">
            <i className="bs-gt-coin" />
            <BsGameAmount value={seat.chips} />
          </span>
        ) : null}
        {seat.isTurn && seat.turnSeconds != null ? (
          <span className="bs-gt-seat__timer">{seat.turnSeconds}s</span>
        ) : null}
        {!occupied && seat.joinable ? (
          <span className="bs-gt-seat__join">
            {seat.joining ? t('game.table.joining') : t('game.table.join')}
          </span>
        ) : seat.status ? (
          <span className="bs-gt-seat__status">{seat.status}</span>
        ) : null}
      </div>

      {seat.pendingRound ? (
        <span className="bs-gt-seat__pending">{t('game.table.nextRound')}</span>
      ) : null}
      {betAmount > 0n ? (
        <span className="bs-gt-seat__bet">
          <i className="bs-gt-coin" />
          <BsGameAmount value={seat.bet} />
        </span>
      ) : null}
    </div>
  )
}