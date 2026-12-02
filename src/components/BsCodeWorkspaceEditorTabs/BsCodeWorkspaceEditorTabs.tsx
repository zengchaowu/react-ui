import { useMemo } from 'react'
import CwChromeTab from '../CwChromeTab/CwChromeTab'
import type { CwChromeTabItem } from '@zengchaowu/ui-shared/components/CwChromeTab/types'
import type { BsCodeWorkspaceEditorTabsProps } from './types'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'

/** 编辑器标签条：路径 / 脏标记 / 预览态 */
export default function BsCodeWorkspaceEditorTabs({
  openEditorPaths,
  selectedPath,
  previewEditorPath,
  dirtyPath,
  pathBasename,
  tabTitle,
  titleToken,
  onSelect,
  onClose,
  onCloseOthers,
  onCloseToTheRight,
  onCloseAll,
}: BsCodeWorkspaceEditorTabsProps) {
  const t = useCwText()

  const titleOf = (path: string) => {
    const base = tabTitle?.(path) ?? pathBasename(path)
    if (dirtyPath && path === dirtyPath) return `*${base}`
    return base
  }

  const chromeTabs = useMemo<CwChromeTabItem[]>(() => {
    void titleToken
    return openEditorPaths.map((path) => ({
      id: path,
      label: titleOf(path),
      preview: path === previewEditorPath,
    }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    openEditorPaths,
    previewEditorPath,
    dirtyPath,
    pathBasename,
    tabTitle,
    titleToken,
  ])

  const onActiveId = (id: string | number | null) => {
    const path = id != null ? String(id) : ''
    if (!path) return
    onSelect?.(path)
  }

  if (chromeTabs.length === 0) return null

  return (
    <CwChromeTab
      className="min-w-0 shrink-0"
      appearance="tab-strip"
      tabs={chromeTabs}
      activeId={selectedPath}
      closable
      texts={{ tablistLabel: t('codeWorkspace.editorTabs.tablistLabel') }}
      onActiveIdChange={onActiveId}
      onClose={(id) => onClose?.(String(id))}
      onCloseOthers={(keepId) => onCloseOthers?.(String(keepId))}
      onCloseToTheRight={(id) => onCloseToTheRight?.(String(id))}
      onCloseAll={() => onCloseAll?.()}
    />
  )
}