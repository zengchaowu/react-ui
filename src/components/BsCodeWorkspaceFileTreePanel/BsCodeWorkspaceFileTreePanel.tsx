import { useEffect, useState } from 'react'
import BsFileTreeNodeLabel from '../BsFileTreeNodeLabel/BsFileTreeNodeLabel'
import CwFileIcon from '../CwFileIcon/CwFileIcon'
import CwTree from '../CwTree/CwTree'
import type { CwTreeInteractionEvent, CwTreeNode } from '../CwTree/types'
import { CW_FILE_ICON_SIZE_TREE_ROW } from '@zengchaowu/ui-shared/functions/ui/cwRemSize'
import { resolveFileTreeDecoration } from '@zengchaowu/shared/functions/git/fileTreeDecoration'
import type { GitTreeDecoration } from '@zengchaowu/shared/functions/git/gitTypes'
import {
  fileTreeIconClass,
  gitStatusBadgeClass,
  gitStatusShortLabel,
  gitTreeDecorationClass,
} from '@zengchaowu/shared/functions/codeWorkspace/gitDecorationClasses'
import { useCodeWorkspaceText as useCwText } from '../../i18n/domains/codeWorkspace'
import type { BsCodeWorkspaceFileTreePanelProps } from './types'

/** 工作区文件树：Git 装饰、整行悬浮路径、原地重命名 */
export default function BsCodeWorkspaceFileTreePanel({
  treeData,
  loadTreeData,
  treeReloadToken,
  treeLazyReloadToken,
  showBindHintWhenEmpty,
  hideTitle,
  localRootAbs,
  gitStatusForPath,
  renamingPath,
  commitRename,
  cancelRename,
  rootKey = '',
  treeSelectedKeys,
  onTreeSelectedKeysChange,
  onPinFile,
  onNodeContextmenu,
}: BsCodeWorkspaceFileTreePanelProps) {
  const t = useCwText()

  /** 受控展开：刷新后始终展开工作区根 */
  const [expandedKeys, setExpandedKeys] = useState<(string | number)[]>(() =>
    rootKey ? [rootKey] : [],
  )

  useEffect(() => {
    setExpandedKeys(rootKey ? [rootKey] : [])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [treeReloadToken])

  const isRootKey = (key: string): boolean => Boolean(rootKey) && key === rootKey

  const isDirectoryNode = (node: CwTreeNode): boolean =>
    node.isLeaf === false || Boolean(node.children?.length)

  const onTreeNodeClick = (node: CwTreeNode, event: CwTreeInteractionEvent) => {
    const detail = (event as { detail?: number }).detail ?? 0
    if (detail < 2) return
    if (isDirectoryNode(node)) return
    const path = String(node.key ?? '').trim()
    if (!path || isRootKey(path)) return
    onPinFile?.(path)
  }

  const treeDecoration = (node: CwTreeNode): GitTreeDecoration | null =>
    resolveFileTreeDecoration(
      node as { key: string | number; ignored?: boolean; submodule?: boolean },
      gitStatusForPath,
      { rootKey },
    )

  const labelClass = (node: CwTreeNode): string => {
    if (isRootKey(String(node.key ?? ''))) {
      return 'text-[var(--text-color-primary)]'
    }
    const deco = treeDecoration(node)
    const gitClass = gitTreeDecorationClass(deco, {
      forDirectory: isDirectoryNode(node),
    })
    // 无 Git 装饰时用 explorer 字色；箭头仍走 CwTree 默认 primary，避免一样淡
    return gitClass || 'text-[var(--text-color-explorer)]'
  }

  const fileGitBadge = (node: CwTreeNode): string => {
    const deco = treeDecoration(node)
    if (deco === 'submodule') return 'S'
    if (isDirectoryNode(node)) return ''
    return gitStatusShortLabel(deco)
  }

  /** 浏览器原生 title：相对路径或绝对路径 */
  const nodeHoverTitle = (node: CwTreeNode): string => {
    const key = String(node.key ?? '').trim()
    if (!key || isRootKey(key)) {
      return String(localRootAbs ?? '').trim() || String(node.label ?? '')
    }
    const root = String(localRootAbs ?? '')
      .trim()
      .replace(/[/\\]+$/, '')
    if (!root) return key.replace(/\//g, '\\')
    const sep = root.includes('\\') ? '\\' : '/'
    const rel = key.replace(/\//g, sep)
    return `${root}${sep}${rel}`
  }

  return (
    <aside className="flex h-full min-h-0 min-w-0 flex-col bg-[var(--bg-color-secondarycontainer)]">
      {!hideTitle ? (
        <div className="px-2 py-2 [font-size:var(--font-size-caption)] font-semibold text-[var(--text-color-secondary)]">
          {t('codeWorkspace.fileTree.title')}
        </div>
      ) : null}
      {/* 滚动由 CwTree virtualScroll 内置 CwDiv 承担，外层只做高度约束 */}
      <div className="flex min-h-0 flex-1 flex-col [&_[role=treeitem]>div:hover]:[--text-color-explorer:var(--text-color-primary)] [&_[role=treeitem]>div[aria-selected=true]]:[--text-color-explorer:var(--text-color-primary)]">
        {treeData.length > 0 ? (
          <CwTree
            key={treeReloadToken ?? 0}
            selectedKeys={treeSelectedKeys}
            onUpdateSelectedKeys={(keys) => onTreeSelectedKeysChange?.(keys)}
            expandedKeys={expandedKeys}
            onUpdateExpandedKeys={(keys) => setExpandedKeys(keys)}
            className="h-full min-h-0"
            data={treeData}
            loadData={loadTreeData}
            lazyReloadToken={treeLazyReloadToken}
            virtualScroll
            folderSelectable={true}
            expandOnClickNode
            indentSize={14}
            multiple={false}
            draggable
            onNodeClick={onTreeNodeClick}
            onNodeContextmenu={(node, event) => onNodeContextmenu?.(node, event)}
            size="small"
            showIcon
            switcherIcon={true}
            reserveLeafSwitcherSpace={false}
            iconSlot={({ node }) =>
              // Cursor：文件夹不显示类型图标，仅 chevron + 着色标签
              !isDirectoryNode(node) ? (
                <CwFileIcon
                  path={String(node.key)}
                  isDirectory={false}
                  size={CW_FILE_ICON_SIZE_TREE_ROW}
                  className={fileTreeIconClass(treeDecoration(node))}
                />
              ) : null
            }
            labelSlot={({ node }) => (
              <BsFileTreeNodeLabel
                node={node}
                labelClass={labelClass(node)}
                hoverTitle={nodeHoverTitle(node)}
                renamingPath={renamingPath}
                commitRename={commitRename}
                cancelRename={cancelRename}
                rootKey={rootKey}
              />
            )}
            extraSlot={({ node }) =>
              fileGitBadge(node) ? (
                <span
                  className={[
                    'min-w-[1.25rem] shrink-0 pl-1 text-right text-xs font-normal leading-none tabular-nums',
                    gitStatusBadgeClass(treeDecoration(node)),
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  title={fileGitBadge(node)}
                >
                  {fileGitBadge(node)}
                </span>
              ) : null
            }
          />
        ) : (
          <p className="px-2 py-4 text-center text-xs text-[var(--text-color-secondary)]">
            {showBindHintWhenEmpty
              ? t('codeWorkspace.fileTree.bindHint')
              : t('codeWorkspace.fileTree.empty')}
          </p>
        )}
      </div>
    </aside>
  )
}