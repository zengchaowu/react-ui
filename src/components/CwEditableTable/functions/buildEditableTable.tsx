import type { ReactNode } from 'react'
import type { CwDataTableColumn, CwDataTableConfig, CwDataTableRow } from '../../CwDataTable'
import EditableGridCell from '../EditableGridCell'
import { editableGridCellRole, renderEditableGridSlot } from '../editableGrid'
import { editableTableBase } from '@zengchaowu/ui-shared/components/CwEditableTable/styles'
import type {
  CwEditableCellBlock,
  CwEditableCellStyle,
  CwEditableCellValue,
  CwEditableMerge,
  CwEditableSelection,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import {
  columnLetter,
  formatCell,
} from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import { cellBlocks } from '@zengchaowu/shared/functions/editable-table/editableTableCellContent'
import {
  GUTTER_WIDTH,
  MIN_COL_WIDTH,
  SHEET_ROW_HEIGHT,
  cellCss,
  sumWidths,
  visibleCellBorders,
} from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'
import type { EditableCommitMove, EditableDraftStore, EditableRemoteBadge } from '../types'

/** 标量格的空块列表：保持同一个引用，重渲染时 props 不变 */
const EMPTY_BLOCKS: CwEditableCellBlock[] = []

export interface EditableTableContext {
  headerRow: boolean
  previewing: boolean
  /** fill：填满容器并虚拟滚动；content：高度随内容（文档内嵌表格） */
  layout: 'fill' | 'content'
  /** 行号 gutter 列，文档内嵌表格关闭 */
  showRowNumber: boolean
  /** 进入编辑的触发方式 */
  editTrigger: 'double' | 'single'
  gridEpoch: number
  windowStart: number
  columnRenderCount: number
  sheetWidth: number
  cells: CwEditableCellValue[][]
  merges: CwEditableMerge[]
  styles: (CwEditableCellStyle | null)[][]
  /** 草稿订阅源：传字符串会让整张表格配置在每次击键时重建 */
  draftStore: EditableDraftStore
  typeover: string | null
  editFocus: 'cell' | 'formula'
  editAt: { row: number; col: number } | null
  /** 正在上传图片的格子：该格显示上传提示 */
  uploadingAt?: { row: number; col: number } | null
  /** 上传提示文案 */
  imageUploadingText?: string
  /** 图片块删除按钮文案 */
  imageRemoveText?: string
  /** 图片改宽手柄文案 */
  imageResizeText?: string
  selection: () => CwEditableSelection | null
  widthAt: (col: number) => number
  selectCell: (row: number, col: number) => void
  editCell: (row: number, col: number) => void
  setDraft: (value: string) => void
  cancelEdit: () => void
  commitAt: (row: number, col: number, value: string, move: EditableCommitMove) => void
  /** 删掉格子里某个内容块（图片块右上角的删除按钮），合并格由实现落锚点 */
  removeBlock: (row: number, col: number, index: number) => void
  /** 改某张图片的显示宽度比例（0.1–1），合并格由实现落锚点 */
  resizeBlock: (row: number, col: number, index: number, width: number) => void
  startRowResize: (row: number, event: PointerEvent) => void
  /** 查询该单元格上的远端选区，没有返回 null */
  remoteAt?: (row: number, col: number) => EditableRemoteBadge | null
}

export function buildSheetRows(input: {
  cells: CwEditableCellValue[][]
  headerRow: boolean
  viewRows: number
  heightAt: (row: number) => number
}): CwDataTableRow[] {
  const start = input.headerRow ? 1 : 0
  const count = Math.max(input.cells.length, input.viewRows)
  const rows: CwDataTableRow[] = []
  for (let index = start; index < count; index += 1) {
    rows.push({
      __id: index,
      __h: input.heightAt(index),
    })
  }
  return rows
}

export function buildSheetTable(ctx: EditableTableContext): CwDataTableConfig {
  void ctx.gridEpoch
  /**
   * 富内容的块列表按值对象缓存：同一份内容重复渲染时 props 保持同一引用，
   * 否则每次重建表格配置都会让含图片的单元格重渲染。标量格直接给共享的空数组。
   */
  const blocksCache = new WeakMap<object, CwEditableCellBlock[]>()
  const blocksFor = (value: CwEditableCellValue): CwEditableCellBlock[] => {
    if (!value || typeof value !== 'object') return EMPTY_BLOCKS
    const cached = blocksCache.get(value)
    if (cached) return cached
    const blocks = cellBlocks(value)
    blocksCache.set(value, blocks)
    return blocks
  }
  const cells = ctx.cells.length ? ctx.cells : [[null]]
  const width = ctx.sheetWidth
  const header = ctx.headerRow ? cells[0] ?? [] : []
  const start = Math.min(ctx.windowStart, Math.max(0, width - 1))
  const end = Math.min(width, start + ctx.columnRenderCount)
  const leftPad = sumWidths(0, start, ctx.widthAt)
  const rightPad = sumWidths(end, width, ctx.widthAt)

  const renderAxis = (row: number, col: number, label: string): ReactNode => {
    // 行号格上挂两个手柄：底部调本行、顶部调上一行。
    // 列手柄在分割线左右各有一份（相邻两列各出一个），行也要成对，否则只有上方能抓。
    const bodyStart = ctx.headerRow ? 1 : 0
    const topHandle =
      col < 0 && !ctx.previewing && row - 1 >= bodyStart ? (
        <span
          className={editableTableBase.rowResizeTop}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
            ctx.startRowResize(row - 1, event.nativeEvent)
          }}
          onClick={(event) => event.stopPropagation()}
        />
      ) : null
    const handle =
      col < 0 && row >= 0 && !ctx.previewing ? (
        <span
          className={editableTableBase.rowResize}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
            ctx.startRowResize(row, event.nativeEvent)
          }}
          onClick={(event) => event.stopPropagation()}
        />
      ) : null
    return (
      <span
        className={editableTableBase.axis}
        data-excel-grid="axis"
        data-excel-row={String(row)}
        data-excel-col={String(col)}
        onClick={() => {
          const current = ctx.selection()
          ctx.selectCell(row < 0 ? current?.row ?? 0 : row, col < 0 ? current?.col ?? 0 : col)
        }}
      >
        {label}
        {topHandle}
        {handle}
      </span>
    )
  }

  const renderValue = (
    rowIndex: number,
    colIndex: number,
    value: CwEditableCellValue,
    placeholder = '',
  ): ReactNode => {
    if (editableGridCellRole(ctx.merges, rowIndex, colIndex) === 'covered') {
      return (
        <span
          data-excel-grid="covered"
          data-excel-row={String(rowIndex)}
          data-excel-col={String(colIndex)}
        />
      )
    }
    const cellEditing = ctx.editAt?.row === rowIndex && ctx.editAt.col === colIndex
    const style = ctx.styles[rowIndex]?.[colIndex]
    const border = visibleCellBorders(ctx.styles, ctx.merges, rowIndex, colIndex)
    const remote = ctx.remoteAt?.(rowIndex, colIndex) ?? null
    const uploading = ctx.uploadingAt?.row === rowIndex && ctx.uploadingAt?.col === colIndex
    return (
      <EditableGridCell
        text={formatCell(value)}
        blocks={blocksFor(value)}
        placeholder={uploading ? ctx.imageUploadingText ?? '' : placeholder}
        align={style?.align ?? 'left'}
        css={cellCss(style)}
        borderShadow={border.shadow}
        borderRight={border.right}
        borderBottom={border.bottom}
        readonly={ctx.previewing}
        selected={false}
        remote={remote}
        editing={cellEditing}
        draftStore={cellEditing ? ctx.draftStore : null}
        typeover={cellEditing ? ctx.typeover : null}
        autofocus={cellEditing && ctx.editFocus === 'cell'}
        data-excel-row={String(rowIndex)}
        data-excel-col={String(colIndex)}
        onSelect={() => ctx.selectCell(rowIndex, colIndex)}
        onEdit={() => ctx.editCell(rowIndex, colIndex)}
        editTrigger={ctx.editTrigger}
        onInput={(next) => ctx.setDraft(next)}
        onCancel={() => ctx.cancelEdit()}
        onCommit={(payload) => ctx.commitAt(rowIndex, colIndex, payload.value, payload.move)}
        removeLabel={ctx.imageRemoveText ?? ''}
        resizeLabel={ctx.imageResizeText ?? ''}
        onRemoveBlock={(index) => ctx.removeBlock(rowIndex, colIndex, index)}
        onResizeBlock={(index, width) => ctx.resizeBlock(rowIndex, colIndex, index, width)}
      />
    )
  }

  const columns: CwDataTableColumn[] = []
  if (ctx.showRowNumber) {
    columns.push({
      key: '__row',
      title: '',
      width: GUTTER_WIDTH,
      minWidth: GUTTER_WIDTH,
      flex: 0,
      fixed: 'left',
      resizable: false,
      headerRender: () => renderAxis(-1, -1, ''),
      cellRender: ({ row }) => renderAxis(Number(row.__id), -1, String(Number(row.__id) + 1)),
    })
  }

  const padColumn = (key: string, padWidth: number): CwDataTableColumn => ({
    key,
    title: '',
    width: padWidth,
    minWidth: padWidth,
    flex: 0,
    resizable: false,
    headerRender: () => <span />,
    cellRender: () => renderEditableGridSlot('covered'),
  })
  if (leftPad > 0) columns.push(padColumn('__padL', leftPad))

  for (let col = start; col < end; col += 1) {
    const key = `c${col}`
    const title = ctx.headerRow
      ? formatCell(header[col] ?? null) || columnLetter(col)
      : columnLetter(col)
    columns.push({
      key,
      title,
      width: ctx.widthAt(col),
      minWidth: MIN_COL_WIDTH,
      flex: 0,
      align: 'left',
      headerRender: () =>
        ctx.headerRow
          ? renderValue(0, col, header[col] ?? null, columnLetter(col))
          : renderAxis(-1, col, columnLetter(col)),
      cellRender: ({ row }) => {
        const rowIndex = Number(row.__id)
        return renderValue(rowIndex, col, cells[rowIndex]?.[col] ?? null)
      },
    })
  }
  if (rightPad > 0) columns.push(padColumn('__padR', rightPad))

  const fill = ctx.layout === 'fill'
  return {
    columns,
    rowKey: '__id',
    fixedHeader: true,
    borderless: true,
    resizable: true,
    showOverflowTooltip: false,
    virtualScroll: fill,
    rowHeight: SHEET_ROW_HEIGHT,
    rowHeightKey: '__h',
    sort: { defaultSortable: false },
    bodyLayout: fill ? 'fill' : 'content',
    persistScrollbar: fill,
    syncColumnWidthsFromBody: !fill,
    stretchFitColumnsToContainer: !fill,
    defaultExpandFillColumns: false,
    // 网格可能有上千行：拖动列宽时每帧改宽会整表重渲染，
    // 改由 CwDataTable 写列宽 CSS 变量做真实时预览，松手才落宽
    resizeMode: 'preview',
    // 非虚拟滚动不读 rowHeightKey，行高只能通过行属性传入，否则文档内嵌表格会塌成一条线
    rowAttrs: fill
      ? undefined
      : (row: Record<string, unknown>) => ({
          style: { height: `${Number(row.__h) || SHEET_ROW_HEIGHT}px` },
        }),
  }
}
