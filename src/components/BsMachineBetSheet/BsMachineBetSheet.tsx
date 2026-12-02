import './BsMachineBetSheet.css'
import { useGameText } from '../../i18n/domains/game'
import type { BsMachineBetSheetProps } from './types'

/**
 * 机台下注抽屉：常驻半折叠贴在机台底部，点手柄展开；内容由 children 负责。
 * 皮肤（背景 / 描边 / 阴影 / 露出高度）由宿主通过 --bs-mbs-* 变量覆盖。
 */
export default function BsMachineBetSheet({
  open,
  ariaLabel,
  children,
  onToggle,
}: BsMachineBetSheetProps) {
  const t = useGameText()

  const sheetAriaLabel = ariaLabel ?? t('game.machineBetSheet.ariaLabel')

  return (
    <div
      className={['bs-mbs', open ? 'is-open' : ''].filter(Boolean).join(' ')}
      onClick={(event) => {
        event.stopPropagation()
      }}
    >
      <button
        type="button"
        className="bs-mbs__handle"
        aria-label={sheetAriaLabel}
        aria-expanded={open}
        onClick={() => onToggle?.()}
      >
        <span className="bs-mbs__grip" aria-hidden="true" />
      </button>

      <div className="bs-mbs__body">{children}</div>
    </div>
  )
}