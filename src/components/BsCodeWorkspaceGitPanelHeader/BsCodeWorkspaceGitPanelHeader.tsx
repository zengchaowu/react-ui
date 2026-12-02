import { CwIcon } from '../CwIcon'
import type { BsCodeWorkspaceGitPanelHeaderProps } from './types'
import { useCodeWorkspaceText } from '../../i18n/domains/codeWorkspace'

/** SCM 面板标题行：左「更改」、右刷新按钮 */
export default function BsCodeWorkspaceGitPanelHeader({
  loading,
  onRefresh,
}: BsCodeWorkspaceGitPanelHeaderProps) {
  const t = useCodeWorkspaceText()

  return (
    <div className="flex shrink-0 items-center justify-between gap-1 px-2 py-2">
      <span className="[font-size:var(--font-size-caption)] font-semibold uppercase tracking-wide text-[var(--text-color-secondary)]">
        {t('codeWorkspace.gitPanel.changes')}
      </span>
      <button
        type="button"
        className="inline-flex h-6 w-6 items-center justify-center rounded-md border-0 bg-transparent text-[var(--text-color-secondary)] outline-none hover:bg-[color-mix(in_srgb,var(--text-color-primary)_8%,transparent)] hover:text-[var(--text-color-primary)] focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)] disabled:opacity-50"
        title={t('codeWorkspace.gitPanel.refresh')}
        disabled={loading}
        onClick={() => onRefresh?.()}
      >
        <CwIcon name="common--action--refresh-line" prefix="icon" size={0.875} />
      </button>
    </div>
  )
}