import { useMemo } from 'react'
import { useGameText } from '../../i18n/domains/game'
import BsGameAmount from '../BsGameAmount/BsGameAmount'
import { gameChipStepperBase } from './styles'
import type { BsGameChipStepperProps } from './types'

/**
 * 筹码步进器：− / 当前面值 / ＋，到第一档、最后一档自动禁用。
 * 配色走 --gms-* 变量，由各机台容器覆盖主题色。
 */
export default function BsGameChipStepper({
  values,
  value,
  onChange,
}: BsGameChipStepperProps) {
  const t = useGameText()

  /** 当前面值在列表里的下标；面值对不上时按第一档处理 */
  const index = useMemo(() => {
    const at = values.indexOf(value)
    return at >= 0 ? at : 0
  }, [values, value])

  const canDecrease = index > 0
  const canIncrease = index < values.length - 1

  function step(delta: number) {
    const next = values[index + delta]
    if (next == null) return
    onChange?.(next)
  }

  return (
    <div className={gameChipStepperBase.root}>
      <button
        type="button"
        className={gameChipStepperBase.step}
        aria-label={t('game.chipStepper.decrease')}
        disabled={!canDecrease}
        onClick={() => step(-1)}
      >
        −
      </button>
      <span className={gameChipStepperBase.value}>
        <BsGameAmount value={value} />
      </span>
      <button
        type="button"
        className={gameChipStepperBase.step}
        aria-label={t('game.chipStepper.increase')}
        disabled={!canIncrease}
        onClick={() => step(1)}
      >
        ＋
      </button>
    </div>
  )
}