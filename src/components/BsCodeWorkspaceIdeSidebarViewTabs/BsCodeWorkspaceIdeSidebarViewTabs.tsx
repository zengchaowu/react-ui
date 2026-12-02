import { useMemo } from 'react'
import CwIcon from '../CwIcon/CwIcon'
import type { CodeWorkspaceSidebarMode } from '@zengchaowu/shared/functions/codeWorkspace/sidebarMode'
import type { BsCodeWorkspaceIdeSidebarViewTabsProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

interface SidebarViewTabItem {
  id: CodeWorkspaceSidebarMode
  icon: string
  label: string
  title?: string
}

/** 侧栏顶部横向图标切换（文件 / 搜索 / 源代码管理） */
export default function BsCodeWorkspaceIdeSidebarViewTabs({
  mode,
  onSelect,
}: BsCodeWorkspaceIdeSidebarViewTabsProps) {
  const t = useCwText()

  const items = useMemo<SidebarViewTabItem[]>(
    () => [
      {
        id: 'files',
        icon: 'common--nav--documents-line',
        label: t('codeWorkspace.sidebarViewTabs.files'),
      },
      {
        id: 'search',
        icon: 'common--action--search-slim-line',
        label: t('codeWorkspace.sidebarViewTabs.search'),
        title: 'Ctrl+Shift+F',
      },
      {
        id: 'git',
        icon: 'common--nav--git-branch-line',
        label: t('codeWorkspace.sidebarViewTabs.sourceControl'),
        title: 'Git',
      },
    ],
    [t],
  )

  return (
    <div
      className="flex shrink-0 items-center justify-center gap-2.5 bg-transparent px-3 py-1"
      role="tablist"
      aria-label={t('codeWorkspace.sidebarViewTabs.view')}
    >
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          role="tab"
          className={[
            'inline-flex h-6 w-6 items-center justify-center rounded-md border-0 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--brand-color-6)]',
            mode === item.id
              ? 'bg-[color-mix(in_srgb,var(--text-color-primary)_10%,transparent)] text-[var(--text-color-primary)]'
              : 'bg-transparent text-[var(--text-color-explorer)] hover:text-[var(--text-color-primary)] hover:bg-[color-mix(in_srgb,var(--text-color-primary)_8%,transparent)]',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-label={item.label}
          aria-selected={mode === item.id}
          title={item.title ?? item.label}
          onClick={() => onSelect?.(item.id)}
        >
          <CwIcon name={item.icon} prefix="icon" size={0.8125} />
        </button>
      ))}
    </div>
  )
}