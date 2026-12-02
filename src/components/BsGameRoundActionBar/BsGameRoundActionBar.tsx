import { useEffect, useState } from 'react'
import './BsGameRoundActionBar.css'
import { variantClass } from './helpers'
import type { BsGameRoundActionBarProps, GameRoundAction } from './types'

export default function BsGameRoundActionBar({
  actions,
  loading = false,
  onAction,
}: BsGameRoundActionBarProps) {
  /** 只让被点击的那个按钮转圈，其余按钮统一禁用 */
  const [pendingKey, setPendingKey] = useState<string | null>(null)

  useEffect(() => {
    if (!loading) setPendingKey(null)
  }, [loading])

  function isPending(action: GameRoundAction) {
    return loading && pendingKey === action.key
  }

  function onClick(action: GameRoundAction) {
    if (loading || action.disabled) return
    setPendingKey(action.key)
    onAction?.(action.key)
  }

  return (
    <div className="bs-game-action-bar">
      {actions.map((action) => (
        <button
          key={action.key}
          type="button"
          className={[
            'bs-game-btn bs-game-action-bar__btn',
            variantClass(action),
            action.value != null ? 'bs-game-action-bar__btn--stacked' : '',
          ]
            .filter(Boolean)
            .join(' ')}
          disabled={action.disabled || loading}
          onClick={() => onClick(action)}
        >
          <span className="bs-game-action-bar__label">{action.label}</span>
          {action.value != null ? (
            <span className="bs-game-action-bar__value">{action.value}</span>
          ) : null}
          {/* 绝对定位的转圈：不参与占位，不会改变按钮尺寸 */}
          {isPending(action) ? (
            <span
              className="bs-game-btn__spinner bs-game-action-bar__spinner"
              aria-hidden="true"
            />
          ) : null}
        </button>
      ))}
    </div>
  )
}