/**
 * 可编辑网格的选区与编辑动作：落选区、进/退编辑、提交草稿、刷新重画。
 *
 * 依赖注入项：内核状态（镜像 ref 与 setter）、工作簿读写、可视范围与绘制调度，
 * 保证剪切板 / 结构操作 / 键盘 / 右键菜单共用同一套动作语义。
 */
import type { MutableRefObject, RefObject } from 'react'
import type {
  CwEditableSelection,
  CwEditableSheet,
  CwEditableWorkbook,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import {
  anchorCell,
} from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'
import {
  formatCell,
  mergeCovering,
  stepFromMerge,
} from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import { writeCellDraft } from '@zengchaowu/shared/functions/editable-table/editableTableSheetEdits'
import { cellHasImage } from '@zengchaowu/shared/functions/editable-table/editableTableCellContent'
import { cloneWorkbook } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import {
  clearRect,
  expandRectWithMerges,
  rectContains,
  rectIsRange,
  rectLabel,
  rectToText,
  selectionRect as toRect,
  sheetRect,
} from '@zengchaowu/shared/functions/editable-table/editableTableSelection'
import type { EditableCommitMove, EditableDraftStore } from '../types'

export interface UseEditableGridSelectionActionsOptions {
  previewing: boolean
  headerRow: boolean
  contentLayout: boolean
  rootRef: RefObject<HTMLDivElement | null>
  getActiveSheet: () => CwEditableSheet
  getWorkbook: () => CwEditableWorkbook
  publish: (next: CwEditableWorkbook) => void
  /** 视口内的行数（fill 布局至少铺满一屏） */
  viewRowsRef: MutableRefObject<number>
  /** 当前渲染的列数（含合并块撑出来的列） */
  sheetColCount: () => number
  editingRef: MutableRefObject<boolean>
  selectionRef: MutableRefObject<CwEditableSelection | null>
  editAtRef: MutableRefObject<CwEditableSelection | null>
  draftStore: EditableDraftStore
  setSelection: (next: CwEditableSelection | null) => void
  setEditing: (next: boolean) => void
  setTypeover: (next: string | null) => void
  setEditFocus: (next: 'cell' | 'formula') => void
  setGridEpoch: (next: number | ((prev: number) => number)) => void
  onSelectionChange?: (selection: CwEditableSelection | null) => void
  /** 进入编辑前把目标单元格滚进可视范围 */
  ensureViewCovers: (row: number, col: number) => void
  /** 落选区后把选中框滚到可见处 */
  scheduleReveal: (row: number, col: number) => void
}

export function useEditableGridSelectionActions(
  options: UseEditableGridSelectionActionsOptions,
) {
  const {
    previewing,
    headerRow,
    rootRef,
    getActiveSheet,
    getWorkbook,
    publish,
    viewRowsRef,
    sheetColCount,
    editingRef,
    selectionRef,
    editAtRef,
    draftStore,
    setSelection,
    setEditing,
    setTypeover,
    setEditFocus,
    setGridEpoch,
    onSelectionChange,
    ensureViewCovers,
    scheduleReveal,
  } = options

  function focusGrid() {
    const root = rootRef.current
    if (!root || document.activeElement === root) return
    root.focus({ preventScroll: true })
  }

  function updateSelection(next: CwEditableSelection | null) {
    setSelection(next)
    onSelectionChange?.(next ? { ...next } : null)
  }

  function refreshGrid() {
    const current = selectionRef.current
    editAtRef.current = editingRef.current && current ? { row: current.row, col: current.col } : null
    setGridEpoch((epoch) => epoch + 1)
  }

  function gridSize() {
    return {
      width: sheetColCount(),
      height: Math.max(viewRowsRef.current, getActiveSheet().cells.length || 1),
    }
  }

  /** 单元格显示文本：合并块取锚点单元格 */
  function cellTextAt(row: number, col: number) {
    const sheet = getActiveSheet()
    const merge = mergeCovering(sheet.merges, row, col)
    const targetRow = merge?.row ?? row
    const targetCol = merge?.col ?? col
    return formatCell(sheet.cells[targetRow]?.[targetCol] ?? null)
  }

  function anchor(): CwEditableSelection {
    return anchorCell(headerRow, getActiveSheet().cells.length)
  }

  function setDraft(value: string) {
    draftStore.set(value)
  }

  /** 选区矩形：与选区相交的合并块整块并入 */
  function selectionRect(): ReturnType<typeof expandRectWithMerges> | null {
    const current = selectionRef.current
    if (!current) return null
    return expandRectWithMerges(toRect(current), getActiveSheet().merges ?? [])
  }

  /** 框选的另一端（没有框选时就是活动单元格） */
  function focusCell() {
    const current = selectionRef.current
    if (!current) return { row: 0, col: 0 }
    return { row: current.focusRow ?? current.row, col: current.focusCol ?? current.col }
  }

  /** 复制用文本：范围选区导出 TSV，单格仍是原始文本 */
  function copySelectionText() {
    const rect = selectionRect()
    if (!rect) {
      const at = anchor()
      return cellTextAt(at.row, at.col)
    }
    const sheet = getActiveSheet()
    return rectIsRange(rect) ? rectToText(sheet, rect) : cellTextAt(rect.rowStart, rect.colStart)
  }

  /** 坐标是否落在当前选区内（右键菜单 / 工具栏判断是否作用于整块） */
  function isInsideSelection(row: number, col: number) {
    const rect = selectionRect()
    return !!rect && rectContains(rect, row, col)
  }

  function placeSelection(row: number, col: number, reveal = false) {
    const { width, height } = gridSize()
    const clamped = {
      row: Math.min(Math.max(0, row), Math.max(0, height - 1)),
      col: Math.min(Math.max(0, col), Math.max(0, width - 1)),
    }
    const covered = mergeCovering(getActiveSheet().merges, clamped.row, clamped.col)
    const next = covered ? { row: covered.row, col: covered.col } : clamped
    const wasEditing = editingRef.current
    updateSelection(next)
    setEditing(false)
    setTypeover(null)
    if (wasEditing) refreshGrid()
    focusGrid()
    if (reveal) scheduleReveal(next.row, next.col)
  }

  function selectCell(row: number, col: number) {
    placeSelection(row, col)
  }

  /**
   * 落一个范围选区：锚点固定，焦点跟着拖拽 / Shift 移动。
   * 两端落在合并块里时归一化到整块，避免选区切进合并块中间。
   */
  function setRange(
    anchorAt: { row: number; col: number },
    focusAt: { row: number; col: number },
    reveal = false,
  ) {
    const { width, height } = gridSize()
    const clamp = (row: number, col: number) => ({
      row: Math.min(Math.max(0, row), Math.max(0, height - 1)),
      col: Math.min(Math.max(0, col), Math.max(0, width - 1)),
    })
    const merges = getActiveSheet().merges
    const start = clamp(anchorAt.row, anchorAt.col)
    const startMerge = mergeCovering(merges, start.row, start.col)
    const end = clamp(focusAt.row, focusAt.col)
    const endMerge = mergeCovering(merges, end.row, end.col)
    const head = startMerge ? { row: startMerge.row, col: startMerge.col } : start
    const tail = endMerge
      ? { row: endMerge.row + endMerge.rowspan - 1, col: endMerge.col + endMerge.colspan - 1 }
      : end
    const next: CwEditableSelection = { row: head.row, col: head.col }
    if (tail.row !== head.row || tail.col !== head.col) {
      next.focusRow = tail.row
      next.focusCol = tail.col
    }
    const wasEditing = editingRef.current
    updateSelection(next)
    setEditing(false)
    setTypeover(null)
    if (wasEditing) refreshGrid()
    focusGrid()
    if (reveal) scheduleReveal(tail.row, tail.col)
  }

  /** Ctrl+A：整张网格 */
  function selectAll() {
    const rect = sheetRect(getActiveSheet())
    updateSelection({
      row: rect.rowStart,
      col: rect.colStart,
      focusRow: rect.rowEnd,
      focusCol: rect.colEnd,
    })
    setEditing(false)
    refreshGrid()
    focusGrid()
  }

  /**
   * 清空选区（Delete / 剪切 / 右键清空）。
   * 传了坐标且落在当前选区内时清整块，否则只清那一格。
   */
  function clearCellOrRange(row?: number, col?: number) {
    if (previewing) return
    const rect = selectionRect()
    if (rect && (row == null || col == null || rectContains(rect, row, col))) {
      const next = cloneWorkbook(getWorkbook())
      const sheet = next.sheets[0]
      if (!sheet) return
      if (!clearRect(sheet, rect)) return
      publish(next)
      return
    }
    if (row != null && col != null) commitAt(row, col, '', 'stay')
  }

  function editCell(row: number, col: number, initial?: string, focus: 'cell' | 'formula' = 'cell') {
    if (previewing) return
    // 图片格没有文本可编辑：F2 / 回车进编辑时保持原样，别把图清成空串；直接打字仍按覆盖处理
    if (initial == null) {
      const imageMerge = mergeCovering(getActiveSheet().merges, row, col)
      const imageValue = getActiveSheet().cells[imageMerge?.row ?? row]?.[imageMerge?.col ?? col] ?? null
      if (cellHasImage(imageValue)) return
    }
    ensureViewCovers(row, col)
    const covered = mergeCovering(getActiveSheet().merges, row, col)
    updateSelection(covered ? { row: covered.row, col: covered.col } : { row, col })
    setDraft(initial ?? cellTextAt(row, col))
    setTypeover(initial ?? null)
    setEditFocus(focus)
    setEditing(true)
    refreshGrid()
  }

  function cancelEdit() {
    setEditing(false)
    setTypeover(null)
    draftStore.set('')
    refreshGrid()
    focusGrid()
  }

  function commitAt(row: number, col: number, text: string, move: EditableCommitMove) {
    const next = cloneWorkbook(getWorkbook())
    const sheet = next.sheets[0]
    if (!sheet) return
    if (writeCellDraft(sheet, row, col, text)) publish(next)
    const target = move === 'stay' ? { row, col } : stepFromMerge(sheet.merges, row, col, move)
    placeSelection(target.row, target.col, move !== 'stay')
  }

  /** 选区文案（如 `A1` / `A1:B2`），编辑栏左侧展示 */
  function selectionLabel(selection: CwEditableSelection | null) {
    if (!selection) return ''
    const rect = expandRectWithMerges(toRect(selection), getActiveSheet().merges ?? [])
    return rectLabel(rect)
  }

  return {
    focusGrid,
    updateSelection,
    refreshGrid,
    cellTextAt,
    anchor,
    setDraft,
    selectionRect,
    focusCell,
    copySelectionText,
    isInsideSelection,
    placeSelection,
    selectCell,
    setRange,
    selectAll,
    clearCellOrRange,
    editCell,
    cancelEdit,
    commitAt,
    selectionLabel,
  }
}

export type EditableGridSelectionActions = ReturnType<typeof useEditableGridSelectionActions>
