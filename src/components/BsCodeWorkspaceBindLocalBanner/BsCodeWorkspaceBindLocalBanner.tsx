import CwButton from '../CwButton/CwButton'
import type { BsCodeWorkspaceBindLocalBannerProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 未绑定本机目录时的引导条：提示 + 「选择工作目录」按钮 */
export default function BsCodeWorkspaceBindLocalBanner({
  bindingLocal,
  onPickFolder,
}: BsCodeWorkspaceBindLocalBannerProps) {
  const t = useCwText()

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-color)] bg-[var(--bg-color-secondarycontainer)] px-3 py-2 text-xs text-[var(--text-color-secondary)]">
      <span>{t('codeWorkspace.bindLocalBanner.hint')}</span>
      <CwButton
        type="primary"
        size="small"
        loading={bindingLocal}
        onClick={() => onPickFolder?.()}
      >
        {t('codeWorkspace.bindLocalBanner.pickFolder')}
      </CwButton>
    </div>
  )
}