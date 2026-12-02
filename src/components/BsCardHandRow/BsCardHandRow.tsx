import { useEffect, useRef } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import './BsCardHandRow.css'
import BsPlayingCard from '../BsPlayingCard/BsPlayingCard'
import type { BsPlayingCardData } from '../BsPlayingCard/types'
import type { BsCardHandRowProps } from './types'

const DRAG_THRESHOLD_PX = 6

/**
 * 手牌行：负责排列 / 点选 / 拖选，牌面渲染交给 BsPlayingCard。
 * 拖选范围由宿主通过 resolveDragKeys 注入游戏规则，组件只做交互。
 */
export default function BsCardHandRow({
  cards,
  compact = true,
  layout = 'fan',
  mini = false,
  selectable = false,
  selectedKeys = [],
  cardKeyFn = (card: BsPlayingCardData) => `${card.suit}:${card.rank}`,
  resolveCardDomUid,
  resolveDragKeys,
  elementRegistry,
  onToggle,
  onSelectKeys,
}: BsCardHandRowProps) {
  const rowRef = useRef<HTMLDivElement | null>(null)

  const dragActiveRef = useRef(false)
  const didDragRef = useRef(false)
  const dragAnchorIndexRef = useRef(-1)
  const dragBaseKeysRef = useRef<string[]>([])
  const pointerStartRef = useRef({ x: 0, y: 0 })
  const pointerIdRef = useRef<number | null>(null)

  const rowClass = `bs-card-hand-row--${layout}`

  /** 斗地主 17~20 张：加大叠压，保证 320px 窄屏也能一屏看全 */
  const dense = layout === 'fan' && cards.length >= 13

  function isSelected(card: BsPlayingCardData) {
    return selectedKeys.includes(cardKeyFn(card))
  }

  function indexAtClientX(clientX: number): number {
    const row = rowRef.current
    if (!row) return -1
    const items = row.querySelectorAll<HTMLElement>('.bs-card-hand-row__item')
    for (let i = items.length - 1; i >= 0; i -= 1) {
      const rect = items[i]!.getBoundingClientRect()
      if (clientX >= rect.left && clientX <= rect.right) return i
    }
    return -1
  }

  function rangeKeys(from: number, to: number): string[] {
    const lo = Math.min(from, to)
    const hi = Math.max(from, to)
    return cards.slice(lo, hi + 1).map((card) => cardKeyFn(card))
  }

  function dragKeys(from: number, to: number): string[] {
    if (resolveDragKeys) {
      const smart = resolveDragKeys(from, to)
      if (smart.length > 0) return smart
    }
    return rangeKeys(from, to)
  }

  function applyDragRange(toIndex: number) {
    if (dragAnchorIndexRef.current < 0 || toIndex < 0) return
    const keys = dragKeys(dragAnchorIndexRef.current, toIndex)
    const anchorKey = cardKeyFn(cards[dragAnchorIndexRef.current]!)
    const anchorWasSelected = dragBaseKeysRef.current.includes(anchorKey)

    if (anchorWasSelected) {
      const remove = new Set(keys)
      onSelectKeys?.(dragBaseKeysRef.current.filter((key) => !remove.has(key)))
    } else {
      onSelectKeys?.(keys)
    }
  }

  function endDrag() {
    dragActiveRef.current = false
    dragAnchorIndexRef.current = -1
    dragBaseKeysRef.current = []
    pointerIdRef.current = null
    window.removeEventListener('pointermove', onWindowPointerMove)
    window.removeEventListener('pointerup', onWindowPointerUp)
    window.removeEventListener('pointercancel', onWindowPointerUp)
  }

  function onWindowPointerMove(event: PointerEvent) {
    if (!dragActiveRef.current || event.pointerId !== pointerIdRef.current) return
    const dx = event.clientX - pointerStartRef.current.x
    const dy = event.clientY - pointerStartRef.current.y
    if (!didDragRef.current && Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX) {
      didDragRef.current = true
    }
    if (didDragRef.current) {
      const index = indexAtClientX(event.clientX)
      if (index >= 0) applyDragRange(index)
    }
  }

  function onWindowPointerUp(event: PointerEvent) {
    if (!dragActiveRef.current || event.pointerId !== pointerIdRef.current) return

    if (!didDragRef.current) {
      const index = indexAtClientX(event.clientX)
      const card = index >= 0 ? cards[index] : null
      if (card) onToggle?.(card)
    }

    didDragRef.current = false
    endDrag()
  }

  function onRowPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!selectable || event.button !== 0) return
    const index = indexAtClientX(event.clientX)
    if (index < 0) return

    event.preventDefault()
    dragActiveRef.current = true
    didDragRef.current = false
    dragAnchorIndexRef.current = index
    dragBaseKeysRef.current = [...selectedKeys]
    pointerStartRef.current = { x: event.clientX, y: event.clientY }
    pointerIdRef.current = event.pointerId

    window.addEventListener('pointermove', onWindowPointerMove)
    window.addEventListener('pointerup', onWindowPointerUp)
    window.addEventListener('pointercancel', onWindowPointerUp)
  }

  useEffect(() => {
    return () => {
      endDrag()
    }
  }, [])

  return (
    <div
      ref={rowRef}
      className={[
        'bs-card-hand-row',
        rowClass,
        mini ? 'bs-card-hand-row--mini' : '',
        selectable ? 'bs-card-hand-row--selectable' : '',
        dense ? 'bs-card-hand-row--dense' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerDown={onRowPointerDown}
    >
      {cards.map((card, index) => (
        <div
          key={card.uid ?? `${cardKeyFn(card)}-${index}`}
          className={[
            'bs-card-hand-row__item',
            selectable && isSelected(card) ? 'bs-card-hand-row__item--selected' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <BsPlayingCard
            card={card}
            cardDomUid={resolveCardDomUid?.(card, index)}
            size={mini ? 'mini' : compact ? 'compact' : 'regular'}
            elementRegistry={elementRegistry}
          />
        </div>
      ))}
    </div>
  )
}