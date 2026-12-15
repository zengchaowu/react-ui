import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { BsDocumentTableData } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'
import {
  resolveWorkDocTableAligns,
  resolveWorkDocTableColumnWidths,
  resolveWorkDocTableRowHeights,
  workDocTableColumnCount,
} from '@zengchaowu/shared/functions/work/workDocTable'

/**
 * 文档内嵌表格（React 版）。
 *
 * 与 Vue 版行为一致：纯文本单元格，点一下进入编辑，Tab / Enter 提交并移动。
 * 行列增删、列宽行高拖拽、表头开关由宿主的 `BsDocumentTableAxisControls` /
 * `BsDocumentTableToolbar` 负责，本组件只画格子与编辑文本。
 */
export interface BsDocumentTableProps {
  /** 受控数据：行优先的纯文本单元格 */
  modelValue: BsDocumentTableData
  /** 第一行是否作为表头（加底、加粗），只影响视觉 */
  headerRow?: boolean
  /** 第一列是否作为标题列（加底、加粗），只影响视觉 */
  headerColumn?: boolean
  /** 只读：不进入编辑，用于文档预览与导出截图 */
  readonly?: boolean
  /** 单元格文本变化 */
  onChange?: (data: BsDocumentTableData) => void
}

export function BsDocumentTable({
  modelValue,
  headerRow = true,
  headerColumn = false,
  readonly = false,
  onChange,
}: BsDocumentTableProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLInputElement | null>(null)
  /** 正在编辑的格子；null 表示全部是展示态 */
  const [editing, setEditing] = useState<{ row: number; col: number } | null>(null)
  const [draft, setDraft] = useState('')

  const colCount = workDocTableColumnCount(modelValue)
  const rowCount = modelValue.rows.length

  /**
   * 列宽：数据里写了就用数据。
   *
   * 没写列宽时按固定基准等分（`WORK_DOC_TABLE_FALLBACK_WIDTH`），**不读 DOM**：
   * 表格是行内节点，容器宽度由表格自己撑开，任何「量容器 → 算列宽」的做法都会让宽度
   * 在渲染链路里自我放大/收缩。窗口宽度差异交给 CSS 边界（宿主 max-width + 横向滚动）处理，
   * 需要精确撑满正文栏时由工具栏「撑满宽度」写回数据。
   */
  const widths = useMemo(
    () => resolveWorkDocTableColumnWidths(modelValue.colWidths, colCount, 0),
    [colCount, modelValue.colWidths],
  )

  const tableWidth = widths.reduce((sum, value) => sum + value, 0)
  const heights = useMemo(
    () => resolveWorkDocTableRowHeights(modelValue.rowHeights, rowCount),
    [modelValue.rowHeights, rowCount],
  )
  const aligns = useMemo(
    () => resolveWorkDocTableAligns(modelValue.aligns, colCount),
    [modelValue.aligns, colCount],
  )

  const cellText = useCallback(
    (row: number, col: number) => modelValue.rows[row]?.[col] ?? '',
    [modelValue],
  )

  const commit = useCallback(() => {
    if (!editing) return
    const at = editing
    setEditing(null)
    if (draft === (modelValue.rows[at.row]?.[at.col] ?? '')) return
    const rows = modelValue.rows.map((row) => row.slice())
    if (!rows[at.row]) return
    rows[at.row][at.col] = draft
    onChange?.({ ...modelValue, rows })
  }, [draft, editing, modelValue, onChange])

  const beginEdit = useCallback(
    (row: number, col: number) => {
      if (readonly || row < 0 || row >= rowCount || col < 0 || col >= colCount) return
      setEditing((current) => {
        if (current && current.row === row && current.col === col) return current
        return { row, col }
      })
      setDraft(modelValue.rows[row]?.[col] ?? '')
    },
    [colCount, modelValue, readonly, rowCount],
  )

  /** 提交并移动：Tab / Shift+Tab 按行优先顺序走，Enter / Shift+Enter 上下走 */
  const moveBy = useCallback(
    (direction: 'up' | 'down' | 'left' | 'right') => {
      if (!editing) return
      const next = { ...editing }
      if (direction === 'down') next.row += 1
      if (direction === 'up') next.row -= 1
      if (direction === 'right') {
        next.col += 1
        if (next.col >= colCount) {
          next.col = 0
          next.row += 1
        }
      }
      if (direction === 'left') {
        next.col -= 1
        if (next.col < 0) {
          next.col = colCount - 1
          next.row -= 1
        }
      }
      commit()
      // 已在首 / 末格：只提交并退出编辑
      if (next.row < 0 || next.row >= rowCount) return
      beginEdit(next.row, next.col)
    },
    [beginEdit, colCount, commit, editing, rowCount],
  )

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      setEditing(null)
      return
    }
    if (event.key === 'Enter') {
      event.preventDefault()
      moveBy(event.shiftKey ? 'up' : 'down')
      return
    }
    if (event.key === 'Tab') {
      event.preventDefault()
      moveBy(event.shiftKey ? 'left' : 'right')
    }
  }

  const onCellPointerDown = (event: ReactPointerEvent<HTMLTableCellElement>, row: number, col: number) => {
    if (readonly) return
    // 点的是自己的输入框：交给浏览器放置光标
    if ((event.target as HTMLElement).closest('input')) return
    // 编辑器在 mousedown 里会抢焦点与选区，这里先掐掉，再把焦点交给输入框
    event.preventDefault()
    event.stopPropagation()
    beginEdit(row, col)
  }

  // 进入编辑后聚焦输入框，并把光标放到末尾
  useEffect(() => {
    if (!editing) return
    const input = inputRef.current
    if (!input) return
    input.focus({ preventScroll: true })
    input.setSelectionRange(input.value.length, input.value.length)
  }, [editing])

  // 切到只读（查看模式 / 权限变化）时立刻退出编辑，不留下一个可输入的格子
  useEffect(() => {
    if (readonly) setEditing(null)
  }, [readonly])

  return (
    <div ref={rootRef} className="max-w-full overflow-x-auto overflow-y-hidden">
      <table
        className="table-fixed border-collapse bg-[var(--bg-color-container)] text-[var(--text-color-primary)]"
        style={{ width: `${tableWidth}px` }}
      >
        <colgroup>
          {widths.map((width, index) => (
            <col key={`col-${index}`} style={{ width: `${width}px` }} />
          ))}
        </colgroup>
        <tbody>
          {modelValue.rows.map((row, rowIndex) => (
            <tr key={`row-${rowIndex}`}>
              {row.map((cell, colIndex) => (
                <td
                  key={`cell-${rowIndex}-${colIndex}`}
                  data-cw-doc-cell=""
                  data-cw-doc-row={rowIndex}
                  data-cw-doc-col={colIndex}
                  className={[
                    'box-border overflow-hidden border border-[var(--border-color)] px-2 align-middle leading-[1.5] break-words',
                    headerRow && rowIndex === 0 ? 'bg-[var(--bg-color-secondarycontainer)] font-medium' : '',
                    headerColumn && colIndex === 0 ? 'bg-[var(--bg-color-secondarycontainer)] font-medium' : '',
                  ].join(' ')}
                  style={{
                    height: `${heights[rowIndex]}px`,
                    textAlign: aligns[colIndex],
                  }}
                  onPointerDown={(event) => onCellPointerDown(event, rowIndex, colIndex)}
                >
                  {editing?.row === rowIndex && editing.col === colIndex ? (
                    <input
                      ref={inputRef}
                      className="m-0 block w-full border-0 bg-transparent p-0 outline-none [caret-color:auto] [font:inherit] [text-align:inherit]"
                      value={draft}
                      onChange={(event) => setDraft(event.target.value)}
                      onKeyDown={onKeyDown}
                      onBlur={commit}
                    />
                  ) : (
                    <span className="block min-h-[1.5em] whitespace-pre-wrap">{cell}</span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default BsDocumentTable
