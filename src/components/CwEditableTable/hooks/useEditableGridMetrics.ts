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
  MIN_ROW_HEIGHT,
  SHEET_ROW_HEIGHT,
  columnIndexFromKey,
  fitRowHeight,
} from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'
import {
  committedColumnWidth,
  committedRowHeight,
  isGridTooLargeToMeasure,
  layoutColumnLeft,
  layoutColumnWidth,
  rowSpanHeight,
  rowTopOffset,
  shiftMetricValues,
  writeSheetMetricValue,
} from '@zengchaowu/shared/functions/editable-table/editableTableLayoutMetrics'
import { useMirroredState } from './useMirroredState'

export type EditableCellPosition = { row: number; col: number }

export interface UseEditableGridMetricsOptions {
  /** 读最新工作簿：同一事件里 publish 之后还要继续写度量，不能用渲染时的快照 */
  getWorkbook: () => CwEditableWorkbook
  getActiveSheet: () => CwEditableSheet | undefined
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
    return committedColumnWidth(committedWidthsRef.current, col)
  }

  function layoutWidth(col: number) {
    return layoutColumnWidth(committedWidthsRef.current, dragWidthRef.current, col)
  }

  function layoutLeft(col: number) {
    return layoutColumnLeft(committedWidthsRef.current, dragWidthRef.current, col)
  }

  function layoutHeight(row: number) {
    const drag = dragRowRef.current
    if (drag && drag.row === row) return drag.height
    const height = committedRowHeight(committedRowHeightsRef.current, row)
    if (height && height > 0) return height
    // 大表逐格量行高会在进入页面时卡死。没单独设过行高就用默认行高。
    if (sheetTooLargeToMeasure()) return SHEET_ROW_HEIGHT
    const current = optionsRef.current
    return fitRowHeight({
      sheet: current.getActiveSheet(),
      row,
      // 行高只按已提交内容算：编辑中的草稿每敲一个字都重算行高会把整表重排一遍，输入直接掉帧
      editing: false,
      editAt: null,
      draft: '',
      widthAt: layoutWidth,
    })
  }

  function sheetTooLargeToMeasure() {
    return isGridTooLargeToMeasure(optionsRef.current.getActiveSheet())
  }

  function layoutRowTop(sheetRow: number, bodyStart: number) {
    return rowTopOffset(bodyStart, sheetRow, layoutHeight)
  }

  function layoutRowSpanHeight(row: number, span: number) {
    return rowSpanHeight(row, span, layoutHeight)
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
    const next = writeSheetMetricValue(current.getWorkbook(), 0, kind, index, value)
    if (!next) return
    current.publish(next)
  }

  function shiftRowHeights(at: number, count: number, insert: boolean) {
    setCommittedRowHeights(
      shiftMetricValues(committedRowHeightsRef.current, at, count, insert, SHEET_ROW_HEIGHT),
    )
    setDragRow(null)
  }

  function shiftColumnWidths(at: number, count: number, insert: boolean) {
    setCommittedWidths(
      shiftMetricValues(committedWidthsRef.current, at, count, insert, COL_WIDTH),
    )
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
