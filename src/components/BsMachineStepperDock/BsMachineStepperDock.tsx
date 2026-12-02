import './BsMachineStepperDock.css'
import BsGameChipStepper from '../BsGameChipStepper/BsGameChipStepper'
import type { BsMachineStepperDockProps } from './types'

/**
 * 万人机台筹码步进坞：左侧筹码步进器，右侧操作按钮由宿主放进 children。
 * 皮肤（边框图 / 背景 / 阴影 / 间距）由宿主通过 --bs-msd-* 变量覆盖。
 */
export default function BsMachineStepperDock({
  values,
  value,
  children,
  onChange,
}: BsMachineStepperDockProps) {
  return (
    <div className="bs-msd">
      <BsGameChipStepper
        values={values}
        value={value}
        onChange={(next) => onChange?.(next)}
      />
      {children != null ? <div className="bs-msd__actions">{children}</div> : null}
    </div>
  )
}