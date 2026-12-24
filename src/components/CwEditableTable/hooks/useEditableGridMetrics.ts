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

  /** 拖过的列宽。没拖过的列用 COL_WIDTH。拖动中用参考线预览，松手才写这里。 */
  const [committedWidths, setCommittedWidths, committedWidthsRef] = useMirroredState<number[]>([])
  /** 拖过的行高。没拖过的行用 SHEET_ROW_HEIGHT。拖动中用参考线预览，松手才写这里。 */
  const [committedRowHeights, setCommittedRowHeights, committedRowHeightsRef] = useMirroredState<
    number[]
  >([])

  const stopRowResizeRef = useRef<(() => void) | null>(null)

  useEffect(
    () => () => {
      stopRowResizeRef.current?.()
      removeRowResizeGuide()
      removeColumnResizeGuide()
    },
    [],
  )

  function committedWidth(col: number) {
    return committedColumnWidth(committedWidthsRef.current, col)
  }

  function layoutWidth(col: number) {
    return layoutColumnWidth(committedWidthsRef.current, null, col)
  }

  function layoutLeft(col: number) {
    return layoutColumnLeft(committedWidthsRef.current, null, col)
  }

  function layoutHeight(row: number) {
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

  function isSameMetricValues(a: readonly number[], b: readonly number[]): boolean {
    if (a.length !== b.length) return false
    for (let index = 0; index < a.length; index += 1) {
      if (a[index] !== b[index]) return false
    }
    return true
  }

  function resetColumnWidths() {
    const sheet = optionsRef.current.getWorkbook().sheets[0]
    // 内容没变就不换新数组：换引用会让整张表重渲染一次，落高之后宿主回写同一份数据时这次重渲染完全是白跑的
    const nextWidths = sheet?.colWidths ?? []
    const nextHeights = sheet?.rowHeights ?? []
    if (!isSameMetricValues(committedWidthsRef.current, nextWidths)) {
      setCommittedWidths(nextWidths.slice())
    }
    if (!isSameMetricValues(committedRowHeightsRef.current, nextHeights)) {
      setCommittedRowHeights(nextHeights.slice())
    }
  }

  function writeSheetMetric(kind: 'col' | 'row', index: number, value: number) {
    const current = optionsRef.current
    // 拖拽落点可能与已有值相同：此时回写会让宿主整本工作簿重建一次，必须跳过
    const sheet = current.getActiveSheet()
    const previous = (kind === 'col' ? sheet?.colWidths : sheet?.rowHeights)?.[index] ?? 0
    if (previous === value) return
    const next = writeSheetMetricValue(current.getWorkbook(), 0, kind, index, value)
    if (!next) return
    current.publish(next)
  }

  function shiftRowHeights(at: number, count: number, insert: boolean) {
    setCommittedRowHeights(
      shiftMetricValues(committedRowHeightsRef.current, at, count, insert, SHEET_ROW_HEIGHT),
    )
  }

  function shiftColumnWidths(at: number, count: number, insert: boolean) {
    setCommittedWidths(
      shiftMetricValues(committedWidthsRef.current, at, count, insert, COL_WIDTH),
    )
  }

  /**
   * 拖行高时只挪一条参考线，松手才写行高。
   *
   * 每来一次 pointermove 就改行高状态会把整张表（上千行 × 每行几十个格子）
   * 重新渲染一遍，拖起来必然卡；参考线是纯 DOM 写入，跟渲染无关。
   */
  function moveRowResizeGuide(clientY: number) {
    let guide = document.querySelector<HTMLDivElement>('[data-role="row-resize-guide"]')
    if (!guide) {
      guide = document.createElement('div')
      guide.setAttribute('data-role', 'row-resize-guide')
      guide.style.cssText = [
        'position:fixed',
        'left:0',
        'right:0',
        'height:0',
        'border-top:2px solid var(--brand-color-6)',
        'pointer-events:none',
        'z-index:var(--z-index-float)',
      ].join(';')
      document.body.appendChild(guide)
    }
    guide.style.top = `${clientY}px`
  }

  function removeRowResizeGuide() {
    document.querySelector('[data-role="row-resize-guide"]')?.remove()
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
    moveRowResizeGuide(event.clientY)
    const move = (ev: PointerEvent) => {
      moveRowResizeGuide(ev.clientY)
    }
    const end = (ev: PointerEvent) => {
      const height = Math.max(MIN_ROW_HEIGHT, Math.round(startHeight + ev.clientY - startY))
      removeRowResizeGuide()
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
      removeRowResizeGuide()
      if (stopRowResizeRef.current === stop) stopRowResizeRef.current = null
    }
    stopRowResizeRef.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', end)
    window.addEventListener('pointercancel', end)
  }

  /**
   * 拖列宽时也只挪参考线，松手才写列宽。
   *
   * 每来一次 pointermove 就改列宽状态会把整张表（上千行 × 每行几十个格子）
   * 重新渲染一遍；参考线是纯 DOM 写入，跟渲染无关。
   */
  let columnResizeOrigin: { left: number; top: number; height: number } | null = null

  function moveColumnResizeGuide(col: number, width: number) {
    if (!columnResizeOrigin) {
      const cell = document.querySelector<HTMLElement>(`[data-excel-col="${col}"]`)
      const host = cell?.closest<HTMLElement>('.cw-editable-table')
      if (!cell || !host) return
      const cellRect = cell.getBoundingClientRect()
      const hostRect = host.getBoundingClientRect()
      // 用首格实测位置换算出内容原点：行号列与横向滚动都已包含在内
      columnResizeOrigin = {
        left: cellRect.left - layoutLeft(col),
        top: hostRect.top,
        height: hostRect.height,
      }
    }
    let guide = document.querySelector<HTMLDivElement>('[data-role="column-resize-guide"]')
    if (!guide) {
      guide = document.createElement('div')
      guide.setAttribute('data-role', 'column-resize-guide')
      guide.style.cssText = [
        'position:fixed',
        'width:0',
        'border-left:2px solid var(--brand-color-6)',
        'pointer-events:none',
        'z-index:var(--z-index-float)',
      ].join(';')
      document.body.appendChild(guide)
    }
    const origin = columnResizeOrigin
    guide.style.top = `${origin.top}px`
    guide.style.height = `${origin.height}px`
    guide.style.left = `${origin.left + layoutLeft(col) + width}px`
  }

  function removeColumnResizeGuide() {
    document.querySelector('[data-role="column-resize-guide"]')?.remove()
    columnResizeOrigin = null
  }

  function onColumnResizing(column: CwDataTableColumn, width: number) {
    const col = columnIndexFromKey(column.key)
    if (col == null || !Number.isFinite(width) || width <= 0) return
    moveColumnResizeGuide(col, width)
  }

  function onColumnResize(column: CwDataTableColumn, width: number) {
    const col = columnIndexFromKey(column.key)
    removeColumnResizeGuide()
    if (col == null || !Number.isFinite(width) || width <= 0) return
    if (committedWidthsRef.current[col] === width) {
      optionsRef.current.scheduleMergeLayoutSync()
      return
    }
    const next = committedWidthsRef.current.slice()
    next[col] = width
    setCommittedWidths(next)
    writeSheetMetric('col', col, width)
    optionsRef.current.scheduleMergeLayoutSync()
  }

  function disposeRowResize() {
    stopRowResizeRef.current?.()
    stopRowResizeRef.current = null
    removeRowResizeGuide()
    removeColumnResizeGuide()
  }

  return {
    committedWidths,
    committedRowHeights,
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
