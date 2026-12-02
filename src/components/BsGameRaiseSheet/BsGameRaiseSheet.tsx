import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { createPortal } from 'react-dom'
import { useGameText } from '../../i18n/domains/game'
import './BsGameRaiseSheet.css'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import type { BsGameRaiseSheetProps } from './types'

/**
 * 加注金额面板：步进器 + 快捷档位 + 确认，金额限制在 [min, max] 内并按 step 取整。
 * 只负责取金额，提交由宿主监听 onConfirm 处理。
 */
export default function BsGameRaiseSheet({
  open,
  min,
  max,
  step = 1,
  loading = false,
  title,
  onClose,
  onConfirm,
}: BsGameRaiseSheetProps) {
  const t = useGameText()

  const sheetTitle = title ?? t('game.raiseSheet.title')

  const [amount, setAmount] = useState(0)

  function clamp(value: number): number {
    const raw = Number.isFinite(value) ? Math.floor(value) : min
    const rounded = step > 1 ? Math.round(raw / step) * step : raw
    if (max <= 0) return 0
    return Math.min(max, Math.max(min, rounded))
  }

  useEffect(() => {
    if (open) setAmount(clamp(min))
    // 只在开合与上下限变化时重算，等价于 Vue 的 watch(open) / watch([min, max])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const minMaxInitedRef = useRef(false)
  useEffect(() => {
    if (!minMaxInitedRef.current) {
      minMaxInitedRef.current = true
      return
    }
    if (open) setAmount((prev) => clamp(prev))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [min, max])

  const presets = (() => {
    const items = [
      { label: t('game.raiseSheet.presetMin'), value: min },
      { label: t('game.raiseSheet.presetDouble'), value: min * 2 },
      { label: t('game.raiseSheet.presetTimesFive'), value: min * 5 },
      { label: t('game.raiseSheet.presetAllIn'), value: max },
    ]
    const seen = new Set<number>()
    return items
      .map((item) => ({ ...item, value: clamp(item.value) }))
      .filter((item) => {
        if (item.value < min || item.value > max) return false
        if (seen.has(item.value)) return false
        seen.add(item.value)
        return true
      })
  })()

  const canConfirm = !loading && amount >= min && amount <= max && amount > 0

  function bump(direction: 1 | -1) {
    setAmount((prev) => clamp(prev + direction * 10))
  }

  function onInput(event: ChangeEvent<HTMLInputElement>) {
    const raw = Number(event.target.value)
    setAmount(clamp(raw))
  }

  function confirm() {
    if (!canConfirm) return
    onConfirm?.(amount)
  }

  if (!open) return null

  return createPortal(
    <div
      className="bs-raise"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <div className="bs-raise__sheet" role="dialog" aria-label={sheetTitle}>
        <div className="bs-raise__head">
          <span className="bs-raise__title">{sheetTitle}</span>
          <button
            type="button"
            className="bs-raise__close"
            aria-label={t('game.raiseSheet.close')}
            onClick={() => onClose?.()}
          >
            ×
          </button>
        </div>

        <div className="bs-raise__stepper">
          <button
            type="button"
            className="bs-raise__step"
            disabled={amount <= min}
            onClick={() => bump(-1)}
          >
            −
          </button>
          <input
            className="bs-raise__input tabular-nums"
            type="number"
            min={min}
            max={max}
            step={step}
            value={amount}
            aria-label={t('game.raiseSheet.inputLabel')}
            onChange={onInput}
          />
          <button
            type="button"
            className="bs-raise__step"
            disabled={amount >= max}
            onClick={() => bump(1)}
          >
            +
          </button>
        </div>

        <div className="bs-raise__quick">
          {presets.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className={[
                'bs-raise__preset',
                preset.value === amount ? 'is-active' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              onClick={() => setAmount(preset.value)}
            >
              {preset.label}
              <span className="tabular-nums">{preset.value}</span>
            </button>
          ))}
        </div>

        <p className="bs-raise__hint tabular-nums">
          {t('game.raiseSheet.hint', { min, max })}
        </p>

        <button
          type="button"
          className="bs-raise__confirm"
          disabled={!canConfirm}
          onClick={confirm}
        >
          {t('game.raiseSheet.confirm')} <BsGameAmount value={amount} />
        </button>
      </div>
    </div>,
    document.body,
  )
}