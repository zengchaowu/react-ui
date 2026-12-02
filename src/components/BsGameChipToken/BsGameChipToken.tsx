import { useMemo } from 'react'
import type { CSSProperties } from 'react'
import { useGameText } from '../../i18n/domains/game'
import './BsGameChipToken.css'
import type { BsGameChipTokenProps } from './types'

/** 面值配色：暗底霓虹环，颜色即面值识别（色板见 assets/tokens/tokens.css） */
const CHIP_SCHEMES: Record<number, { color: string; ink: string }> = {
  1: { color: 'var(--gp-chip-1-color)', ink: 'var(--gp-chip-1-ink)' },
  5: { color: 'var(--gp-chip-5-color)', ink: 'var(--gp-chip-5-ink)' },
  10: { color: 'var(--gp-chip-10-color)', ink: 'var(--gp-chip-10-ink)' },
  25: { color: 'var(--gp-chip-25-color)', ink: 'var(--gp-chip-25-ink)' },
  50: { color: 'var(--gp-chip-50-color)', ink: 'var(--gp-chip-50-ink)' },
  100: { color: 'var(--gp-chip-100-color)', ink: 'var(--gp-chip-100-ink)' },
  500: { color: 'var(--gp-chip-500-color)', ink: 'var(--gp-chip-500-ink)' },
  1000: { color: 'var(--gp-chip-1000-color)', ink: 'var(--gp-chip-1000-ink)' },
}

/**
 * 单枚筹码：无贴图时画暗底霓虹圆环，有贴图时改用真机筹码图并叠加面值。
 * 面值配色按 1/5/10/25/50/100/500/1000 档位固定，颜色即面值识别。
 */
export default function BsGameChipToken({
  value,
  selected = false,
  disabled = false,
  draft = false,
  variant = 'pick',
  size = 'md',
  src,
  label,
  onClick,
}: BsGameChipTokenProps) {
  const t = useGameText()

  const scheme = CHIP_SCHEMES[value] ?? CHIP_SCHEMES[100]!

  const chipStyle = useMemo(
    () =>
      ({
        '--bs-chip-color': scheme.color,
        '--bs-chip-ink': scheme.ink,
      }) as CSSProperties,
    [scheme.color, scheme.ink],
  )

  const className = [
    'bs-game-chip',
    size === 'sm' ? 'bs-game-chip--sm' : 'bs-game-chip--md',
    selected ? 'bs-game-chip--selected' : '',
    draft ? 'bs-game-chip--draft' : '',
    disabled ? 'bs-game-chip--disabled' : '',
    src ? 'bs-game-chip--art' : '',
    variant === 'pick' ? 'bs-game-chip--pick' : 'bs-game-chip--table',
  ]
    .filter(Boolean)
    .join(' ')

  const content = (
    <>
      {src ? (
        <img className="bs-game-chip__img" src={src} alt="" draggable="false" />
      ) : (
        <>
          <span className="bs-game-chip__edge" aria-hidden="true" />
          <span className="bs-game-chip__face">
            <span className="bs-game-chip__value tabular-nums">{label ?? value}</span>
          </span>
        </>
      )}
      {src ? (
        <span className="bs-game-chip__value bs-game-chip__value--art tabular-nums">
          {label ?? value}
        </span>
      ) : null}
    </>
  )

  if (variant === 'pick') {
    return (
      <button
        type="button"
        className={className}
        style={chipStyle}
        disabled={disabled}
        aria-label={t('game.chipToken.ariaLabel', { value })}
        aria-pressed={selected}
        onClick={onClick}
      >
        {content}
      </button>
    )
  }

  return (
    <span
      className={className}
      style={chipStyle}
      aria-label={t('game.chipToken.ariaLabel', { value })}
      onClick={onClick}
    >
      {content}
    </span>
  )
}