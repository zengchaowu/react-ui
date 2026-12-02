import { CwIcon } from '../CwIcon'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatAttachGridCellProps {
  label: string
  icon: string
  ariaLabel?: string
  /** 点击单元格 */
  onClick?: () => void
}

/** 附件面板网格单元格：图标 + 文案 */
export default function BsAiChatAttachGridCell({
  label,
  icon,
  ariaLabel,
  onClick,
}: BsAiChatAttachGridCellProps) {
  const t = useAiChatMainText()

  const customAriaLabel = ariaLabel?.trim()
  const resolvedAriaLabel =
    customAriaLabel ||
    label.trim() ||
    t('aiChatMain.attach.defaultAriaLabel')

  return (
    <button
      type="button"
      className="flex w-full min-w-0 flex-col items-center justify-center gap-2 rounded-xl bg-[var(--bg-color-container)] px-2 py-3.5 text-[var(--text-color-primary)] transition-colors active:bg-[var(--bg-color-component-hover)]"
      aria-label={resolvedAriaLabel}
      onClick={onClick}
    >
      <CwIcon
        name={icon}
        prefix="icon"
        size={1.5}
        className="text-[var(--text-color-primary)]"
      />
      <span className="w-full truncate text-center [font-size:var(--font-size-body)] leading-none">
        {label}
      </span>
    </button>
  )
}