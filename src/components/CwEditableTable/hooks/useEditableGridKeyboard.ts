import type { MutableRefObject } from 'react'
import { stepFromMerge } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import type { CwEditableSelection, CwEditableSheet } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import type { EditableCellPosition } from './useEditableGridMetrics'

type StepMove = 'down' | 'up' | 'left' | 'right'

/**
 * 表格键盘域：方向键/Enter/Tab 移动、Shift+方向键扩选、Ctrl+A 全选、
 * F2 编辑、Delete 清空（范围选区清整块）、直接输入进入编辑。
 */
export function useEditableGridKeyboard(opts: {
  previewing: boolean
  selectionRef: MutableRefObject<CwEditableSelection | null>
  editingRef: MutableRefObject<boolean>
  draftRef: MutableRefObject<string>
  anchor: () => CwEditableSelection
  focusCell: () => EditableCellPosition
  getActiveSheet: () => CwEditableSheet | undefined
  setSelection: (value: CwEditableSelection) => void
  setRange: (
    anchorAt: { row: number; col: number },
    focusAt: { row: number; col: number },
    reveal?: boolean,
  ) => void
  selectAll: () => void
  clearCellOrRange: (row?: number, col?: number) => void
  setDraftValue: (value: string) => void
  setDraft: (value: string) => void
  placeSelection: (row: number, col: number, reveal?: boolean) => void
  editCell: (row: number, col: number, initial?: string, focus?: 'cell' | 'formula') => void
  undo: () => void
  redo: () => void
  focusActiveEditor: () => void
  afterRender: (callback: () => void) => void
}) {
  const { selectionRef, editingRef, draftRef } = opts

  function onGridKeydown(event: KeyboardEvent) {
    if ((event.ctrlKey || event.metaKey) && !event.altKey) {
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) opts.redo()
        else opts.undo()
        return
      }
      if (key === 'y') {
        event.preventDefault()
        opts.redo()
        return
      }
      if (key === 'a' && !editingRef.current) {
        event.preventDefault()
        opts.selectAll()
        return
      }
    }
    const current = selectionRef.current ?? opts.anchor()
    if (!selectionRef.current) opts.setSelection(current)
    const go = (row: number, col: number) => {
      event.preventDefault()
      if (editingRef.current) {
        opts.afterRender(opts.focusActiveEditor)
        return
      }
      opts.placeSelection(row, col, true)
    }
    /** Shift+方向键：锚点不动，焦点那一端按方向再走一格 */
    const extend = (move: StepMove) => {
      event.preventDefault()
      if (editingRef.current) {
        opts.afterRender(opts.focusActiveEditor)
        return
      }
      const from = opts.focusCell()
      const next = stepFromMerge(opts.getActiveSheet()?.merges ?? [], from.row, from.col, move)
      opts.setRange({ row: current.row, col: current.col }, next, true)
    }
    const merges = opts.getActiveSheet()?.merges ?? []
    if (event.key === 'ArrowDown') {
      if (event.shiftKey) return extend('down')
      const next = stepFromMerge(merges, current.row, current.col, 'down')
      return go(next.row, next.col)
    }
    if (event.key === 'ArrowUp') {
      if (event.shiftKey) return extend('up')
      const next = stepFromMerge(merges, current.row, current.col, 'up')
      return go(next.row, next.col)
    }
    if (event.key === 'ArrowRight') {
      if (event.shiftKey) return extend('right')
      const next = stepFromMerge(merges, current.row, current.col, 'right')
      return go(next.row, next.col)
    }
    if (event.key === 'ArrowLeft') {
      if (event.shiftKey) return extend('left')
      const next = stepFromMerge(merges, current.row, current.col, 'left')
      return go(next.row, next.col)
    }
    if (event.key === 'Enter') {
      const next = stepFromMerge(merges, current.row, current.col, event.shiftKey ? 'up' : 'down')
      return go(next.row, next.col)
    }
    if (event.key === 'Tab') {
      const next = stepFromMerge(merges, current.row, current.col, event.shiftKey ? 'left' : 'right')
      return go(next.row, next.col)
    }
    if (event.key === 'F2') {
      event.preventDefault()
      if (editingRef.current) {
        opts.afterRender(opts.focusActiveEditor)
        return
      }
      opts.editCell(current.row, current.col)
      return
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault()
      if (opts.previewing) return
      if (editingRef.current) {
        opts.setDraftValue(event.key === 'Backspace' ? draftRef.current.slice(0, -1) : '')
        opts.afterRender(opts.focusActiveEditor)
        return
      }
      // 范围选区清整块，单格仍按原路径提交空值
      opts.clearCellOrRange(current.row, current.col)
      return
    }
    if (
      event.key.length === 1 &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      !event.isComposing
    ) {
      event.preventDefault()
      if (editingRef.current) {
        // 输入框还没接住焦点时，数字会一格一格被替换。接在草稿后面。
        opts.setDraft(draftRef.current + event.key)
        opts.afterRender(opts.focusActiveEditor)
        return
      }
      opts.editCell(current.row, current.col, event.key)
    }
  }

  return { onGridKeydown }
}
