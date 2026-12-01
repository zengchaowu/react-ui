import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { CwEditableSheet } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import type { EditableMergePiece } from '../types'
import {
  cellCss,
  sumWidths,
  visibleMergeBorders,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetMetrics'
import { formatCell } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'
import { useMirroredState } from './useMirroredState'

/**
 * 合并单元格的浮层：按合并块生成片，并用 DOM 实测结果校正位置。
 */
export function useEditableMergeOverlay(options: {
  rootRef: RefObject<HTMLDivElement | null>
  getActiveSheet: () => CwEditableSheet | undefined
  headerRow: boolean
  layoutLeft: (col: number) => number
  layoutWidth: (col: number) => number
  layoutRowTop: (sheetRow: number, bodyStart: number) => number
  layoutRowSpanHeight: (row: number, span: number) => number
}) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [mergeLayoutOverrides, setMergeLayoutOverrides, mergeLayoutOverridesRef] =
    useMirroredState<Record<string, Record<string, string>>>({})
  const mergeLayoutFrameRef = useRef(0)

  function mergePieces(edge: 'body' | 'header'): EditableMergePiece[] {
    const current = optionsRef.current
    const sheet = current.getActiveSheet()
    if (!sheet) return []
    const headerRow = current.headerRow
    const bodyStart = headerRow ? 1 : 0
    const pieces: EditableMergePiece[] = []
    for (const merge of sheet.merges) {
      const anchorKey = `${merge.row}:${merge.col}`
      const text = formatCell(sheet.cells[merge.row]?.[merge.col] ?? null)
      const cellStyle = sheet.styles?.[merge.row]?.[merge.col]
      const align = cellStyle?.align ?? 'left'
      const css = cellCss(cellStyle)
      const border = visibleMergeBorders(sheet.styles ?? [], sheet.merges, merge)
      if (edge === 'header') {
        if (!headerRow || merge.row !== 0) continue
        pieces.push({
          key: `${anchorKey}:header`,
          anchorKey,
          row: merge.row,
          col: merge.col,
          showText: true,
          text,
          align,
          css,
          borderShadow: border.shadow,
          borderRight: border.right,
          borderBottom: border.bottom,
          edge,
          style: {
            top: '0',
            bottom: '0',
            left: `${current.layoutLeft(merge.col)}px`,
            width: `${sumWidths(merge.col, merge.col + merge.colspan, current.layoutWidth)}px`,
            ...(cellStyle?.fill ? { backgroundColor: cellStyle.fill } : {}),
            ...(border.rightColor
              ? {
                  '--cw-excel-br': border.rightColor,
                  '--cw-excel-br-width': `${border.rightWidth}px`,
                }
              : {}),
          },
        })
        continue
      }
      const end = merge.row + merge.rowspan
      if (end <= bodyStart) continue
      const rowStart = Math.max(merge.row, bodyStart)
      pieces.push({
        key: `${anchorKey}:body`,
        anchorKey,
        row: merge.row,
        col: merge.col,
        showText: merge.row >= bodyStart,
        text,
        align,
        css,
        borderShadow: border.shadow,
        borderRight: border.right,
        borderBottom: border.bottom,
        edge,
        style: {
          top: `${current.layoutRowTop(rowStart, bodyStart)}px`,
          left: `${current.layoutLeft(merge.col)}px`,
          width: `${sumWidths(merge.col, merge.col + merge.colspan, current.layoutWidth)}px`,
          height: `${current.layoutRowSpanHeight(rowStart, end - rowStart)}px`,
          ...(cellStyle?.fill ? { backgroundColor: cellStyle.fill } : {}),
          ...(border.rightColor
            ? {
                '--cw-excel-br': border.rightColor,
                '--cw-excel-br-width': `${border.rightWidth}px`,
              }
            : {}),
        },
      })
    }
    return pieces
  }

  function cellWrapRect(root: HTMLElement, row: number, col: number): DOMRect | null {
    const marker = root.querySelector(`[data-excel-row="${row}"][data-excel-col="${col}"]`)
    if (!(marker instanceof Element)) return null
    const wrap = marker.closest('.group > div')
    if (!(wrap instanceof HTMLElement)) return null
    return wrap.getBoundingClientRect()
  }

  function syncMergeLayoutFromDom() {
    const current = optionsRef.current
    const root = current.rootRef.current
    const sheet = current.getActiveSheet()
    const headerRow = current.headerRow
    if (!root || !sheet?.merges.length) {
      if (Object.keys(mergeLayoutOverridesRef.current).length > 0) setMergeLayoutOverrides({})
      return
    }
    const bodyStart = headerRow ? 1 : 0
    const next: Record<string, Record<string, string>> = {}
    const assign = (
      layerSelector: string,
      filter: (merge: { row: number; rowspan: number }) => boolean,
    ) => {
      const layer = root.querySelector(layerSelector)
      if (!(layer instanceof HTMLElement)) return
      const layerRect = layer.getBoundingClientRect()
      for (const merge of sheet.merges) {
        if (!filter(merge)) continue
        const anchorKey = `${merge.row}:${merge.col}`
        const tl = cellWrapRect(root, merge.row, merge.col)
        const br = cellWrapRect(
          root,
          merge.row + merge.rowspan - 1,
          merge.col + merge.colspan - 1,
        )
        if (!tl || !br) continue
        const top = Math.round(tl.top - layerRect.top)
        const left = Math.round(tl.left - layerRect.left)
        // 宽度按列宽累加，不用 DOM 右下角：虚拟列/右侧 pad 会把 br 量到表格外，横幅会多出一截。
        const width = sumWidths(merge.col, merge.col + merge.colspan, current.layoutWidth)
        const height = Math.round(br.bottom - tl.top)
        next[anchorKey] = {
          top: `${top}px`,
          left: `${left}px`,
          width: `${Math.max(0, width)}px`,
          height: `${Math.max(0, height)}px`,
        }
      }
    }
    assign('.cw-data-table > div:first-child .cw-excel-merge-layer', (m) => headerRow && m.row === 0)
    assign('.cw-div__viewport .cw-excel-merge-layer', (m) => m.row + m.rowspan > bodyStart)
    if (mergeLayoutMatches(mergeLayoutOverridesRef.current, next)) return
    setMergeLayoutOverrides(next)
  }

  function mergeLayoutMatches(
    prev: Record<string, Record<string, string>>,
    next: Record<string, Record<string, string>>,
  ) {
    const prevKeys = Object.keys(prev)
    const nextKeys = Object.keys(next)
    if (prevKeys.length !== nextKeys.length) return false
    for (const key of nextKeys) {
      const before = prev[key]
      const after = next[key]
      if (!before || !after) return false
      if (before.top !== after.top || before.left !== after.left) return false
      if (before.width !== after.width || before.height !== after.height) return false
    }
    return true
  }

  const syncMergeLayoutRef = useRef(syncMergeLayoutFromDom)
  syncMergeLayoutRef.current = syncMergeLayoutFromDom

  function scheduleMergeLayoutSync() {
    if (mergeLayoutFrameRef.current) cancelAnimationFrame(mergeLayoutFrameRef.current)
    mergeLayoutFrameRef.current = requestAnimationFrame(() => {
      mergeLayoutFrameRef.current = 0
      syncMergeLayoutRef.current()
    })
  }

  function disposeMergeLayout() {
    if (mergeLayoutFrameRef.current) cancelAnimationFrame(mergeLayoutFrameRef.current)
    mergeLayoutFrameRef.current = 0
  }

  useEffect(() => () => disposeMergeLayout(), [])

  function withMergeLayout(
    pieces: EditableMergePiece[],
    overrides: Record<string, Record<string, string>>,
  ) {
    if (!Object.keys(overrides).length) return pieces
    return pieces.map((piece) => ({
      ...piece,
      style: overrides[piece.anchorKey]
        ? { ...piece.style, ...overrides[piece.anchorKey]! }
        : piece.style,
    }))
  }

  function buildHeaderPieces() {
    return withMergeLayout(mergePieces('header'), mergeLayoutOverridesRef.current)
  }

  function buildBodyPieces() {
    return withMergeLayout(mergePieces('body'), mergeLayoutOverridesRef.current)
  }

  return {
    headerPieces: buildHeaderPieces,
    bodyPieces: buildBodyPieces,
    scheduleMergeLayoutSync,
    syncMergeLayoutFromDom,
    disposeMergeLayout,
  }
}
