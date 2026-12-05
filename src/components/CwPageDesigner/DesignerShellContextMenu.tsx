import { createPortal } from 'react-dom'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'

/** `DesignerShellContextMenu` 的 props：画布节点右键菜单 */
export interface DesignerShellContextMenuProps {
  /** 菜单定位（视口坐标） */
  x: number
  y: number
  /** 选中节点类型（菜单头部展示） */
  nodeType: string
  /** 选中节点 id（菜单头部展示尾号） */
  nodeId: string
  /** 剪贴板有内容且选中节点在 root 子树内 */
  canPaste: boolean
  /** 选中节点在页面 root 子树内 */
  selectedInRootTree: boolean
  /** 可删除选中节点 */
  canDeleteSelected: boolean
  onPaste: () => void
  onCopy: () => void
  onDuplicate: () => void
  onCut: () => void
  onSelectRoot: () => void
  onDelete: () => void
  onClear: () => void
  onReset: () => void
  onExport: () => void
}

/**
 * 设计器画布右键菜单（Portal 到 body，避免被 overflow:hidden 裁剪）
 *
 * 从 CwPageDesignerShell 拆出的可视区块，行为与原内联实现一致。
 */
export function DesignerShellContextMenu({
  x,
  y,
  nodeType,
  nodeId,
  canPaste,
  selectedInRootTree,
  canDeleteSelected,
  onPaste,
  onCopy,
  onDuplicate,
  onCut,
  onSelectRoot,
  onDelete,
  onClear,
  onReset,
  onExport,
}: DesignerShellContextMenuProps) {
  const t = useCwText()

  return createPortal(
    <div
      className="cw-page-context-menu fixed z-[var(--z-index-toast)] w-[190px] py-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] shadow-xl text-sm"
      style={{ left: `${x}px`, top: `${y}px` }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {/* 头部 */}
      <div className="px-3 py-1.5 border-b border-[var(--border-color)] text-[0.6875rem] text-[var(--text-color-placeholder)] select-none">
        <span className="font-medium text-[var(--text-color-primary)]">{nodeType}</span>
        <span className="ml-1 opacity-60">{nodeId.slice(-6)}</span>
      </div>

      {/* 基础操作 */}
      <button className="cw-ctx-item" disabled={!canPaste} onClick={onPaste}>
        <span>{t('designer.shell.menuPaste')}</span>
        <span className="cw-ctx-shortcut">Ctrl+V</span>
      </button>
      <button className="cw-ctx-item" onClick={onCopy}>
        <span>{t('designer.shell.menuCopy')}</span>
        <span className="cw-ctx-shortcut">Ctrl+C</span>
      </button>
      <button className="cw-ctx-item" disabled={!selectedInRootTree} onClick={onDuplicate}>
        <span>{t('designer.shell.menuDuplicate')}</span>
        <span className="cw-ctx-shortcut">Ctrl+D</span>
      </button>
      <button className="cw-ctx-item" disabled={!canDeleteSelected} onClick={onCut}>
        <span>{t('designer.shell.menuCut')}</span>
        <span className="cw-ctx-shortcut">Ctrl+X</span>
      </button>

      <div className="my-1 h-px bg-[var(--border-color)]" />

      <button className="cw-ctx-item" onClick={onSelectRoot}>
        <span>{t('designer.shell.menuSelectRoot')}</span>
        <span className="cw-ctx-shortcut">Ctrl+A</span>
      </button>

      <div className="my-1 h-px bg-[var(--border-color)]" />

      <button className="cw-ctx-item is-danger" disabled={!canDeleteSelected} onClick={onDelete}>
        <span>{t('designer.shell.menuDelete')}</span>
        <span className="cw-ctx-shortcut">Delete</span>
      </button>

      <div className="my-1 h-px bg-[var(--border-color)]" />

      <button className="cw-ctx-item" onClick={onClear}>
        <span>{t('designer.shell.menuClear')}</span>
      </button>
      <button className="cw-ctx-item" onClick={onReset}>
        <span>{t('designer.shell.menuReset')}</span>
      </button>
      <button className="cw-ctx-item" onClick={onExport}>
        <span>{t('designer.shell.menuExport')}</span>
      </button>
    </div>,
    window.document.body,
  )
}