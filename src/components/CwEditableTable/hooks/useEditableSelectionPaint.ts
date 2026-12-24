import type { MutableRefObject, RefObject } from 'react'
import {
  GUTTER_WIDTH,
  scrollSpanIntoView,
  sumWidths,
} from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'
import {
  expandRectWithMerges,
  rectContains,
  rectIsRange,
  selectionRect,
} from '@zengchaowu/shared/functions/editable-table/editableTableSelection'
import { mergeCovering } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import { editableTableBase } from '@zengchaowu/ui-shared/components/CwEditableTable/styles'
import type { CwEditableSelection, CwEditableSheet } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import type { EditableCellPosition } from './useEditableGridMetrics'

const CELL_ON = editableTableBase.cellSelected.split(/\s+/).filter(Boolean)
const MERGE_ON = editableTableBase.mergeSelected.split(/\s+/).filter(Boolean)
const AXIS_ON = editableTableBase.axisSelected.split(/\s+/).filter(Boolean)

type PendingFrame = { row: number | null; col: number | null; scroll: boolean } | null

/**
 * 选中框绘制 / 滚动跟随 / 按帧合并滚动。
 *
 * 这些逻辑只碰 DOM 与布局访问器，不参与 React 渲染，单独成 hook 避免主组件膨胀。
 * 单格选区沿用原样式（2px 内描边）；范围选区给每格打底色，并按矩形边界写 `data-excel-edge`，
 * 边框由 `editable-grid.css` 的伪元素画，避免逐格算 box-shadow 组合。
 */
