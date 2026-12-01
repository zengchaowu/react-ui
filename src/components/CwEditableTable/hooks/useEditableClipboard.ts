import type { MutableRefObject, RefObject } from 'react'
import { applyClipboardGrid } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetEdits'
import { cloneWorkbook } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'
import type { CwEditableWorkbook } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import type { EditableCommitMove } from '../types'
import type { EditableCellPosition } from './useEditableGridMetrics'

/**
 * 剪贴板域：copy/cut/paste 事件、单元格复制、文本网格粘贴。
 */
export function useEditableClipboard(opts: {
  rootRef: RefObject<HTMLDivElement | null>
  previewing: boolean
  selectionRef: MutableRefObject<EditableCellPosition | null>
  anchor: () => EditableCellPosition
  cellTextAt: (row: number, col: number) => string
  commitAt: (row: number, col: number, text: string, move: EditableCommitMove) => void
  getWorkbook: () => CwEditableWorkbook
  publish: (next: CwEditableWorkbook) => void
  ensureViewCovers: (row: number, col: number) => void
  placeSelection: (row: number, col: number, reveal?: boolean) => void
}) {
  const { rootRef, selectionRef } = opts

  /** 监听绑在根节点上，只有焦点在网格内（或还没落到别处）时才接管剪贴板 */
  function clipboardOwns(event: Event) {
    const root = rootRef.current
    if (!root) return false
    const active = document.activeElement
    const inside = !!active && root.contains(active)
    const idle = !active || active === document.body || active === document.documentElement
    if (!inside && !idle) return false
    const target = event.target
    return !(
      target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')
    )
  }

  function onCopy(event: ClipboardEvent) {
    if (!clipboardOwns(event)) return
    const current = selectionRef.current ?? opts.anchor()
    event.preventDefault()
    event.clipboardData?.setData('text/plain', opts.cellTextAt(current.row, current.col))
  }

  function onCut(event: ClipboardEvent) {
    if (!clipboardOwns(event) || opts.previewing) return
    const current = selectionRef.current ?? opts.anchor()
    event.preventDefault()
    event.clipboardData?.setData('text/plain', opts.cellTextAt(current.row, current.col))
    opts.commitAt(current.row, current.col, '', 'stay')
  }

  function onPaste(event: ClipboardEvent) {
    if (!clipboardOwns(event) || opts.previewing) return
    const text = event.clipboardData?.getData('text/plain') ?? ''
    event.preventDefault()
    pasteGrid(text)
  }

  function pasteGrid(text: string) {
    const origin = selectionRef.current ?? opts.anchor()
    const next = cloneWorkbook(opts.getWorkbook())
    const sheet = next.sheets[0]
    if (!sheet) return
    const applied = applyClipboardGrid(sheet, origin.row, origin.col, text)
    if (!applied) return
    if (applied.changed) opts.publish(next)
    opts.ensureViewCovers(origin.row + applied.rows - 1, origin.col + applied.cols - 1)
    opts.placeSelection(origin.row, origin.col)
  }

  async function copyCell(row: number, col: number) {
    try {
      await navigator.clipboard.writeText(opts.cellTextAt(row, col))
    } catch {
      // 浏览器拒绝剪贴板时，Ctrl+C 仍走 copy 事件
    }
  }

  async function pasteFromClipboard() {
    try {
      pasteGrid(await navigator.clipboard.readText())
    } catch {
      // 无剪贴板权限时不改表格
    }
  }

  return { onCopy, onCut, onPaste, pasteGrid, copyCell, pasteFromClipboard }
}
