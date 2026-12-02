import type { GameRoundAction } from './types'

/** 弃牌 / 离桌默认用危险色，无需每个调用方都传 type */
export const DANGER_KEYS = new Set(['fold', 'leave'])

/** 按 type（缺省时按 key 推断）取按钮变体 class */
export function variantClass(action: GameRoundAction): string {
  const variant = action.type ?? (DANGER_KEYS.has(action.key) ? 'danger' : 'default')
  if (variant === 'primary') return 'bs-game-btn--primary'
  if (variant === 'danger') return 'bs-game-btn--danger'
  return ''
}