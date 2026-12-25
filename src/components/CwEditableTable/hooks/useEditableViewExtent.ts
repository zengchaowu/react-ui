import type { MutableRefObject } from 'react'
import type {
  CwEditableCellValue,
  CwEditableMerge,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import {
  MIN_SHEET_COLS,
  MIN_SHEET_ROWS,
} from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'
import {
  contentExtentOfGrid,
  growViewExtentTo,
  renderedColumnCount,
} from '@zengchaowu/shared/functions/editable-table/editableTableViewExtent'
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

  function syncViewExtent(
    cells: CwEditableCellValue[][],
    merges: CwEditableMerge[],
    content: boolean,
    remount = false,
  ) {
    const extent = contentExtentOfGrid(cells, merges)
    setViewRows(content ? extent.rows : Math.max(extent.rows, MIN_SHEET_ROWS))
    setViewCols(content ? extent.cols : Math.max(extent.cols, MIN_SHEET_COLS))
    // 只有换表 / 导入这类「整份数据换掉」才复位列宽与列窗：
    // 合并单元格 / 改内容 / 协同回写都是同一张表的局部变化，重置列宽会让整表重新折行，
    // 内容高度跟着变、滚动位置被浏览器夹走，表现为「点一下合并单元格纵向滚动就跳」
    if (!remount) return
    opts.setWindowStart(0)
    opts.resetColumnWidths()
    opts.bumpTableLayoutKey()
  }

  function ensureViewCovers(row: number, col: number, content: boolean) {
    if (content) return
    const next = growViewExtentTo(
      { rows: viewRowsRef.current, cols: viewColsRef.current },
      row,
      col,
    )
    if (!next) return
    setViewRows(next.rows)
    setViewCols(next.cols)
  }

  function sheetColCount(cells: CwEditableCellValue[][] | undefined, content: boolean) {
    return renderedColumnCount(content ? 1 : viewColsRef.current, cells)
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
