import type { MutableRefObject } from 'react'
import type {
  CwEditableCellValue,
  CwEditableMerge,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import {
  MIN_SHEET_COLS,
  MIN_SHEET_ROWS,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetMetrics'
import { useMirroredState } from './useMirroredState'

/**
 * 可视范围域：表格当前渲染多少行多少列。
 *
 * fill（Excel）至少铺满一屏；content（文档内嵌）与内容等高，不能凭空长出空白行。
 */
/**
 * remount 只在切表/导入时用：重挂 CwDataTable 会丢掉滚动位置与输入焦点，
 * 外部数据每次回写都重挂会把编辑器打成无限重建。React 侧由 refresh() 触发。
 */
export function useEditableViewExtent(opts: {
  /** 重置视图尺寸时一并复位列宽缓存 */
  resetColumnWidths: () => void
  setWindowStart: (value: number) => void
  /** 换 sheet / 导入后重挂载表格，避免缓存列宽覆盖新数据 */
  bumpTableLayoutKey: () => void
}) {
  const [viewRows, setViewRows, viewRowsRef] = useMirroredState(1)
  const [viewCols, setViewCols, viewColsRef] = useMirroredState(1)

  function contentExtent(cells: CwEditableCellValue[][], merges: CwEditableMerge[]) {
    let rows = cells.length
    let cols = cells[0]?.length ?? 1
    for (const merge of merges) {
      rows = Math.max(rows, merge.row + merge.rowspan)
      cols = Math.max(cols, merge.col + merge.colspan)
    }
    return { rows: Math.max(rows, 1), cols: Math.max(cols, 1) }
  }

  function syncViewExtent(
    cells: CwEditableCellValue[][],
    merges: CwEditableMerge[],
    content: boolean,
    remount = false,
  ) {
    const extent = contentExtent(cells, merges)
    setViewRows(content ? extent.rows : Math.max(extent.rows, MIN_SHEET_ROWS))
    setViewCols(content ? extent.cols : Math.max(extent.cols, MIN_SHEET_COLS))
    opts.setWindowStart(0)
    opts.resetColumnWidths()
    if (remount) opts.bumpTableLayoutKey()
  }

  function ensureViewCovers(row: number, col: number, content: boolean) {
    if (content) return
    if (row >= viewRowsRef.current) setViewRows(row + 1 + 40)
    if (col >= viewColsRef.current) setViewCols(col + 1 + 8)
  }

  function sheetColCount(cells: CwEditableCellValue[][] | undefined, content: boolean) {
    return Math.max(content ? 1 : viewColsRef.current, cells?.[0]?.length ?? 1)
  }

  return {
    viewRows,
    viewCols,
    viewRowsRef,
    viewColsRef,
    setViewRows,
    setViewCols,
    syncViewExtent,
    ensureViewCovers,
    sheetColCount,
  }
}

export type EditableViewExtentApi = {
  viewRowsRef: MutableRefObject<number>
  viewColsRef: MutableRefObject<number>
}
