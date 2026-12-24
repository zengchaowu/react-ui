import type { MutableRefObject, RefObject } from 'react'
import { applyClipboardGrid } from '@zengchaowu/shared/functions/editable-table/editableTableSheetEdits'
import { pickImageFile } from '@zengchaowu/shared/functions/editable-table/editableTableCellContent'
import { cloneWorkbook } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import type { CwEditableSelection, CwEditableWorkbook } from '@zengchaowu/ui-shared/components/CwEditableTable/types'

/**
 * 剪贴板域：copy/cut/paste 事件、选区复制、文本网格粘贴。
 *
 * 复制 / 剪切按选区矩形导出 TSV（多格），粘贴仍落在活动单元格。
 */
export function useEditableClipboard(opts: {
  rootRef: RefObject<HTMLDivElement | null>
  previewing: boolean
  selectionRef: MutableRefObject<CwEditableSelection | null>
  anchor: () => { row: number; col: number }
  cellTextAt: (row: number, col: number) => string
  /** 选区文本：范围导出 TSV，单格给原始文本 */
  copyText: () => string
  /** 坐标是否在当前选区内 */
  isInsideSelection: (row: number, col: number) => boolean
  /** 清空选区（坐标不在选区内时只清该格） */
  clearSelection: (row?: number, col?: number) => void
  getWorkbook: () => CwEditableWorkbook
  publish: (next: CwEditableWorkbook) => void
  ensureViewCovers: (row: number, col: number) => void
  placeSelection: (row: number, col: number, reveal?: boolean) => void
  /** 剪贴板里是图片时交给图片域（上传并写入格子） */
  insertImageFile?: (file: File, row: number, col: number) => void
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
    event.preventDefault()
    event.clipboardData?.setData('text/plain', opts.copyText())
  }

  function onCut(event: ClipboardEvent) {
    if (!clipboardOwns(event) || opts.previewing) return
    event.preventDefault()
    event.clipboardData?.setData('text/plain', opts.copyText())
    opts.clearSelection()
  }

  function onPaste(event: ClipboardEvent) {
    if (!clipboardOwns(event) || opts.previewing) return
    // 截图 / 图片文件优先：粘贴图片写入当前活动单元格，文本粘贴保持原样
    const image = pickImageFile(event.clipboardData?.files as unknown as { type: string }[] | null)
    if (image && opts.insertImageFile) {
      const origin = selectionRef.current ?? opts.anchor()
      event.preventDefault()
      opts.insertImageFile(image as unknown as File, origin.row, origin.col)
      return
    }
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

  /** 右键菜单 / 工具栏复制：坐标在选区内时复制整块 */
  async function copyCell(row: number, col: number) {
    const text = opts.isInsideSelection(row, col) ? opts.copyText() : opts.cellTextAt(row, col)
    try {
      await navigator.clipboard.writeText(text)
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
