import type { MouseEvent as ReactMouseEvent, MutableRefObject, RefObject } from 'react'
import { showCwContextMenu } from '../../CwContextMenu'
import type { CwContextMenuItem } from '../../CwContextMenu'
import { mergeCovering } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import type {
  CwEditableGrid,
  CwEditableTableTexts,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import type { EditableCellPosition } from './useEditableGridMetrics'

/**
 * 单元格右键菜单域：命中单元格、菜单项与行/列结构操作分发。
 *
 * 工作表标签的右键菜单属于 Excel 外壳，留在 CwExcelEditor。
 */
export function useEditableContextMenu(opts: {
  rootRef: RefObject<HTMLDivElement | null>
  texts: CwEditableTableTexts
  previewing: boolean
  selectionRef: MutableRefObject<EditableCellPosition | null>
  anchor: () => EditableCellPosition
  grid: CwEditableGrid | undefined
  canUndo: () => boolean
  canRedo: () => boolean
  undo: () => void
  redo: () => void
  copyCell: (row: number, col: number) => Promise<void>
  /** 清空选区；坐标不在选区内时只清该格 */
  clearSelection: (row?: number, col?: number) => void
  /** 坐标是否落在当前选区内：区内右键不折叠选区，直接作用于整块 */
  isInsideSelection: (row: number, col: number) => boolean
  pasteFromClipboard: () => Promise<void>
  /** 当前是否可插入图片（宿主注入了上传能力且不是只读） */
  canInsertImage: () => boolean
  /** 选图并写入该格 */
  insertImage: (row: number, col: number) => void
  placeSelection: (row: number, col: number, reveal?: boolean) => void
  insertRow: (at: number) => void
  deleteRow: (at: number) => void
  insertColumn: (at: number) => void
  deleteColumn: (at: number) => void
  closeContextMenuRef: MutableRefObject<(() => void) | null>
}) {
  const { rootRef, selectionRef } = opts

  function hitCell(event: { target: EventTarget | null }) {
    const target = event.target
    if (!(target instanceof Element)) return null
    const cell = target.closest('[data-excel-row]')
    if (!(cell instanceof HTMLElement)) return null
    const row = Number(cell.dataset.excelRow)
    const col = Number(cell.dataset.excelCol)
    if (!Number.isFinite(row) || !Number.isFinite(col)) return null
    return { row, col }
  }

  function onContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target
    if (!(target instanceof Element) || !rootRef.current?.contains(target)) return
    if (target.closest('input, textarea, button, a')) return
    event.preventDefault()
    const hit = hitCell(event)
    const fallback = selectionRef.current ?? opts.anchor()
    const row = hit && hit.row >= 0 ? hit.row : fallback.row
    const col = hit && hit.col >= 0 ? hit.col : fallback.col
    // 在已框选的区域里右键时保持整块选区（Excel 行为）；区外右键才把选区移到该格
    if (!opts.isInsideSelection(row, col)) opts.placeSelection(row, col)
    const readOnly = opts.previewing
    const items: CwContextMenuItem[] = [
      { key: 'undo', label: opts.texts.undo, shortcut: 'Ctrl+Z', disabled: readOnly || !opts.canUndo() },
      {
        key: 'redo',
        label: opts.texts.redo,
        shortcut: 'Ctrl+Y',
        disabled: readOnly || !opts.canRedo(),
        dividerAfter: true,
      },
      { key: 'cut', label: opts.texts.cut, shortcut: 'Ctrl+X', disabled: readOnly },
      { key: 'copy', label: opts.texts.copy, shortcut: 'Ctrl+C' },
      {
        key: 'paste',
        label: opts.texts.paste,
        shortcut: 'Ctrl+V',
        disabled: readOnly,
      },
      {
        key: 'insert-image',
        label: opts.texts.insertImage,
        disabled: readOnly || !opts.canInsertImage(),
        dividerAfter: true,
      },
      { key: 'insert-row-above', label: opts.texts.insertRowAbove, disabled: readOnly },
      { key: 'insert-row-below', label: opts.texts.insertRowBelow, disabled: readOnly },
      { key: 'insert-col-left', label: opts.texts.insertColLeft, disabled: readOnly },
      {
        key: 'insert-col-right',
        label: opts.texts.insertColRight,
        disabled: readOnly,
        dividerAfter: true,
      },
      { key: 'clear', label: opts.texts.clear, shortcut: 'Delete', disabled: readOnly },
      { key: 'delete-row', label: opts.texts.deleteRow, danger: true, disabled: readOnly },
      { key: 'delete-col', label: opts.texts.deleteColumn, danger: true, disabled: readOnly },
    ]
    opts.closeContextMenuRef.current?.()
    const handle = showCwContextMenu({
      x: event.clientX,
      y: event.clientY,
      appearance: 'plain',
      items,
      onSelect: (key) => runContextAction(key, row, col),
      onClose: () => {
        if (opts.closeContextMenuRef.current === handle.close) {
          opts.closeContextMenuRef.current = null
        }
      },
    })
    opts.closeContextMenuRef.current = handle.close
  }

  function runContextAction(key: string, row: number, col: number) {
    if (key === 'undo') {
      opts.undo()
      return
    }
    if (key === 'redo') {
      opts.redo()
      return
    }
    if (key === 'copy') {
      void opts.copyCell(row, col)
      return
    }
    if (opts.previewing) return
    if (key === 'cut') {
      void opts.copyCell(row, col).then(() => opts.clearSelection(row, col))
      return
    }
    if (key === 'paste') {
      void opts.pasteFromClipboard()
      return
    }
    if (key === 'clear') {
      opts.clearSelection(row, col)
      return
    }
    if (key === 'insert-image') {
      opts.insertImage(row, col)
      return
    }
    const span = mergeCovering(opts.grid?.merges ?? [], row, col)
    if (key === 'insert-row-above') opts.insertRow(row)
    else if (key === 'insert-row-below') opts.insertRow(row + (span?.rowspan ?? 1))
    else if (key === 'insert-col-left') opts.insertColumn(col)
    else if (key === 'insert-col-right') opts.insertColumn(col + (span?.colspan ?? 1))
    else if (key === 'delete-row') opts.deleteRow(row)
    else if (key === 'delete-col') opts.deleteColumn(col)
  }

  return { onContextMenu }
}
