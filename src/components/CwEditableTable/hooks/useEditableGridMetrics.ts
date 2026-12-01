import { useEffect, useRef } from 'react'
import type { MutableRefObject } from 'react'
import type { CwDataTableColumn } from '../../CwDataTable'
import type {
  CwEditableSelection,
  CwEditableSheet,
  CwEditableWorkbook,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import {
  COL_WIDTH,
  GUTTER_WIDTH,
  MIN_ROW_HEIGHT,
  SHEET_ROW_HEIGHT,
  columnIndexFromKey,
  fitRowHeight,
  sumWidths,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetMetrics'
import { cloneWorkbook } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'
import { useMirroredState } from './useMirroredState'

export type EditableCellPosition = { row: number; col: number }

export interface UseEditableGridMetricsOptions {
  /** 读最新工作簿：同一事件里 publish 之后还要继续写度量，不能用渲染时的快照 */
  getWorkbook: () => CwEditableWorkbook
  getActiveSheet: () => CwEditableSheet | undefined
  editing: boolean
  draft: string
  getEditAt: () => EditableCellPosition | null
  previewing: boolean
  publish: (next: CwEditableWorkbook) => void
  scheduleMergeLayoutSync: () => void
}

/**
 * 列宽/行高布局：拖拽尺寸、行列插入删除后的度量平移。
 */
export function useEditableGridMetrics(options: UseEditableGridMetricsOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 拖过的列宽。没拖过的列用 COL_WIDTH。拖动中的那一列先记在 dragWidth，避免整表重画打断拖动。 */
  const [committedWidths, setCommittedWidths, committedWidthsRef] = useMirroredState<number[]>([])
  const [dragWidth, setDragWidth, dragWidthRef] = useMirroredState<{
    col: number
    width: number
  } | null>(null)
  /** 拖过的行高。没拖过的行用 SHEET_ROW_HEIGHT。 */
  const [committedRowHeights, setCommittedRowHeights, committedRowHeightsRef] = useMirroredState<
    number[]
  >([])
  const [dragRow, setDragRow, dragRowRef] = useMirroredState<{
    row: number
    height: number
  } | null>(null)

  const stopRowResizeRef = useRef<(() => void) | null>(null)

  useEffect(
    () => () => {
      stopRowResizeRef.current?.()
    },
    [],
  )

  function committedWidth(col: number) {
    const width = committedWidthsRef.current[col]
    return width && width > 0 ? width : COL_WIDTH
  }

  function layoutWidth(col: number) {
    const drag = dragWidthRef.current
    if (drag && drag.col === col) return drag.width
    return committedWidth(col)
  }

  function layoutLeft(col: number) {
    return GUTTER_WIDTH + sumWidths(0, col, layoutWidth)
  }

  function layoutHeight(row: number) {
    const drag = dragRowRef.current
    if (drag && drag.row === row) return drag.height
    const heights = committedRowHeightsRef.current
    const height = row < heights.length ? heights[row]! : 0
    if (height && height > 0) return height
    // 大表逐格量行高会在进入页面时卡死。没单独设过行高就用默认行高。
    if (sheetTooLargeToMeasure()) return SHEET_ROW_HEIGHT
    const current = optionsRef.current
    return fitRowHeight({
      sheet: current.getActiveSheet(),
      row,
      editing: current.editing,
      editAt: current.getEditAt(),
      draft: current.draft,
      widthAt: layoutWidth,
    })
  }

  function sheetTooLargeToMeasure() {
    const sheet = optionsRef.current.getActiveSheet()
    const rows = sheet?.cells.length ?? 0
    const cols = sheet?.cells[0]?.length ?? 0
    return rows * Math.max(cols, 1) > 40_000
  }

  function layoutRowTop(sheetRow: number, bodyStart: number) {
    let top = 0
    for (let row = bodyStart; row < sheetRow; row += 1) top += layoutHeight(row)
    return top
  }

  function layoutRowSpanHeight(row: number, span: number) {
    let height = 0
    for (let index = 0; index < span; index += 1) height += layoutHeight(row + index)
    return height
  }

  function resetColumnWidths() {
    const sheet = optionsRef.current.getWorkbook().sheets[0]
    setCommittedWidths((sheet?.colWidths ?? []).slice())
    setCommittedRowHeights((sheet?.rowHeights ?? []).slice())
    setDragWidth(null)
    setDragRow(null)
  }

  function writeSheetMetric(kind: 'col' | 'row', index: number, value: number) {
    const current = optionsRef.current
    const next = cloneWorkbook(current.getWorkbook())
    const sheet = next.sheets[0]
    if (!sheet) return
    const source = (kind === 'col' ? sheet.colWidths : sheet.rowHeights) ?? []
    const metrics = source.slice()
    while (metrics.length <= index) metrics.push(0)
    metrics[index] = value
    if (kind === 'col') sheet.colWidths = metrics
    else sheet.rowHeights = metrics
    current.publish(next)
  }

  function shiftRowHeights(at: number, count: number, insert: boolean) {
    const next = committedRowHeightsRef.current.slice()
    if (insert) next.splice(at, 0, ...Array(count).fill(SHEET_ROW_HEIGHT))
    else next.splice(at, count)
    setCommittedRowHeights(next)
    setDragRow(null)
  }

  function shiftColumnWidths(at: number, count: number, insert: boolean) {
    const next = committedWidthsRef.current.slice()
    if (insert) next.splice(at, 0, ...Array(count).fill(COL_WIDTH))
    else next.splice(at, count)
    setCommittedWidths(next)
    setDragWidth(null)
  }

  function startRowResize(row: number, event: PointerEvent) {
    if (optionsRef.current.previewing || event.button !== 0) return
    stopRowResizeRef.current?.()
    const startY = event.clientY
    const startHeight = layoutHeight(row)
    const previousCursor = document.body.style.cursor
    const previousSelect = document.body.style.userSelect
    document.body.style.cursor = 'row-resize'
    document.body.style.userSelect = 'none'
    const move = (ev: PointerEvent) => {
      setDragRow({
        row,
        height: Math.max(MIN_ROW_HEIGHT, Math.round(startHeight + ev.clientY - startY)),
      })
      optionsRef.current.scheduleMergeLayoutSync()
    }
    const end = (ev: PointerEvent) => {
      const height = Math.max(MIN_ROW_HEIGHT, Math.round(startHeight + ev.clientY - startY))
      setDragRow(null)
      const next = committedRowHeightsRef.current.slice()
      next[row] = height
      setCommittedRowHeights(next)
      writeSheetMetric('row', row, height)
      optionsRef.current.scheduleMergeLayoutSync()
      stop()
    }
    const stop = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', end)
      window.removeEventListener('pointercancel', end)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousSelect
      if (stopRowResizeRef.current === stop) stopRowResizeRef.current = null
    }
    stopRowResizeRef.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  function onColumnResizing(column: CwDataTableColumn, width: number) {
    const col = columnIndexFromKey(column.key)
    if (col == null || !Number.isFinite(width) || width <= 0) return
    setDragWidth({ col, width })
    optionsRef.current.scheduleMergeLayoutSync()
  }

  function onColumnResize(column: CwDataTableColumn, width: number) {
    const col = columnIndexFromKey(column.key)
    setDragWidth(null)
    if (col == null || !Number.isFinite(width) || width <= 0) return
    const next = committedWidthsRef.current.slice()
    next[col] = width
    setCommittedWidths(next)
    writeSheetMetric('col', col, width)
    optionsRef.current.scheduleMergeLayoutSync()
  }

  function disposeRowResize() {
    stopRowResizeRef.current?.()
    stopRowResizeRef.current = null
  }

  return {
    committedWidths,
    dragWidth,
    committedRowHeights,
    dragRow,
    committedWidth,
    layoutWidth,
    layoutLeft,
    layoutHeight,
    layoutRowTop,
    layoutRowSpanHeight,
    resetColumnWidths,
    shiftRowHeights,
    shiftColumnWidths,
    startRowResize,
    onColumnResizing,
    onColumnResize,
    disposeRowResize,
  }
}

export type EditableSelectionPosition = CwEditableSelection | null
