import { useEffect, useState } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import {
  isBsDocumentNodeInSelection,
  isBsDocumentNodeSolelySelected,
} from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/nodeSelection'

export interface BsDocumentNodeSelectionState {
  /** 整块单独选中：显示工具栏与手柄 */
  solelySelected: boolean
  /** 落在当前选区内：只显示蓝色选中框（全选时也保留） */
  inSelection: boolean
}

/**
 * 节点选中态：整块选中 / 落在选区内。
 *
 * 不能直接用 NodeView 的 `selected` prop：ProseMirror 在同步渲染阶段回调 update，
 * 此时 `editor.state` 还没提交，读出来的是上一次的选区；React 又不像 Vue 那样把
 * 渲染推迟到微任务，全选 / 切换选区时就会残留手柄与工具栏。
 * 这里改为在 editor 事务提交后同步，保证 nodeView 与真实选区一致。
 */
export function useBsDocumentNodeSelection(
  editor: Editor,
  getPos: () => number,
): BsDocumentNodeSelectionState {
  const read = () => {
    const pos = getPos()
    return {
      solelySelected: isBsDocumentNodeSolelySelected(editor, pos),
      inSelection: isBsDocumentNodeInSelection(editor, pos),
    }
  }
  const [state, setState] = useState(read)

  useEffect(() => {
    const sync = () => setState(read())
    sync()
    editor.on('transaction', sync)
    editor.on('selectionUpdate', sync)
    return () => {
      editor.off('transaction', sync)
      editor.off('selectionUpdate', sync)
    }
  }, [editor, getPos])

  return state
}
