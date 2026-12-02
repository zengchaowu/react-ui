import { useMemo } from 'react'
import { useGameText } from '../../i18n/domains/game'
import { tableSlots } from '@zengchaowu/shared/functions/game/table/tableSlots'
import './BsGameTableBoard.css'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import BsGameTableCardRow from '../BsGameTableCardRow/BsGameTableCardRow'
import BsGameTableSeat from '../BsGameTableSeat/BsGameTableSeat'
import type { BsGameTableBoardProps } from './types'

/**
 * 牌桌：木质桌沿 + 绿色绒面 + 环桌座位 + 庄家 / 中央 / 牌靴。
 * 座位坐标优先用调用方传入的 position，否则按人数走 shared 的环形布局。
 */
export default function BsGameTableBoard({
  variant = 'blackjack',
  seats,
  center = null,
  dealer = null,
  topCards = null,
  deck = null,
  statusText = '',
  urgent = false,
  watermark = '',
  elementRegistry,
  children,
  onSeatJoin,
  onSeatBet,
}: BsGameTableBoardProps) {
  const t = useGameText()

  const slots = useMemo(() => tableSlots(seats.length), [seats.length])

  const placedSeats = useMemo(
    () =>
      seats.map((seat, index) => ({
        seat,
        x: seat.position?.x ?? slots[index]?.x ?? 50,
        y: seat.position?.y ?? slots[index]?.y ?? 50,
      })),
    [seats, slots],
  )

  return (
    <div className={`bs-gt-board bs-gt-board--${variant}`}>
      <div className="bs-gt-board__room" />
      <div className="bs-gt-board__table">
        <div className="bs-gt-board__felt">
          {watermark ? (
            <span className="bs-gt-board__watermark">{watermark}</span>
          ) : null}

          {dealer ? (
            <div className="bs-gt-dealer">
              <div className="bs-gt-dealer__head">
                {dealer.label ?? t('game.table.dealer')}
                {dealer.total != null ? (
                  <span className="bs-gt-dealer__total">{dealer.total}</span>
                ) : null}
              </div>
              <BsGameTableCardRow
                cards={dealer.cards}
                size="md"
                overlap={0.42}
                elementRegistry={elementRegistry}
              />
            </div>
          ) : null}

          {topCards ? (
            <div className="bs-gt-topcards">
              <span className="bs-gt-caption">{topCards.label}</span>
              <BsGameTableCardRow
                cards={topCards.cards}
                size="sm"
                overlap={0.36}
                elementRegistry={elementRegistry}
              />
            </div>
          ) : null}

          {center ? (
            <div className="bs-gt-center">
              {center.pot != null ? (
                <div className="bs-gt-pot">
                  <div className="bs-gt-pot__chips">
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="bs-gt-pot__text">
                    <span>{t('game.table.pot')}</span>
                    <b>
                      <BsGameAmount value={center.pot} />
                    </b>
                  </div>
                </div>
              ) : null}
              {center.cards?.length ? (
                <BsGameTableCardRow
                  cards={center.cards}
                  size="md"
                  overlap={0.18}
                  elementRegistry={elementRegistry}
                  className="bs-gt-center__cards"
                />
              ) : null}
              {center.label ? (
                <span className="bs-gt-center__label">{center.label}</span>
              ) : null}
              {center.hint ? (
                <span className="bs-gt-center__hint">{center.hint}</span>
              ) : null}
            </div>
          ) : null}

          {deck?.count != null ? (
            <div className="bs-gt-deck">
              <span className="bs-gt-deck__stack">
                <i />
                <i />
                <i />
              </span>
              <span>
                {deck.label ?? t('game.table.deck')} {deck.count}
              </span>
            </div>
          ) : null}
        </div>

        <div className="bs-gt-board__seats">
          {placedSeats.map((item, index) => (
            <div
              key={item.seat.index ?? index}
              className="bs-gt-board__seat-slot"
              data-seat-index={item.seat.index}
              style={{ left: `${item.x}%`, top: `${item.y}%` }}
            >
              <BsGameTableSeat
                seat={item.seat}
                elementRegistry={elementRegistry}
                onJoin={(seatIndex) => onSeatJoin?.(seatIndex)}
                onBet={(seatIndex) => onSeatBet?.(seatIndex)}
              />
            </div>
          ))}
        </div>
      </div>

      {statusText ? (
        <div
          className={[
            'bs-gt-board__phase',
            urgent ? 'bs-gt-board__phase--urgent' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {statusText}
        </div>
      ) : null}

      {children}
    </div>
  )
}