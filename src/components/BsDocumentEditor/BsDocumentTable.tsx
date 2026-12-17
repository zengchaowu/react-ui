import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { BsDocumentTableData } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { resolveWorkDocTableRenderModel } from '@zengchaowu/shared/functions/work/workDocTable'
import { focusTextInputAtEnd } from '@zengchaowu/shared/functions/dom/focusTextInputAtEnd'
import {
  type WorkDocTableCellEditingState,
  type WorkDocTableCellMove,
  beginWorkDocTableCellEditing,
  cancelWorkDocTableCellEditing,
  commitWorkDocTableCellEditing,
  idleWorkDocTableCellEditing,
  isWorkDocTableClickGesture,
  moveWorkDocTableCellEditing,
  updateWorkDocTableCellDraft,
} from '@zengchaowu/shared/functions/work/workDocTableCellEditing'
import './bs-document-table.css'

/**
 * 文档内嵌表格（React 版）。
 *
 * 与 Vue 版共用同一份行为：点击 / 拖选判定、进编辑、提交、Tab / Enter 换格、
 * 只读退出全部来自 `@zengchaowu/shared/functions/work/workDocTableCellEditing`，
 * 本组件只负责渲染与把 DOM 事件转成状态机输入。
 * 行列增删、列宽行高拖拽、表头开关由宿主的 `BsDocumentTableAxisControls` /
 * `BsDocumentTableToolbar` 负责，这里只画格子与编辑文本。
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
  const inputRef = useRef<HTMLInputElement | null>(null)
  /** 本次在单元格上按下的起点：抬起时用位移区分点击与拖选 */
  const pressStartRef = useRef<{ row: number; col: number; x: number; y: number } | null>(null)
  /** 单元格编辑状态：纯数据，规则全在 shared 的状态机里 */
  const [editor, setEditor] = useState<WorkDocTableCellEditingState>(idleWorkDocTableCellEditing)

  /**
   * 渲染派生值（列宽、列宽百分比、行高、对齐、行列数）一次算齐。
   *
   * 注意渲染链路**不测量 DOM**：表格是行内节点，容器宽度由表格自己撑开，
   * 任何「量容器 → 算列宽」都会让宽度在渲染链路里自我放大 / 收缩；
   * 需要精确撑满正文栏时由工具栏「撑满宽度」写回数据。
   */
  const model = useMemo(() => resolveWorkDocTableRenderModel(modelValue), [modelValue])

  /** 状态机返回新数据就回写；引用相同说明没改字，不产生协同记录 */
  const applyResult = useCallback(
    (result: { state: WorkDocTableCellEditingState; data: BsDocumentTableData }) => {
      setEditor(result.state)
      if (result.data !== modelValue) onChange?.(result.data)
    },
    [modelValue, onChange],
  )

  /** 进入编辑；`data` 用于取草稿初始文本（提交后立刻换格时要传最新数据） */
  const begin = useCallback(
    (row: number, col: number, data: BsDocumentTableData = modelValue) => {
      if (readonly || row < 0 || row >= model.rowCount || col < 0 || col >= model.colCount) return
      setEditor((current) => beginWorkDocTableCellEditing(current, { row, col }, data))
    },
    [model, modelValue, readonly],
  )

  const commit = useCallback(() => {
    applyResult(commitWorkDocTableCellEditing(editor, modelValue))
  }, [applyResult, editor, modelValue])

  /** 提交并移动到下一格；已经走出表格时只提交并退出编辑 */
  const moveBy = useCallback(
    (direction: WorkDocTableCellMove) => {
      const result = moveWorkDocTableCellEditing(editor, modelValue, direction, model.rowCount, model.colCount)
      applyResult(result)
      if (result.focus) begin(result.focus.row, result.focus.col, result.data)
    },
    [applyResult, begin, editor, model, modelValue],
  )

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    // 单元格内的按键不冒泡到正文：方向键、退格都只作用于这个输入框
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      setEditor(cancelWorkDocTableCellEditing)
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
    pressStartRef.current = null
    if (readonly) return
    // 点的是自己的输入框：交给浏览器放置光标与拖选
    if ((event.target as HTMLElement).closest('input')) return
    // 只记录起点：抬起时没拖动才进入编辑，从这里开始的拖选不会被取消
    pressStartRef.current = { row, col, x: event.clientX, y: event.clientY }
  }

  /** 抬起且位移在容差内才算点击，否则视为拖选，不抢选区 */
  const onCellPointerUp = (event: ReactPointerEvent<HTMLTableCellElement>) => {
    const start = pressStartRef.current
    pressStartRef.current = null
    if (!start || readonly) return
    if (!isWorkDocTableClickGesture(
      { x: start.x, y: start.y },
      { x: event.clientX, y: event.clientY },
    )) return
    begin(start.row, start.col)
  }

  // 进入编辑后聚焦输入框，并把光标放到末尾
  useEffect(() => {
    if (!editor.editing) return
    focusTextInputAtEnd(inputRef.current)
  }, [editor.editing])

  // 切到只读（查看模式 / 权限变化）时立刻退出编辑，不留下一个可输入的格子
  useEffect(() => {
    if (readonly) setEditor(cancelWorkDocTableCellEditing)
  }, [readonly])

  return (
    <div className="bs-doc-table-host" contentEditable={false}>
      <table className="bs-doc-table" style={{ width: '100%' }}>
        <colgroup>
          {model.percents.map((percent, index) => (
            <col key={`col-${index}`} style={{ width: `${percent}%` }} />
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
                    'bs-doc-table-cell',
                    headerRow && rowIndex === 0 ? 'bs-doc-table-header-row' : '',
                    headerColumn && colIndex === 0 ? 'bs-doc-table-header-col' : '',
                  ].join(' ')}
                  style={{
                    height: `${model.heights[rowIndex]}px`,
                    textAlign: model.aligns[colIndex],
                  }}
                  onPointerDown={(event) => onCellPointerDown(event, rowIndex, colIndex)}
                  onPointerUp={onCellPointerUp}
                >
                  {editor.editing?.row === rowIndex && editor.editing.col === colIndex ? (
                    <input
                      ref={inputRef}
                      className="bs-doc-table-input"
                      value={editor.draft}
                      onChange={(event) => setEditor((current) => updateWorkDocTableCellDraft(current, event.target.value))}
                      onKeyDown={onKeyDown}
                      onBlur={commit}
                    />
                  ) : (
                    <span className="bs-doc-table-text">{cell}</span>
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
