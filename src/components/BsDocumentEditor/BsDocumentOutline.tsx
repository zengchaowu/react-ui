/**
 * 文档大纲侧栏（React 版）：右侧占满编辑区高度，内部纵向滚动，使用 CwTree 展示可折叠标题树。
 *
 * 自身不持有文档状态：条目、文档标题、激活项与开合都由 `BsDocumentEditor` 传入，
 * 点击条目只抛出 `onSelect`，跳转与测量由 `useDocEditorOutline` 负责。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  buildDocOutlineTree,
  type DocOutlineItem,
  type DocOutlineTreeNode,
} from '@zengchaowu/shared/functions/editor/doc/docOutline'
import { CwTree } from '../CwTree'
import type { CwTreeNode } from '../CwTree/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

export interface BsDocumentOutlineProps {
  /** 大纲条目（按文档顺序） */
  items: DocOutlineItem[]
  /** 当前激活的标题 id */
  activeId?: string | null
  /** 文档标题（显示在侧栏标题下方） */
  title?: string
  /** 是否展开；默认折叠 */
  open: boolean
  /** 展开状态变化 */
  onOpenChange: (open: boolean) => void
  /** 点击某个标题 */
  onSelect: (item: DocOutlineItem) => void
}

const buttonClass =
  'inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-secondary)] shadow-sm transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]'
const closeBtnClass =
  'inline-flex h-6 w-6 items-center justify-center rounded border-0 bg-transparent text-[var(--text-color-secondary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]'

function toCwTreeNodes(nodes: readonly DocOutlineTreeNode[]): CwTreeNode[] {
  return nodes.map((node) => ({
    key: node.key,
    label: node.label,
    ...(node.children?.length ? { children: toCwTreeNodes(node.children) } : {}),
  }))
}

function collectBranchKeys(nodes: readonly DocOutlineTreeNode[], keys: Set<string>): void {
  for (const node of nodes) {
    if (node.children?.length) {
      keys.add(node.key)
      collectBranchKeys(node.children, keys)
    }
  }
}

export function BsDocumentOutline({
  items,
  activeId,
  title,
  open,
  onOpenChange,
  onSelect,
}: BsDocumentOutlineProps) {
  const t = useCommonDocEditorText()
  const treeData = useMemo<CwTreeNode[]>(
    () => toCwTreeNodes(buildDocOutlineTree(items)),
    [items],
  )
  const selectedKeys = useMemo<(string | number)[]>(
    () => (activeId ? [activeId] : []),
    [activeId],
  )

  /** 已出现过的分支 key：文档内容更新时保留用户的折叠状态，只自动展开新出现的分支 */
  const knownBranchKeysRef = useRef<Set<string>>(new Set())
  const [expandedKeys, setExpandedKeys] = useState<(string | number)[]>([])

  useEffect(() => {
    const branches = new Set<string>()
    collectBranchKeys(buildDocOutlineTree(items), branches)
    setExpandedKeys((prev) => {
      const next = prev.filter((key) => branches.has(String(key)))
      for (const key of branches) {
        if (!knownBranchKeysRef.current.has(key)) next.push(key)
      }
      return next
    })
    knownBranchKeysRef.current = branches
  }, [items])

  function handleNodeClick(node: CwTreeNode): void {
    const item = items.find((entry) => entry.id === String(node.key))
    if (item) onSelect(item)
  }

  return (
    <>
      {!open ? (
        <div className="bs-doc-outline absolute right-3 top-16 z-[var(--z-index-float)] flex flex-col items-end gap-2">
          <button
            type="button"
            className={buttonClass}
            title={t('commonDocEditor.outline')}
            aria-label={t('commonDocEditor.outline')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onOpenChange(true)}
          >
            <svg
              viewBox="0 0 16 16"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M5.5 3.5h8M5.5 8h8M5.5 12.5h8M2.5 3.5h.01M2.5 8h.01M2.5 12.5h.01" />
            </svg>
          </button>
        </div>
      ) : (
        <aside
          className="bs-doc-outline flex h-full w-64 shrink-0 flex-col overflow-hidden border-l border-[var(--border-color)] bg-[var(--bg-color-container)]"
          aria-label={t('commonDocEditor.outline')}
        >
          <div className="flex h-11 shrink-0 items-center justify-between border-b border-[var(--border-color)] px-3">
            <div className="relative flex h-full items-center text-xs font-medium text-[var(--text-color-primary)]">
              <span>{t('commonDocEditor.outline')}</span>
              <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[var(--brand-color-6)]" />
            </div>
            <button
              type="button"
              className={closeBtnClass}
              title={t('commonDocEditor.outlineCollapse')}
              aria-label={t('commonDocEditor.outlineCollapse')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onOpenChange(false)}
            >
              <svg
                viewBox="0 0 16 16"
                className="h-3.5 w-3.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
          {title ? (
            <div
              className="shrink-0 truncate px-3 pb-2 pt-3 text-sm font-semibold leading-5 text-[var(--text-color-primary)]"
              title={title}
            >
              {title}
            </div>
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto px-1 pb-3">
            <CwTree
              data={treeData}
              expandedKeys={expandedKeys}
              selectedKeys={selectedKeys}
              multiple={false}
              selectable
              switcherIcon
              expandOnClickNode={false}
              showLine={false}
              indentSize={16}
              size="small"
              onUpdateExpandedKeys={setExpandedKeys}
              onNodeClick={handleNodeClick}
            />
          </div>
        </aside>
      )}
    </>
  )
}
