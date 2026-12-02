import BsGameChipToken from '../BsGameChipToken/BsGameChipToken'
import './BsBetChipPicker.css'
import type { BsBetChipPickerProps } from './types'

/**
 * 下注筹码选择条：一排真机筹码贴图，点击即选中当前筹码。
 * 仅负责选择，具体下注由宿主监听 onChange 后提交。
 */
export default function BsBetChipPicker({
  values,
  value,
  chipImages = {},
  chipLabels = {},
  size = 'sm',
  onChange,
}: BsBetChipPickerProps) {
  return (
    <div className="bs-bet-chip-picker">
      {values.map((chipValue) => (
        <BsGameChipToken
          key={chipValue}
          value={chipValue}
          src={chipImages[String(chipValue)]}
          label={chipLabels[String(chipValue)]}
          size={size}
          selected={value === chipValue}
          onClick={() => onChange?.(chipValue)}
        />
      ))}
    </div>
  )
}