import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import type {
  BsDocumentEditorState,
  BsDocumentTableData,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { createDocEditorController, type DocEditorController } from '@zengchaowu/shared/functions/editor/doc/createDocEditorController'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import { docPointAtEnd } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { docToHtml } from '@zengchaowu/shared/functions/editor/doc/docHtmlWriter'
import type { DocDocument } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  moveWorkDocTableCell,
  resolveWorkDocTableRenderModel,
  setWorkDocTableCellBlocks,
  workDocTableCellBlocks,
  workDocTableColumnCount,
} from '@zengchaowu/shared/functions/work/workDocTable'
import { docPointAtClientPosition } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomHitTest'
import { BsDocumentEditorContext } from './context'
import { BsDocumentEditor } from './BsDocumentEditor'
import './bs-document-table.css'

/**
 * 文档内嵌表格（React 版）。
 *
 * 单元格支持块级内容（段落 / 标题 / 列表 / 引用 / 图片 / 代码块等，禁止嵌套表格）：
 * 展示态用 shared 的 `docToHtml` 渲染只读 HTML；按下单元格时在覆盖层挂一个
 * `embedded` 模式的迷你 `BsDocumentEditor`，复用同一套输入 / 插件 / 斜杠菜单。
 * 行列增删、列宽行高拖拽、表头开关以及右键菜单由宿主的 `BsDocumentTableAxisControls`
 * / `BsDocumentTableToolbar` 负责。
 */
export interface BsDocumentTableProps {
  /** 受控数据：行优先的单元格（纯文本或块节点数组） */
  modelValue: BsDocumentTableData
  /** 第一行是否作为表头（加底、加粗），只影响视觉 */
  headerRow?: boolean
  /** 第一列是否作为标题列（加底、加粗），只影响视觉 */
  headerColumn?: boolean
  /** 只读：不进入编辑，用于文档预览与导出截图 */
  readonly?: boolean
  /** 表格数据变化 */
  onChange?: (data: BsDocumentTableData) => void
}

/** 点击落点（视口坐标） */
type CellCaretPoint = { x: number; y: number }

