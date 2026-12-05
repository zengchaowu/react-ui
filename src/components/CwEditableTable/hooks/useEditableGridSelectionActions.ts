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
  selectionLabel as formatSelectionLabel,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetMetrics'
import {
  formatCell,
  mergeCovering,
  stepFromMerge,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'
import { writeCellDraft } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetEdits'
import { cloneWorkbook } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'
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

  function editCell(row: number, col: number, initial?: string, focus: 'cell' | 'formula' = 'cell') {
    if (previewing) return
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
    return formatSelectionLabel(selection.row, selection.col, getActiveSheet().merges)
  }

  return {
    focusGrid,
    updateSelection,
    refreshGrid,
    cellTextAt,
    anchor,
    setDraft,
    placeSelection,
    selectCell,
    editCell,
    cancelEdit,
    commitAt,
    selectionLabel,
  }
}

export type EditableGridSelectionActions = ReturnType<typeof useEditableGridSelectionActions>