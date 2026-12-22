import {
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import type {
  BsDocumentEditorActions,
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
  remapWorkDocTableActiveCell,
  resolveWorkDocTableRenderModel,
  setWorkDocTableCellBlocks,
  workDocTableCellBlocks,
  workDocTableColumnCount,
  type WorkDocTableStructureChange,
} from '@zengchaowu/shared/functions/work/workDocTable'
import { docPointAtClientPosition } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomHitTest'
import { BsDocumentEditorContext } from './context'
import { BsDocumentEditor } from './BsDocumentEditor'
import './bs-document-table.css'

/**
 * 文档内嵌表格（React 版）。
 *
 * 单元格支持块级内容（段落 / 标题 / 列表 / 引用 / 图片 / 代码块等，禁止嵌套表格）：
 * 展示态用 shared 的 `docToHtml` 渲染只读 HTML；按下单元格时直接把 `embedded`
 * 模式的迷你 `BsDocumentEditor` 渲染进当前 `<td>`，复用同一套输入 / 插件 / 斜杠菜单，
 * 单元格的 padding / border / 垂直居中 / 表头底色全部沿用原 td 样式。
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

/** 表格组件暴露给表格块的命令：行列增删前同步正在编辑的单元格坐标 */
export interface BsDocumentTableHandle {
  applyStructureChange: (change: WorkDocTableStructureChange, next: BsDocumentTableData) => void
}

export const BsDocumentTable = forwardRef<BsDocumentTableHandle, BsDocumentTableProps>(function BsDocumentTable({
  modelValue,
  headerRow = true,
  headerColumn = false,
  readonly = false,
  onChange,
}, ref) {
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
  /** 工具条结构变化预期到达的新行列数：用来区分自己发起的增删列与外部结构变化 */
  const expectedStructureShapeRef = useRef<{ rows: number; cols: number } | null>(null)
  const lastTableShapeRef = useRef({
    rows: modelValue.rows.length,
    cols: workDocTableColumnCount(modelValue),
  })
  /**
   * 单元格编辑器的状态：**只创建一次**。
   *
   * 控制器常驻，切换单元格只替换文档（`setDocument`），内嵌编辑器组件直接渲染在
   * 当前活动格的 td 内，复用 td 自身的边框、内边距与垂直居中。
   */
  const [cellEditorState, setCellEditorState] = useState<BsDocumentEditorState | null>(null)
  const cellControllerRef = useRef<DocEditorController | null>(null)
  /** 内嵌编辑器实例：首按进入单元格后，用它补起坐标驱动的拖选手势 */
  const cellEditorRef = useRef<BsDocumentEditorActions | null>(null)
  /**
   * 展示态上按下时的视口坐标。
   *
   * 首次按下发生在展示态 DOM 上、编辑器随后才挂载，浏览器原生拖选锚点随之失效；
   * 挂载完成时若指针仍未抬起，就以按下点为锚点补起编辑器的坐标拖选。
   */
  const pressedPointRef = useRef<CellCaretPoint | null>(null)
  const clearPressedPoint = useCallback(() => {
    pressedPointRef.current = null
  }, [])
  /** 指针仍按着：把这次按下补成拖选（点击场景抬起后无选区变化，同样安全） */
  const resumePressedSelection = useCallback(() => {
    const point = pressedPointRef.current
    if (!point) return
    cellEditorRef.current?.beginPointerGestureAt({ clientX: point.x, clientY: point.y })
  }, [])
  /**
   * 单元格展示态 HTML 缓存：表格数据不可变，未改动格子的值引用保持不变。
   * 输入时只重算变化的那一格，避免整张表每敲一个字都全量深拷贝 + 生成 HTML。
   */
  const cellHtmlCacheRef = useRef<Map<string, { source: unknown; html: string }> | null>(null)
  if (!cellHtmlCacheRef.current) cellHtmlCacheRef.current = new Map()

  /**
   * 渲染派生值（列宽、列宽百分比、行高、对齐、行列数）一次算齐。
   *
   * 注意渲染链路**不测量 DOM**：表格是行内节点，容器宽度由表格自己撑开，
   * 任何「量容器 → 算列宽」都会让宽度在渲染链路里自我放大 / 收缩；
   * 需要精确撑满正文栏时由工具栏「撑满宽度」写回数据。
   */
  const model = useMemo(() => resolveWorkDocTableRenderModel(modelValue), [modelValue])

  /** 退出编辑：展示态重新渲染，常驻控制器留给下一次进入复用 */
  const endCellEditing = useCallback(() => {
    activeCellRef.current = null
    setActiveCell(null)
    editorContextRef.current?.setActiveCellScope?.(null)
  }, [])

  /**
   * 行列增删前的坐标同步：正在编辑的格子跟着原内容一起移位。
   *
   * 不这样做的话活动格还停在旧下标，原内容会被内嵌编辑器继续占用新插入的列 / 行；
   * 删除包含活动格的行列则直接退出编辑。
   */
  const applyStructureChange = useCallback(
    (change: WorkDocTableStructureChange, next: BsDocumentTableData) => {
      const at = activeCellRef.current
      if (!at) return
      const mapped = remapWorkDocTableActiveCell(at, change)
      if (!mapped) {
        expectedStructureShapeRef.current = null
        endCellEditing()
        return
      }
      expectedStructureShapeRef.current = {
        rows: next.rows.length,
        cols: workDocTableColumnCount(next),
      }
      if (mapped !== at) {
        activeCellRef.current = mapped
        setActiveCell(mapped)
      }
    },
    [endCellEditing],
  )

  useImperativeHandle(ref, () => ({ applyStructureChange }), [applyStructureChange])

  /** 外部结构变化（撤销 / 协作）无法可靠映射活动格时退出编辑，避免内容写进错位的格子 */
  useLayoutEffect(() => {
    const shape = {
      rows: modelValue.rows.length,
      cols: workDocTableColumnCount(modelValue),
    }
    const last = lastTableShapeRef.current
    const shapeChanged = shape.rows !== last.rows || shape.cols !== last.cols
    lastTableShapeRef.current = shape
    if (!shapeChanged) return
    const expected = expectedStructureShapeRef.current
    if (expected && expected.rows === shape.rows && expected.cols === shape.cols) {
      expectedStructureShapeRef.current = null
      return
    }
    expectedStructureShapeRef.current = null
    if (activeCellRef.current) endCellEditing()
  }, [modelValue, endCellEditing])

  /**
   * 把光标落到点击位置：内嵌编辑器提交并布局完成后，用点击的视口坐标做命中测试。
   * 命中失败（点在格子空白处等）退回内容末尾。
   */
  const placeCellCaret = useCallback((point?: CellCaretPoint) => {
    const controller = cellControllerRef.current
    if (!controller || !activeCellRef.current) return
    const body = rootRef.current?.querySelector<HTMLElement>('[data-cw-doc-cell-editor] .bs-doc-body')
    if (body && document.activeElement !== body) body.focus({ preventScroll: true })
    const doc = controller.getState().doc
    const target =
      (point && body ? docPointAtClientPosition(body, point.x, point.y) : null) ?? docPointAtEnd(doc)
    controller.execute({ type: 'setSelection', selection: { anchor: target, head: target } })
  }, [])

  /** DOM 提交后定位光标，并在指针仍按着时接管这次拖选 */
  const placeCellCaretAfterRender = useCallback(
    (point?: CellCaretPoint) => {
      window.requestAnimationFrame(() => {
        placeCellCaret(point)
        resumePressedSelection()
      })
    },
    [placeCellCaret, resumePressedSelection],
  )

  /** 进入编辑：按下即进入（不等抬起），光标直接落到点击位置 */
  const beginCell = useCallback(
    (row: number, col: number, point?: CellCaretPoint) => {
      if (readonly) return
      const data = latestDataRef.current
      if (row < 0 || row >= data.rows.length || col < 0 || col >= workDocTableColumnCount(data)) return
      if (activeCellRef.current?.row === row && activeCellRef.current?.col === col) {
        // 已在编辑这一格：只按这次点击重新定位光标
        placeCellCaretAfterRender(point)
        return
      }
      const doc: DocDocument = {
        type: 'doc',
        content: workDocTableCellBlocks(data, row, col),
      }
      activeCellRef.current = { row, col }
      setActiveCell({ row, col })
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
      // DOM 提交后再定位：rAF 保证活动格内的编辑器已挂载并完成布局
      placeCellCaretAfterRender(point)
    },
    [placeCellCaretAfterRender, readonly],
  )

  useEffect(
    () => () => {
      editorContextRef.current?.setActiveCellScope?.(null)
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

  /** 点击正文其它区域时退出单元格编辑（斜杠菜单等弹层挂在正文外，不会误退出） */
  useEffect(() => {
    if (!activeCell) return
    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('[data-cw-doc-cell-editor]')) return
      const host = rootRef.current
      const cell = target.closest('[data-cw-doc-cell]')
      if (cell && host?.contains(cell)) return
      // 表格自己的工具栏 / 行列操作条 / 插入圆点都属于当前表格界面：
      // 点它们只作用在表格上，不能退出正在进行的单元格编辑
      const table = host?.closest('[data-doc-table]')
      if (table && table.contains(target)) return
      if (target.closest('.bs-doc-body')) endCellEditing()
    }
    document.addEventListener('pointerdown', onDocumentPointerDown, true)
    return () => document.removeEventListener('pointerdown', onDocumentPointerDown, true)
  }, [activeCell, endCellEditing])

  /** 单元格展示态 HTML：段落 / 标题 / 列表 / 图片 / 代码块都由 shared 统一输出 */
  function cellHtml(row: number, col: number): string {
    const data = latestDataRef.current
    const source = data.rows[row]?.[col] ?? ''
    const key = `${row}:${col}`
    const cache = cellHtmlCacheRef.current!
    const cached = cache.get(key)
    if (cached && cached.source === source) return cached.html
    const html = docToHtml({
      type: 'doc',
      content: workDocTableCellBlocks(data, row, col),
    })
    cache.set(key, { source, html })
    return html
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
    // 不让浏览器把焦点 / 原生选区锚点留在随后会被替换掉的展示态 DOM 上，
    // 拖选由编辑器挂载后按坐标接管
    event.preventDefault()
    pressedPointRef.current = { x: event.clientX, y: event.clientY }
    window.addEventListener('pointerup', clearPressedPoint, { once: true, capture: true })
    window.addEventListener('pointercancel', clearPressedPoint, { once: true, capture: true })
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
                  onMouseDown={(event) => {
                    if (readonly) return
                    const target = event.target
                    if (target instanceof Element && target.closest('[data-cw-doc-cell-editor]')) return
                    event.preventDefault()
                  }}
                >
                  {/* 活动格直接在 td 内渲染编辑器：格线、内边距、表头底色、垂直居中全部沿用 td 自身样式 */}
                  {activeCell?.row === rowIndex && activeCell?.col === colIndex && cellEditorState ? (
                    <div
                      className="bs-doc-table-cell-editor"
                      data-cw-doc-cell-editor
                      onPointerDown={(event) => event.stopPropagation()}
                      onMouseDown={(event) => {
                        event.stopPropagation()
                        const target = event.target
                        const current = event.currentTarget
                        if (target instanceof Element && current instanceof Element) {
                          const body = target.closest('.bs-doc-body')
                          if (body && current.contains(body)) return
                        }
                        event.preventDefault()
                      }}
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
                      <BsDocumentEditor ref={cellEditorRef} state={cellEditorState} embedded />
                    </div>
                  ) : (
                    <div
                      className="bs-doc-table-text bs-doc-body"
                      dangerouslySetInnerHTML={{ __html: cellHtml(rowIndex, colIndex) }}
                    />
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
})