export function BsDocumentTable({
  modelValue,
  headerRow = true,
  headerColumn = false,
  readonly = false,
  onChange,
}: BsDocumentTableProps) {
  const editorContext = useContext(BsDocumentEditorContext)
  const rootRef = useRef<HTMLDivElement | null>(null)
  /** 最新的表格数据：连续输入时 props 回流有延迟，回写以这里为准 */
  const latestDataRef = useRef(modelValue)
  latestDataRef.current = modelValue
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const editorContextRef = useRef(editorContext)
  editorContextRef.current = editorContext

  const [activeCell, setActiveCell] = useState<{ row: number; col: number } | null>(null)
  /** 活动格镜像：回调闭包里读最新值，避免因 activeCell 变化重建 beginCell */
  const activeCellRef = useRef<{ row: number; col: number } | null>(null)
  /**
   * 单元格编辑器的状态：**只创建一次**。
   *
   * 切换单元格只替换常驻控制器的文档（`setDocument`），组件实例与插件运行时都不重建，
   * 否则每点一格都要重新挂载整套编辑器，光标明显晚于正文出现。
   */
  const [cellEditorState, setCellEditorState] = useState<BsDocumentEditorState | null>(null)
  const cellControllerRef = useRef<DocEditorController | null>(null)
  /** 覆盖层相对表格容器的定位（单元格左上角与尺寸） */
  const [editorBox, setEditorBox] = useState<CSSProperties | null>(null)

  /**
   * 渲染派生值（列宽、列宽百分比、行高、对齐、行列数）一次算齐。
   *
   * 注意渲染链路**不测量 DOM**：表格是行内节点，容器宽度由表格自己撑开，
   * 任何「量容器 → 算列宽」都会让宽度在渲染链路里自我放大 / 收缩；
   * 需要精确撑满正文栏时由工具栏「撑满宽度」写回数据。
   */
  const model = useMemo(() => resolveWorkDocTableRenderModel(modelValue), [modelValue])

  /** 覆盖层要盖住的格子是否是表头：表头有独立底色，覆盖层必须一致，否则会透出下面的展示态文字 */
  const editorBoxOnHeader =
    activeCell != null &&
    ((headerRow && activeCell.row === 0) || (headerColumn && activeCell.col === 0))

  /** 退出编辑：只隐藏覆盖层，常驻控制器留给下一次进入复用 */
  const endCellEditing = useCallback(() => {
    activeCellRef.current = null
    setActiveCell(null)
    setEditorBox(null)
    editorContextRef.current?.setActiveCellScope?.(null)
  }, [])

  /**
   * 覆盖层定位：按活动格在表格容器里的偏移与尺寸摆放。
   *
   * 用 `offsetLeft / offsetTop` 而不是 `getBoundingClientRect`：容器滚动时表格与
   * 覆盖层一起移动，偏移量不变，不需要在滚动里重新测量。
   */
  const measureEditorBox = useCallback(() => {
    const host = rootRef.current
    const at = activeCellRef.current
    if (!host || !at) {
      setEditorBox(null)
      return
    }
    const cell = host.querySelector<HTMLElement>(
      `td[data-cw-doc-row="${at.row}"][data-cw-doc-col="${at.col}"]`,
    )
    if (!cell) {
      setEditorBox(null)
      return
    }
    setEditorBox({
      left: `${cell.offsetLeft}px`,
      top: `${cell.offsetTop}px`,
      width: `${cell.offsetWidth}px`,
      height: `${cell.offsetHeight}px`,
    })
  }, [])

  /**
   * 把光标落到点击位置：内嵌编辑器提交并布局完成后，用点击的视口坐标做命中测试。
   * 命中失败（点在格子空白处等）退回内容末尾，与旧输入框行为一致。
   */
  const placeCellCaret = useCallback((point?: CellCaretPoint) => {
    const controller = cellControllerRef.current
    if (!controller || !activeCellRef.current) return
    const body = rootRef.current?.querySelector<HTMLElement>('[data-cw-doc-cell-editor] .bs-doc-body')
    const doc = controller.getState().doc
    const target =
      (point && body ? docPointAtClientPosition(body, point.x, point.y) : null) ?? docPointAtEnd(doc)
    controller.execute({ type: 'setSelection', selection: { anchor: target, head: target } })
  }, [])

  /** 进入编辑：按下即进入（不等抬起），光标直接落到点击位置 */
  const beginCell = useCallback(
    (row: number, col: number, point?: CellCaretPoint) => {
      if (readonly) return
      const data = latestDataRef.current
      if (row < 0 || row >= data.rows.length || col < 0 || col >= workDocTableColumnCount(data)) return
      if (activeCellRef.current?.row === row && activeCellRef.current?.col === col) {
        // 已在编辑这一格：只按这次点击重新定位光标
        window.requestAnimationFrame(() => placeCellCaret(point))
        return
      }
      const doc: DocDocument = {
        type: 'doc',
        content: workDocTableCellBlocks(data, row, col),
      }
      activeCellRef.current = { row, col }
      setActiveCell({ row, col })
      measureEditorBox()
      if (cellControllerRef.current) {
        cellControllerRef.current.setDocument(doc)
      } else {
        const controller = createDocEditorController({
          doc,
          // 回写按「当前活动格」定位：控制器常驻，闭包里不能捕获 row / col
          onChange: (next: DocEditorState, previous: DocEditorState) => {
            if (next.doc === previous.doc) return
            const at = activeCellRef.current
            if (!at) return
            const current = latestDataRef.current
            const updated = setWorkDocTableCellBlocks(current, at.row, at.col, next.doc.content)
            if (updated === current) return
            latestDataRef.current = updated
            onChangeRef.current?.(updated)
          },
        })
        cellControllerRef.current = controller
        // 把单元格的实时状态注册给外层编辑器：工具栏切换加粗 / 斜体等时应用到这一格
        controller.subscribe((next) => {
          editorContextRef.current?.setActiveCellScope?.({ controller, state: next })
        })
        const context = editorContextRef.current
        setCellEditorState({
          controller,
          readonly,
          uploadImage: context?.uploadImage,
          highlightCode: context?.highlightCode,
        })
      }
      const controller = cellControllerRef.current
      if (controller) {
        editorContextRef.current?.setActiveCellScope?.({
          controller,
          state: controller.getState(),
        })
      }
      // DOM 提交后再定位：rAF 保证覆盖层已按新单元格摆好、内嵌编辑器已挂载并完成布局
      window.requestAnimationFrame(() => {
        measureEditorBox()
        placeCellCaret(point)
      })
    },
    [measureEditorBox, placeCellCaret, readonly],
  )

  useEffect(
    () => () => {
      cellControllerRef.current?.destroy()
      cellControllerRef.current = null
    },
    [],
  )

  useEffect(() => {
    if (readonly) endCellEditing()
  }, [endCellEditing, readonly])

  useEffect(() => {
    const at = activeCell
    if (at && (at.row >= model.rowCount || at.col >= model.colCount)) endCellEditing()
  }, [activeCell, endCellEditing, model.colCount, model.rowCount])

  /** 列宽 / 行高变化后覆盖层要重新贴合单元格 */
  useEffect(() => {
    if (activeCell) measureEditorBox()
  }, [activeCell, measureEditorBox, model.heights, model.percents])

  /** 点击正文其它区域时退出单元格编辑（斜杠菜单等弹层挂在正文外，不会误退出） */
  useEffect(() => {
    if (!activeCell) return
    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('[data-cw-doc-cell-editor]')) return
      const cell = target.closest('[data-cw-doc-cell]')
      if (cell && rootRef.current?.contains(cell)) return
      if (target.closest('.bs-doc-body')) endCellEditing()
    }
    document.addEventListener('pointerdown', onDocumentPointerDown, true)
    return () => document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  }, [activeCell, endCellEditing])

  /** 单元格展示态 HTML：段落 / 标题 / 列表 / 图片 / 代码块都由 shared 统一输出 */
  function cellHtml(row: number, col: number): string {
    const blocks = workDocTableCellBlocks(latestDataRef.current, row, col)
    return docToHtml({ type: 'doc', content: blocks })
  }

  function onCellPointerDown(
    event: ReactPointerEvent<HTMLTableCellElement>,
    row: number,
    col: number,
  ) {
    // 不让外层正文编辑器把表格里的点击当成正文定位
    event.stopPropagation()
    if (event.button !== 0 || readonly) return
    const target = event.target
    // 点的是正在编辑的内嵌编辑器：交给它自己处理光标
    if (target instanceof Element && target.closest('[data-cw-doc-cell-editor]')) return
    beginCell(row, col, { x: event.clientX, y: event.clientY })
  }

  /** 阻止内嵌编辑器的 DOM 事件冒泡到外层正文编辑器 */
  function stopEditorEvent(event: { stopPropagation: () => void }) {
    event.stopPropagation()
  }

  /**
   * Tab 必须在捕获阶段拦下：内嵌编辑器自身会先处理 Tab 并插入全角空格，
   * 冒泡到单元格时已经多了一个字符。
   */
  function onCellEditorKeydownCapture(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Tab') return
    event.preventDefault()
    event.stopPropagation()
    const at = activeCellRef.current
    if (!at) return
    const data = latestDataRef.current
    const next = moveWorkDocTableCell(
      at,
      event.shiftKey ? 'left' : 'right',
      data.rows.length,
      workDocTableColumnCount(data),
    )
    if (next) beginCell(next.row, next.col)
    else endCellEditing()
  }

  /** 单元格内嵌编辑器的快捷键：Esc 退出；其余交给编辑器自身 */
  function onCellEditorKeydown(event: ReactKeyboardEvent<HTMLDivElement>) {
    event.stopPropagation()
    if (event.key === 'Escape' && !event.defaultPrevented) {
      event.preventDefault()
      event.stopPropagation()
      endCellEditing()
    }
  }

  return (
    <div
      ref={rootRef}
      className="bs-doc-table-host"
      contentEditable={false}
      onContextMenuCapture={() => endCellEditing()}
    >
      <table className="bs-doc-table">
        <colgroup>
          {model.percents.map((width, index) => (
            <col key={`col-${index}`} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
        <tbody>
          {modelValue.rows.map((row, rowIndex) => (
            <tr key={`row-${rowIndex}`}>
              {row.map((_, colIndex) => (
                <td
                  key={`cell-${rowIndex}-${colIndex}`}
                  data-cw-doc-cell
                  data-cw-doc-row={rowIndex}
                  data-cw-doc-col={colIndex}
                  className={[
                    'bs-doc-table-cell',
                    headerRow && rowIndex === 0 ? 'bs-doc-table-header-row' : '',
                    headerColumn && colIndex === 0 ? 'bs-doc-table-header-col' : '',
                  ].filter(Boolean).join(' ')}
                  style={{ height: `${model.heights[rowIndex]}px`, textAlign: model.aligns[colIndex] }}
                  onPointerDown={(event) => onCellPointerDown(event, rowIndex, colIndex)}
                >
                  <div
                    className="bs-doc-table-text bs-doc-body"
                    aria-hidden={
                      activeCell?.row === rowIndex && activeCell?.col === colIndex ? true : undefined
                    }
                    dangerouslySetInnerHTML={{ __html: cellHtml(rowIndex, colIndex) }}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {/*
        单元格编辑器常驻在表格容器里，靠绝对定位盖住当前活动格：
        组件实例与插件运行时只初始化一次，切换单元格只换文档，避免每次点击重新挂载。
      */}
      {cellEditorState ? (
        <div
          className={[
            'bs-doc-table-cell-editor',
            editorBoxOnHeader ? 'bs-doc-table-cell-editor-header' : '',
          ].filter(Boolean).join(' ')}
          data-cw-doc-cell-editor
          style={{
            ...(editorBox ?? {}),
            display: activeCell && editorBox ? undefined : 'none',
          }}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDownCapture={onCellEditorKeydownCapture}
          onKeyDown={onCellEditorKeydown}
          onBeforeInput={stopEditorEvent}
          onInput={stopEditorEvent}
          onPaste={stopEditorEvent}
          onCopy={stopEditorEvent}
          onCut={stopEditorEvent}
          onDrop={stopEditorEvent}
          onCompositionStart={stopEditorEvent}
          onCompositionEnd={stopEditorEvent}
          onDoubleClick={stopEditorEvent}
          onMouseOver={stopEditorEvent}
          onMouseOut={stopEditorEvent}
        >
          <BsDocumentEditor state={cellEditorState} embedded />
        </div>
      ) : null}
    </div>
  )
}
