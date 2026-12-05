import { useRef } from 'react'
import type { ComponentNode } from '@zengchaowu/page-dsl'
import { useCommonDevtoolText as useCwText } from '../../i18n/domains/commonDevtool'
import { cloneNode, locateNode } from './story-helpers/dsl'

/** `useDesignerNodeOperations` 的注入项 */
export interface UseDesignerNodeOperationsDeps {
  /** 只读：所有写操作直接忽略 */
  readonly: boolean
  /** 读取当前页面 root */
  getRoot: () => ComponentNode
  /** 读取当前选中节点 */
  getSelectedNode: () => ComponentNode | null
  /** 读取当前选中 id */
  getSelectedId: () => string | null
  /** 写入选中 id */
  setSelectedId: (id: string | null) => void
  /** 当前选中节点是否可删除 */
  canDeleteSelected: boolean
  /** 删除节点（含 toast） */
  removeNode: (id: string) => void
  /** 记录一步并触发重渲染 + 持久化通知 */
  applyChange: (label: string, apply: () => void) => void
  /** 轻提示 */
  flashToast: (text: string, kind?: 'ok' | 'warn') => void
}

/** 设计器节点剪贴板操作 */
export interface DesignerNodeOperations {
  /** 剪贴板内容（工具栏 / 快捷键据此判断可用态） */
  clipboardRef: { current: ComponentNode | null }
  /** 清空剪贴板 */
  clearClipboard: () => void
  deleteSelected: () => void
  copySelected: () => void
  pasteAfterSelected: () => void
  cutSelected: () => void
  duplicateSelected: () => void
}

/**
 * 设计器节点级操作：删除 / 复制 / 剪切 / 粘贴 / 原地复制
 *
 * 剪贴板随 hook 生命周期保存在 ref 中，与页签切换无关（切换页面由 Shell 主动清空）。
 *
 * @param deps 注入项：只读标记、DSL 读写与提示能力
 * @returns 剪贴板与五个节点操作
 */
export function useDesignerNodeOperations(
  deps: UseDesignerNodeOperationsDeps,
): DesignerNodeOperations {
  const t = useCwText()
  const clipboardRef = useRef<ComponentNode | null>(null)

  function clearClipboard(): void {
    clipboardRef.current = null
  }

  function deleteSelected(): void {
    if (deps.readonly) return
    const selectedId = deps.getSelectedId()
    if (!deps.canDeleteSelected || !selectedId) return
    const type = deps.getSelectedNode()?.type
    deps.removeNode(selectedId)
    deps.flashToast(t('designer.shell.toastDeleted', { type: type ?? '' }))
  }

  function copySelected(): void {
    const selectedNode = deps.getSelectedNode()
    if (!selectedNode) return
    clipboardRef.current = cloneNode(selectedNode)
    deps.flashToast(t('designer.shell.toastCopied', { type: selectedNode.type }))
  }

  function pasteAfterSelected(): void {
    if (deps.readonly) return
    const selectedId = deps.getSelectedId()
    if (!selectedId || !clipboardRef.current) return
    const found = locateNode(deps.getRoot(), selectedId)
    if (!found) return
    const node = cloneNode(clipboardRef.current)
    deps.applyChange(t('designer.shell.commitPasteComponent'), () => {
      found.list.splice(found.index + 1, 0, node)
    })
    deps.setSelectedId(node.id)
    deps.flashToast(t('designer.shell.toastPasted', { type: node.type }))
  }

  function cutSelected(): void {
    if (deps.readonly) return
    const selectedNode = deps.getSelectedNode()
    if (!selectedNode || !deps.canDeleteSelected) return
    clipboardRef.current = cloneNode(selectedNode)
    const type = selectedNode.type
    deleteSelected()
    deps.flashToast(t('designer.shell.toastCut', { type }))
  }

  function duplicateSelected(): void {
    if (deps.readonly) return
    const selectedNode = deps.getSelectedNode()
    const selectedId = deps.getSelectedId()
    if (!selectedNode || !selectedId) return
    const found = locateNode(deps.getRoot(), selectedId)
    if (!found) return
    const node = cloneNode(selectedNode)
    deps.applyChange(t('designer.shell.commitDuplicateNode'), () => {
      found.list.splice(found.index + 1, 0, node)
    })
    deps.setSelectedId(node.id)
    deps.flashToast(t('designer.shell.toastDuplicated', { type: node.type }))
  }

  return {
    clipboardRef,
    clearClipboard,
    deleteSelected,
    copySelected,
    pasteAfterSelected,
    cutSelected,
    duplicateSelected,
  }
}