export function useEditableSelectionPaint(opts: {
  rootRef: RefObject<HTMLDivElement | null>
  headerRow: boolean
  paintedRef: MutableRefObject<HTMLElement[]>
  ignoreEdgeGrowRef: MutableRefObject<number>
  frameHandleRef: MutableRefObject<number>
  pendingFrameRef: MutableRefObject<PendingFrame>
  getActiveSheet: () => CwEditableSheet | undefined
  getSelection: () => CwEditableSelection | null
  sheetViewport: () => HTMLElement | null
  layoutRowTop: (row: number, bodyStart: number) => number
  layoutRowSpanHeight: (row: number, span: number) => number
  layoutHeight: (row: number) => number
  layoutLeft: (col: number) => number
  layoutWidth: (col: number) => number
  syncColumnWindow: (scrollLeft: number) => void
  /** 不画选中框的格子：返回坐标表示跳过该格（编辑中），'all' 表示整体不画（失焦） */
  skipCell?: () => EditableCellPosition | 'all' | null
}) {
  const { rootRef, paintedRef, ignoreEdgeGrowRef, frameHandleRef, pendingFrameRef } = opts

  /** 清掉已经画上的选中框：selection 为空时 schedulePaint 不会重绘，必须能主动清 */
  function clearPaint() {
    for (const el of paintedRef.current) {
      el.removeAttribute('data-excel-on')
      el.removeAttribute('data-excel-in')
      el.removeAttribute('data-excel-edge')
      el.classList.remove(...CELL_ON, ...MERGE_ON, ...AXIS_ON)
    }
    paintedRef.current = []
  }

  function paintSingle(root: HTMLElement, row: number, col: number, skip: EditableCellPosition | null) {
    const mark = (selector: string, classes: string[], edges?: string) => {
      const el = root.querySelector(selector)
      if (!(el instanceof HTMLElement)) return
      el.setAttribute('data-excel-on', '1')
      if (edges) el.setAttribute('data-excel-edge', edges)
      if (classes.length) el.classList.add(...classes)
      paintedRef.current.push(el)
    }
    const sheet = opts.getActiveSheet()
    const merge = mergeCovering(sheet?.merges ?? [], row, col)
    const rowStart = merge?.row ?? row
    const rowEnd = merge ? merge.row + merge.rowspan : row + 1
    const colStart = merge?.col ?? col
    const colEnd = merge ? merge.col + merge.colspan : col + 1
    for (let index = rowStart; index < rowEnd; index += 1) {
      mark(`[data-excel-row="${index}"][data-excel-col="-1"]`, AXIS_ON)
    }
    for (let index = colStart; index < colEnd; index += 1) {
      mark(`[data-excel-row="-1"][data-excel-col="${index}"]`, AXIS_ON)
    }
    const anchorRow = merge?.row ?? row
    const anchorCol = merge?.col ?? col
    const skipHere = skip?.row === anchorRow && skip?.col === anchorCol
    if (merge) {
      if (skipHere) return
      root.querySelectorAll(`[data-excel-merge="${anchorRow}:${anchorCol}"]`).forEach((node) => {
        if (!(node instanceof HTMLElement)) return
        node.setAttribute('data-excel-on', '1')
        node.classList.add(...MERGE_ON)
        paintedRef.current.push(node)
      })
    } else if (!skipHere) {
      // 单格也用「四条边」这套画法：它的 z-index 高于行底线，
      // 否则底部 1px 会被下一行/本行的分割线盖住（选中框看起来缺一角）。
      mark(`[data-excel-row="${row}"][data-excel-col="${col}"]`, [], 't b l r')
    }
  }

  function paintSelection() {
    const root = rootRef.current
    const current = opts.getSelection()
    if (!root || !current) return
    clearPaint()
    const skip = opts.skipCell?.() ?? null
    if (skip === 'all') return
    const merges = opts.getActiveSheet()?.merges ?? []
    const rect = expandRectWithMerges(selectionRect(current), merges)
    if (!rectIsRange(rect)) {
      paintSingle(root, current.row, current.col, skip)
      return
    }
    const markAxis = (selector: string) => {
      const el = root.querySelector(selector)
      if (!(el instanceof HTMLElement)) return
      el.setAttribute('data-excel-on', '1')
      el.classList.add(...AXIS_ON)
      paintedRef.current.push(el)
    }
    for (let row = rect.rowStart; row <= rect.rowEnd; row += 1) {
      markAxis(`[data-excel-row="${row}"][data-excel-col="-1"]`)
    }
    for (let col = rect.colStart; col <= rect.colEnd; col += 1) {
      markAxis(`[data-excel-row="-1"][data-excel-col="${col}"]`)
    }
    // 可视范围内的格子逐格打底；矩形边界上的格子额外标出该画的边。
    // 框选时起始格不做任何特殊处理，整块只有一个视觉状态。
    // 只扫一遍 DOM（渲染出来的行/列有限），不按整块矩形的行列数循环。
    const nodes = root.querySelectorAll('[data-excel-row][data-excel-col]')
    nodes.forEach((node) => {
      if (!(node instanceof HTMLElement)) return
      const row = Number(node.getAttribute('data-excel-row'))
      const col = Number(node.getAttribute('data-excel-col'))
      if (!Number.isInteger(row) || !Number.isInteger(col)) return
      if (!rectContains(rect, row, col)) return
      // 合并块由下面的浮层循环单独处理（浮层格子自带整块尺寸，边框要按整块算）
      const surface = node.getAttribute('data-excel-grid')
      if (surface === 'covered' || surface === 'merge') return
      if (skip && skip.row === row && skip.col === col) return
      paintedRef.current.push(node)
      const edges: string[] = []
      if (row === rect.rowStart) edges.push('t')
      if (row === rect.rowEnd) edges.push('b')
      if (col === rect.colStart) edges.push('l')
      if (col === rect.colEnd) edges.push('r')
      node.setAttribute('data-excel-in', '1')
      if (edges.length) node.setAttribute('data-excel-edge', edges.join(' '))
    })
    // 合并块与选区相交时整块高亮，同样不区分谁是起始格。
    // 浮层节点先扫一遍建索引：按合并块逐个 querySelectorAll 在合并块多的表里会拖慢每帧重绘。
    const mergeNodes = new Map<string, HTMLElement[]>()
    root.querySelectorAll('[data-excel-merge]').forEach((node) => {
      if (!(node instanceof HTMLElement)) return
      const key = node.getAttribute('data-excel-merge')
      if (!key) return
      const bucket = mergeNodes.get(key)
      if (bucket) bucket.push(node)
      else mergeNodes.set(key, [node])
    })
    for (const merge of merges) {
      const rowEnd = merge.row + merge.rowspan - 1
      const colEnd = merge.col + merge.colspan - 1
      if (merge.row > rect.rowEnd || rowEnd < rect.rowStart) continue
      if (merge.col > rect.colEnd || colEnd < rect.colStart) continue
      const edges: string[] = []
      if (merge.row === rect.rowStart) edges.push('t')
      if (rowEnd === rect.rowEnd) edges.push('b')
      if (merge.col === rect.colStart) edges.push('l')
      if (colEnd === rect.colEnd) edges.push('r')
      for (const node of mergeNodes.get(`${merge.row}:${merge.col}`) ?? []) {
        node.setAttribute('data-excel-in', '1')
        if (edges.length) node.setAttribute('data-excel-edge', edges.join(' '))
        paintedRef.current.push(node)
      }
    }
  }

  function revealInView(row: number, col: number) {
    const viewport = opts.sheetViewport()
    if (!viewport) return
    ignoreEdgeGrowRef.current += 1
    const bodyStart = opts.headerRow ? 1 : 0
    const sheet = opts.getActiveSheet()
    const merge = mergeCovering(sheet?.merges ?? [], row, col)
    const anchorRow = merge?.row ?? row
    const anchorCol = merge?.col ?? col
    const top = opts.layoutRowTop(Math.max(bodyStart, anchorRow), bodyStart)
    const height = merge
      ? opts.layoutRowSpanHeight(anchorRow, merge.rowspan)
      : opts.layoutHeight(anchorRow)
    const cellLeft = opts.layoutLeft(anchorCol)
    const cellWidth = merge
      ? sumWidths(anchorCol, anchorCol + merge.colspan, opts.layoutWidth)
      : opts.layoutWidth(anchorCol)
    viewport.scrollTop = scrollSpanIntoView(viewport.scrollTop, viewport.clientHeight, top, height)
    viewport.scrollLeft = scrollSpanIntoView(
      viewport.scrollLeft,
      Math.max(0, viewport.clientWidth - GUTTER_WIDTH),
      Math.max(0, cellLeft - GUTTER_WIDTH),
      cellWidth,
    )
    opts.syncColumnWindow(viewport.scrollLeft)
    requestAnimationFrame(() => {
      ignoreEdgeGrowRef.current = Math.max(0, ignoreEdgeGrowRef.current - 1)
    })
  }

  /** 同一帧里的方向键 / 拖拽只画一次，需要时再跟一次滚动 */
  function queueFrame(revealAt: { row: number; col: number } | null) {
    const pending = pendingFrameRef.current
    if (pending) {
      if (revealAt) {
        pending.row = revealAt.row
        pending.col = revealAt.col
        pending.scroll = true
      }
      return
    }
    pendingFrameRef.current = {
      row: revealAt?.row ?? null,
      col: revealAt?.col ?? null,
      scroll: !!revealAt,
    }
    frameHandleRef.current = requestAnimationFrame(() => {
      const job = pendingFrameRef.current
      pendingFrameRef.current = null
      frameHandleRef.current = 0
      if (!job) return
      paintSelection()
      if (job.scroll && job.row != null && job.col != null) revealInView(job.row, job.col)
    })
  }

  function schedulePaint() {
    if (opts.getSelection()) queueFrame(null)
  }

  function scheduleReveal(row: number, col: number) {
    queueFrame({ row, col })
  }

  return { paintSelection, clearPaint, revealInView, queueFrame, schedulePaint, scheduleReveal }
}
