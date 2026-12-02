import { useEffect, useRef } from 'react'
import { CARD_SUIT_LABEL, CARD_SUIT_SYMBOL } from '@zengchaowu/shared/functions/game/cards/face'
import { useGameText } from '../../i18n/domains/game'
import cardAtlasUrl from '../../assets/game/card-atlas.png'
import './BsPlayingCard.css'
import type { BsPlayingCardProps, BsPlayingCardSize } from './types'

/** 图集约定：8 列 7 行，格子 128×174，牌序按点数 × 花色 */
const ATLAS_COLS = 8
const ATLAS_ROWS = 7
const ATLAS_BACK_INDEX = 52
/** 图集最后两格是 JOKER：53 小王、54 大王 */
const ATLAS_JOKER_INDEX: Record<string, number> = { small: 53, big: 54 }
const ATLAS_RANK_INDEX: Record<string, number> = {
  A: 0,
  '2': 1,
  '3': 2,
  '4': 3,
  '5': 4,
  '6': 5,
  '7': 6,
  '8': 7,
  '9': 8,
  '10': 9,
  J: 10,
  Q: 11,
  K: 12,
}
const ATLAS_SUIT_INDEX: Record<string, number> = {
  clubs: 0,
  diamonds: 1,
  hearts: 2,
  spades: 3,
}
const ATLAS_SUIT_COUNT = 4

const TABLE_CARD_SIZES: BsPlayingCardSize[] = ['xs', 'sm', 'md', 'lg']

function atlasCellStyle(index: number) {
  const col = index % ATLAS_COLS
  const row = Math.floor(index / ATLAS_COLS)
  return {
    backgroundImage: `url(${cardAtlasUrl})`,
    backgroundPosition: `${(col / (ATLAS_COLS - 1)) * 100}% ${(row / (ATLAS_ROWS - 1)) * 100}%`,
  }
}

const backStyle = atlasCellStyle(ATLAS_BACK_INDEX)

/**
 * 扑克牌牌面：
 * - xs / sm / md / lg：牌桌上的小牌（座位、庄家、底牌），图集直接铺满；
 * - regular / compact / mini：手牌，带翻牌层与文字兜底。
 * 发牌动画只依赖外部注入的元素注册表，组件本身不访问全局状态。
 */
export default function BsPlayingCard({
  card,
  size = 'md',
  cardDomUid,
  elementRegistry,
  className,
}: BsPlayingCardProps) {
  const t = useGameText()

  const rootRef = useRef<HTMLDivElement | null>(null)
  const trackUid = cardDomUid ?? card.uid ?? ''

  useEffect(() => {
    const element = rootRef.current
    if (!element || !trackUid) return undefined
    elementRegistry?.register(trackUid, element)
    return () => {
      elementRegistry?.unregister(trackUid, element)
    }
  }, [trackUid, elementRegistry])

  const isJoker = card.suit === 'joker'
  const showFront = !card.hidden
  /** 牌桌小牌：尺寸小、直接看图集，不需要翻牌层 */
  const isTableCard = TABLE_CARD_SIZES.includes(size)

  /** 真实牌面素材；大小王走图集最后两格 */
  let faceStyle: ReturnType<typeof atlasCellStyle> | null = null
  if (isJoker) {
    const joker = ATLAS_JOKER_INDEX[String(card.rank)]
    faceStyle = joker === undefined ? null : atlasCellStyle(joker)
  } else {
    const rank = ATLAS_RANK_INDEX[String(card.rank)]
    const suit = ATLAS_SUIT_INDEX[String(card.suit)]
    if (rank !== undefined && suit !== undefined) {
      faceStyle = atlasCellStyle(rank * ATLAS_SUIT_COUNT + suit)
    }
  }

  const suitSymbol = isJoker ? '🃏' : (CARD_SUIT_SYMBOL[card.suit] ?? '')
  const displayRank = isJoker
    ? card.rank === 'big'
      ? t('game.card.jokerBig')
      : t('game.card.jokerSmall')
    : String(card.rank)
  const ariaLabel = isJoker
    ? displayRank
    : `${displayRank}${CARD_SUIT_LABEL[card.suit] ?? ''}`

  /** 文字兜底牌面（角落 + 中央花色） */
  const plainFace = (
    <>
      <div className="bs-pcard__corner">
        <span className="bs-pcard__rank">{displayRank}</span>
        {!isJoker ? <span className="bs-pcard__suit-corner">{suitSymbol}</span> : null}
      </div>
      <div className="bs-pcard__suit-center">{suitSymbol}</div>
      <div className="bs-pcard__corner bs-pcard__corner--bottom">
        <span className="bs-pcard__rank">{displayRank}</span>
        {!isJoker ? <span className="bs-pcard__suit-corner">{suitSymbol}</span> : null}
      </div>
    </>
  )

  const faceExtraClass =
    [faceStyle ? 'bs-pcard__face--art' : '', isJoker ? 'bs-pcard__face--joker' : '']
      .filter(Boolean)
      .join(' ')

  return (
    <div
      ref={rootRef}
      className={[
        'bs-pcard',
        `bs-pcard--${size}`,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={showFront ? ariaLabel : undefined}
    >
      {/* 牌桌小牌 */}
      {isTableCard ? (
        showFront ? (
          faceStyle ? (
            <div className="bs-pcard__art" style={faceStyle} />
          ) : (
            <div className="bs-pcard__plain">
              <span className="bs-pcard__plain-rank">{displayRank}</span>
              <span className="bs-pcard__plain-suit">{suitSymbol}</span>
            </div>
          )
        ) : (
          <div className="bs-pcard__art" style={backStyle} />
        )
      ) : showFront && !card.flipping ? (
        /* 手牌：没有翻牌过程时直接显示当前面，省掉 3D 层 */
        <div
          className={['bs-pcard__face bs-pcard__face--static', faceExtraClass]
            .filter(Boolean)
            .join(' ')}
        >
          {faceStyle ? (
            <div className="bs-pcard__art" style={faceStyle} />
          ) : (
            plainFace
          )}
        </div>
      ) : (
        /* 手牌：翻牌时正反两面一起渲染，交给 CSS 过渡 */
        <div
          className={[
            'bs-pcard__flip',
            card.flipping ? 'bs-pcard__flip--animate' : '',
            showFront ? 'bs-pcard__flip--front' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <div
            className="bs-pcard__face bs-pcard__face--back bs-pcard__face--art"
            aria-hidden="true"
          >
            <div className="bs-pcard__art" style={backStyle} />
          </div>
          <div
            className={['bs-pcard__face bs-pcard__face--front', faceExtraClass]
              .filter(Boolean)
              .join(' ')}
          >
            {faceStyle ? (
              <div className="bs-pcard__art" style={faceStyle} />
            ) : (
              plainFace
            )}
          </div>
        </div>
      )}
    </div>
  )
}