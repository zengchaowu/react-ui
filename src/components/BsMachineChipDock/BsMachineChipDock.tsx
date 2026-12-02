import { formatChipLabel } from '@zengchaowu/shared/functions/money/amount'
import './BsMachineChipDock.css'
import { useGameText } from '../../i18n/domains/game'
import BsGameChipToken from '../BsGameChipToken/BsGameChipToken'
import type { BsMachineChipDockProps } from './types'

/**
 * 万人机台底部筹码坞：面值说明 + 可横滑筹码条 + 右侧操作区插槽。
 * 皮肤（横条边框图 / 背景 / 阴影）由宿主通过 --bs-mcd-* 变量覆盖。
 */
export default function BsMachineChipDock({
  values,
  activeChip,
  chips = null,
  multiplier = 1,
  disabled = false,
  label,
  srcOf,
  actions,
  onChip,
}: BsMachineChipDockProps) {
  const t = useGameText()

  const dockLabel = label ?? t('game.machineChipDock.label')

  function isDisabled(value: number) {
    if (disabled) return true
    if (chips == null) return false
    return chips < BigInt(value) * BigInt(multiplier)
  }

  return (
    <div className="bs-mcd">
      <span className="bs-mcd__label">{dockLabel}</span>
      <div className="bs-mcd__chips">
        {values.map((chip) => (
          <BsGameChipToken
            key={chip}
            value={chip}
            label={formatChipLabel(chip)}
            src={srcOf ? srcOf(chip) : undefined}
            size="sm"
            selected={activeChip === chip}
            disabled={isDisabled(chip)}
            onClick={() => onChip?.(chip)}
          />
        ))}
      </div>
      {actions != null ? <div className="bs-mcd__actions">{actions}</div> : null}
    </div>
  )
}