import type { CSSProperties } from 'react'
import './BsGameTableCardRow.css'
import BsPlayingCard from '../BsPlayingCard/BsPlayingCard'
import type { BsGameTableCardRowProps } from './types'

/**
 * 牌桌一行牌：庄家 / 公共牌 / 座位明牌共用，支持横向平铺、轻叠与纵向叠放。
 */
export default function BsGameTableCardRow({
  cards,
  size = 'md',
  overlap = 0,
  direction = 'row',
  elementRegistry,
  className,
}: BsGameTableCardRowProps) {
  function itemStyle(index: number): CSSProperties | undefined {
    if (!overlap) return undefined
    if (direction === 'column') {
      return index === 0 ? undefined : { marginBottom: `-${overlap}rem` }
    }
    return index ? { marginLeft: `-${overlap}rem` } : undefined
  }

  return (
    <div
      className={[
        'bs-gt-card-row',
        direction === 'column' ? 'bs-gt-card-row--column' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {cards.map((card, index) => (
        <div
          key={card.uid ?? `${card.suit}-${card.rank}-${index}`}
          className={[
            'bs-gt-card-row__item',
            overlap > 0 ? 'bs-gt-card-row__item--overlap' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          style={itemStyle(index)}
        >
          <BsPlayingCard card={card} size={size} elementRegistry={elementRegistry} />
        </div>
      ))}
    </div>
  )
}