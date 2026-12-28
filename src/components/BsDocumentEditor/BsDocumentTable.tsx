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
import { canRedoDocHistory, canUndoDocHistory } from '@zengchaowu/shared/functions/editor/doc/docHistory'
import { docPointAtEnd, docPointAtStart, isSameDocPoint } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { normalizeDocSelection } from '@zengchaowu/shared/functions/editor/doc/docSelection'
import {
  hasDocVerticalProgress,
  isDocCaretAtEnd,
  isDocCaretAtStart,
  moveDocSelectionHorizontal,
  resolveDocVerticalAtomPoint,
} from '@zengchaowu/shared/functions/editor/doc/docNavigation'
import type { DocDocument, DocPoint } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type { DocTableCursorPresence } from '@zengchaowu/shared/functions/collab/docCollabCursor'
import { advanceWorkDocTableCellSelectAll } from '@zengchaowu/shared/functions/work/workDocTableSelectAll'
import {
  mergeWorkDocTableCells,
  moveWorkDocTableCell,
  remapWorkDocTableActiveCell,
  resolveWorkDocTableRenderModel,
  setWorkDocTableCellBlocks,
  unmergeWorkDocTableCells,
  workDocTableCellBlocks,
  workDocTableColumnCount,
  workDocTableMergeAt,
  workDocTableRectMerges,
  type WorkDocTableRect,
  type WorkDocTableStructureChange,
} from '@zengchaowu/shared/functions/work/workDocTable'
import {
  deleteWorkDocTableSelection,
  orderWorkDocTableSelection,
  serializeWorkDocTableSelection,
  workDocTableCellDocument,
  workDocTableSelectionCells,
  workDocTableSelectionNeighborBorders,
  workDocTableSelectionRanges,
  workDocTableSelectionRect,
  type WorkDocTableSelection,
  type WorkDocTableSelectionPoint,
} from '@zengchaowu/shared/functions/work/workDocTableSelection'
import {
  clearDocSelectionHighlight,
  writeDocSelectionHighlight,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { docPointAtClientPosition } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomHitTest'
import { docPointFromVerticalStep } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomVerticalNav'
import { DOC_TABLE_ROW_SPACER_ATTR } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docTableRowVirtualization'
import { useDocTableRowVirtualScroll } from './useDocTableRowVirtualScroll'
import { BsDocumentEditorContext } from './context'
import { BsDocumentEditor } from './BsDocumentEditor'
import { BsDocumentReadonlyView } from './BsDocumentReadonlyView'
import './bs-document-table.css'

/**
 * 文档内嵌表格（React 版）。
 *
 * 单元格支持块级内容（段落 / 标题 / 列表 / 引用 / 图片 / 代码块等，禁止嵌套表格）：
 * 展示态用同一套只读文档树组件渲染；按下单元格时直接把 `embedded`
 * 模式的迷你 `BsDocumentEditor` 渲染进当前 `<td>`，复用同一套输入 / 插件 / 斜杠菜单，
 * 单元格的 padding / border / 垂直居中 / 表头底色全部沿用原 td 样式。
 * 行列增删、列宽行高拖拽、表头开关以及右键菜单由宿主的 `BsDocumentTableAxisControls`
 * / `BsDocumentTableToolbar` 负责。
 */
/** 两个选中格集合是否完全一致（用于避免每次 pointermove 都替换选中状态） */
function sameStringSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  if (a.size !== b.size) return false
  for (const key of a) if (!b.has(key)) return false
  return true
}

/** 相邻格补边表是否一致 */
function sameEdgeRecord(a: Record<string, string>, b: Record<string, string>): boolean {
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((key) => a[key] === b[key])
}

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
  /** 挂载窗口或行高变化：宿主据此让行列控制条重新测量 */
  onLayoutChange?: () => void
  /** 单元格内 Ctrl+A 升级到整表：退出格编辑并选中整个表格块 */
  onSelectTable?: () => void
  /** 单元格内方向键走到表格边界：退出表格并把光标交给外层 */
  onExitTable?: (direction: 'up' | 'down' | 'left' | 'right') => void
  /** 表格内光标 / 跨格选区变化：供协同层广播给其他端 */
  onPresenceChange?: (presence: DocTableCursorPresence | null) => void
  /** 选中的单元格矩形变化（含合并区扩展）；null 表示当前没有选中格 */
  onSelectionChange?: (rect: WorkDocTableRect | null) => void
}

/** 点击落点（视口坐标） */
type CellCaretPoint = { x: number; y: number }

/** 表格组件暴露给表格块的命令：结构变化同步 / 键盘进入指定格编辑 / 合并与拆分 */
export interface BsDocumentTableHandle {
  applyStructureChange: (change: WorkDocTableStructureChange, next: BsDocumentTableData) => void
  beginCellEdit: (row: number, col: number, edge?: 'start' | 'end') => void
  mergeSelection: () => void
  unmergeSelection: () => void
}

export const BsDocumentTable = forwardRef<BsDocumentTableHandle, BsDocumentTableProps>(function BsDocumentTable({
  modelValue,
  headerRow = true,
  headerColumn = false,
  readonly = false,
  onChange,
  onLayoutChange,
  onSelectTable,
  onExitTable,
  onPresenceChange,
  onSelectionChange,
}, ref) {
  const editorContext = useContext(BsDocumentEditorContext)
  const rootRef = useRef<HTMLDivElement | null>(null)
  /** 最新的表格数据：连续输入时 props 回流有延迟，回写以这里为准 */
  const latestDataRef = useRef(modelValue)
  latestDataRef.current = modelValue
  /** 正在把外层表格数据同步进活动格控制器：此时不能再把格子回写外层，避免循环与多压撤销步 */
  const syncingCellFromTableRef = useRef(false)
  /** 格内嵌入编辑器是否聚焦：聚焦时格内有可见光标，失焦时不向远端广播幽灵光标 */
  const cellEditorFocusedRef = useRef(false)
  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange
  const onSelectTableRef = useRef(onSelectTable)
  onSelectTableRef.current = onSelectTable
  const onExitTableRef = useRef(onExitTable)
  onExitTableRef.current = onExitTable
  const onPresenceChangeRef = useRef(onPresenceChange)
  onPresenceChangeRef.current = onPresenceChange
  const onSelectionChangeRef = useRef(onSelectionChange)
  onSelectionChangeRef.current = onSelectionChange
  const editorContextRef = useRef(editorContext)
  editorContextRef.current = editorContext
  /** 单元格内连续 Ctrl+A 的阶段：0 未按、1 已选当前行、2 已选整格 */
  const cellSelectAllStageRef = useRef(0)

  const [activeCell, setActiveCell] = useState<{ row: number; col: number } | null>(null)
  /** 跨格选区覆盖到的单元格 key（`row:col`）：用于给被选中的 td 加高亮态 */
  const [selectedCells, setSelectedCells] = useState<Set<string>>(() => new Set())
  /** 选区上 / 左外边界相邻未选中格要补染的共享边（b / r），保证外圈也是 1px 高亮 */
  const [selectedNeighborEdges, setSelectedNeighborEdges] = useState<Record<string, string>>({})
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
   * 只接受实例、不接受卸载时的 null：切换活动格时旧格卸载可能晚于新格挂载，
   * 旧格传来的 null 不能把新格实例清掉；清空在退出编辑 / 表格卸载时统一处理。
   */
  const setCellEditorRef = useCallback((instance: BsDocumentEditorActions | null) => {
    if (instance) cellEditorRef.current = instance
  }, [])
  /**
   * 展示态上按下时的视口坐标。
   *
   * 首次按下发生在展示态 DOM 上、编辑器随后才挂载，浏览器原生拖选锚点随之失效；
   * 挂载完成时若指针仍未抬起，就以按下点为锚点补起编辑器的坐标拖选。
   */
  const pressedPointRef = useRef<CellCaretPoint | null>(null)
  /** 跨格拖选候选起点：按下时记录所在格与格内文档点 */
  const dragCandidateRef = useRef<{
    pointerId: number
    anchor: WorkDocTableSelectionPoint
    /** 本次拖选是否已被表格层接管过（跨过格），拖回起始格时仍需按坐标更新单格选区 */
    ownsSelection: boolean
  } | null>(null)
  /** 当前跨格选区；DOM 选区只负责高亮，复制 / 删除由表格层按模型处理 */
  const tableSelectionRef = useRef<WorkDocTableSelection | null>(null)
  /**
   * 当前选中的单元格矩形。
   *
   * 跨格拖选取整片矩形（合并区整块计入）；只在某一格内时取该格，
   * 该格属于合并区则取整个合并区，工具栏据此判断「合并 / 拆分单元格」是否可用。
   */
  const currentSelectionRect = useCallback((): WorkDocTableRect | null => {
    const selection = tableSelectionRef.current
    const data = latestDataRef.current
    if (selection) return workDocTableSelectionRect(data, selection)
    const at = activeCellRef.current
    if (!at) return null
    const merge = workDocTableMergeAt(data, at.row, at.col)
    if (merge) return { ...merge }
    return { row: at.row, col: at.col, rowSpan: 1, colSpan: 1 }
  }, [])
  /** 上报表格内的光标 / 跨格选区，供协同层广播给其他端 */
  const reportPresence = useCallback(() => {
    onSelectionChangeRef.current?.(currentSelectionRect())
    const selection = tableSelectionRef.current
    if (selection) {
      onPresenceChangeRef.current?.({
        cells: {
          anchorRow: selection.anchor.row,
          anchorCol: selection.anchor.col,
          headRow: selection.head.row,
          headCol: selection.head.col,
        },
      })
      return
    }
    const at = activeCellRef.current
    const controller = cellControllerRef.current
    if (at && controller && cellEditorFocusedRef.current) {
      onPresenceChangeRef.current?.({
        cell: { row: at.row, col: at.col, selection: controller.getState().selection },
      })
      return
    }
    onPresenceChangeRef.current?.(null)
  }, [currentSelectionRect])
  const clearPressedPoint = useCallback(() => {
    pressedPointRef.current = null
  }, [])
  /** 指针仍按着：把这次按下补成拖选（点击场景抬起后无选区变化，同样安全） */
  const resumePressedSelection = useCallback(() => {
    const point = pressedPointRef.current
    if (!point || tableSelectionRef.current) return
    cellEditorRef.current?.beginPointerGestureAt({ clientX: point.x, clientY: point.y })
  }, [])
  /**
   * 单元格展示态文档缓存：表格数据不可变，未改动格子的值引用保持不变。
   * 输入时只重算变化的那一格，避免整张表每敲一个字都全量重建文档。
   */
  const cellDocCacheRef = useRef<Map<string, { source: unknown; doc: DocDocument }> | null>(null)
  if (!cellDocCacheRef.current) cellDocCacheRef.current = new Map()

  /**
   * 渲染派生值（列宽、列宽百分比、行高、对齐、行列数）一次算齐。
   *
   * 注意渲染链路**不测量 DOM**：表格是行内节点，容器宽度由表格自己撑开，
   * 任何「量容器 → 算列宽」都会让宽度在渲染链路里自我放大 / 收缩；
   * 需要精确撑满正文栏时由工具栏「撑满宽度」写回数据。
   */
  const model = useMemo(() => resolveWorkDocTableRenderModel(modelValue), [modelValue])

  /** 行窗口化：只挂载视口附近的行，占位行顶住表格总高度；有跨行合并时整表渲染 */
  const pinnedRows = useMemo(() => (activeCell ? [activeCell.row] : []), [activeCell])
  const { items: rowItems } = useDocTableRowVirtualScroll({
    rootRef,
    heights: model.heights,
    cacheKey: modelValue,
    pinnedRows,
    disabled: model.rowSpanned,
    onLayoutChange,
  })

  /** 退出编辑：展示态重新渲染，常驻控制器留给下一次进入复用 */
  const endCellEditing = useCallback(() => {
    clearTableSelection()
    cellSelectAllStageRef.current = 0
    activeCellRef.current = null
    setActiveCell(null)
    cellEditorRef.current = null
    cellEditorFocusedRef.current = false
    editorContextRef.current?.setActiveCellScope?.(null)
    reportPresence()
  }, [reportPresence])

  /**
   * 行列增删前的坐标同步：正在编辑的格子跟着原内容一起移位。
   *
   * 不这样做的话活动格还停在旧下标，原内容会被内嵌编辑器继续占用新插入的列 / 行；
   * 删除包含活动格的行列则直接退出编辑。
   */
  const applyStructureChange = useCallback(
    (change: WorkDocTableStructureChange, next: BsDocumentTableData) => {
      clearTableSelection()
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
      reportPresence()
    },
    [endCellEditing, reportPresence],
  )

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

  /** 外层文档撤销 / 协作改写表格时，把活动格同步成最新内容 */
  useLayoutEffect(() => {
    const at = activeCellRef.current
    const controller = cellControllerRef.current
    if (!at || !controller) return
    const blocks = workDocTableCellBlocks(modelValue, at.row, at.col)
    if (controller.getState().doc.content === blocks) return
    syncingCellFromTableRef.current = true
    try {
      controller.setDocument({ type: 'doc', content: blocks })
    } finally {
      syncingCellFromTableRef.current = false
    }
  }, [modelValue])

  /**
   * 把光标落到点击位置：内嵌编辑器提交并布局完成后，用点击的视口坐标做命中测试。
   * 命中失败（点在格子空白处等）退回内容末尾。
   */
  const placeCellCaret = useCallback((point?: CellCaretPoint, edge: 'start' | 'end' = 'end') => {
    const controller = cellControllerRef.current
    if (!controller || !activeCellRef.current) return
    const body = rootRef.current?.querySelector<HTMLElement>('[data-cw-doc-cell-editor] .bs-doc-body')
    if (body && document.activeElement !== body) body.focus({ preventScroll: true })
    const doc = controller.getState().doc
    const fallback = edge === 'start' ? docPointAtStart(doc) : docPointAtEnd(doc)
    const target =
      (point && body ? docPointAtClientPosition(body, point.x, point.y) : null) ?? fallback
    controller.execute({ type: 'setSelection', selection: { anchor: target, head: target } })
    reportPresence()
  }, [reportPresence])

  /** DOM 提交后定位光标，并在指针仍按着时接管这次拖选 */
  const placeCellCaretAfterRender = useCallback(
    (point?: CellCaretPoint, edge?: 'start' | 'end') => {
      window.requestAnimationFrame(() => {
        placeCellCaret(point, edge)
        resumePressedSelection()
      })
    },
    [placeCellCaret, resumePressedSelection],
  )

  /** 进入编辑：按下即进入（不等抬起），光标直接落到点击位置 */
  const beginCell = useCallback(
    (row: number, col: number, point?: CellCaretPoint, edge?: 'start' | 'end') => {
      if (readonly) return
      const data = latestDataRef.current
      if (row < 0 || row >= data.rows.length || col < 0 || col >= workDocTableColumnCount(data)) return
      cellSelectAllStageRef.current = 0
      if (activeCellRef.current?.row === row && activeCellRef.current?.col === col) {
        // 已在编辑这一格：只按这次点击重新定位光标
        placeCellCaretAfterRender(point, edge)
        return
      }
      const doc: DocDocument = {
        type: 'doc',
        content: workDocTableCellBlocks(data, row, col),
      }
      activeCellRef.current = { row, col }
      cellEditorFocusedRef.current = false
      setActiveCell({ row, col })
      if (cellControllerRef.current) {
        cellControllerRef.current.setDocument(doc)
      } else {
        const controller = createDocEditorController({
          doc,
          // 回写按「当前活动格」定位：控制器常驻，闭包里不能捕获 row / col
          onChange: (next: DocEditorState, previous: DocEditorState) => {
            if (syncingCellFromTableRef.current) return
            if (next.doc !== previous.doc) {
              const at = activeCellRef.current
              if (at) {
                const current = latestDataRef.current
                const updated = setWorkDocTableCellBlocks(current, at.row, at.col, next.doc.content)
                if (updated !== current) {
                  latestDataRef.current = updated
                  onChangeRef.current?.(updated)
                }
              }
            }
            reportPresence()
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
          // 单元格没有占位文案：展示态是空白，进入编辑也不能凭空多出 placeholder
          placeholder: '',
          uploadImage: context?.uploadImage,
          highlightCode: context?.highlightCode,
          renderFormula: context?.renderFormula,
          onFocusChange: (focused) => {
            cellEditorFocusedRef.current = focused
            reportPresence()
          },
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
      placeCellCaretAfterRender(point, edge)
    },
    [placeCellCaretAfterRender, readonly, reportPresence],
  )

  /**
   * 键盘从表格外槽进入指定单元格编辑。
   *
   * `edge` 决定光标落在格内内容开头还是末尾：左侧槽按右进首格落开头，
   * 右侧槽按左进末格落末尾，与退出时的外槽落点对称。
   */
  const beginCellEdit = useCallback(
    (row: number, col: number, edge: 'start' | 'end' = 'end') => {
      beginCell(row, col, undefined, edge)
    },
    [beginCell],
  )

  /**
   * 合并当前选中的单元格。
   *
   * 只选中一格时无从合并；合并会把各格内容汇总到左上角，
   * 正在编辑的格子随之失效，因此先退出编辑再写回新数据。
   */
  const mergeSelection = useCallback(() => {
    const rect = currentSelectionRect()
    if (!rect) return
    const current = latestDataRef.current
    const next = mergeWorkDocTableCells(current, rect)
    if (next === current) return
    endCellEditing()
    latestDataRef.current = next
    onChangeRef.current?.(next)
  }, [currentSelectionRect, endCellEditing])

  /** 拆分当前选中范围内命中的合并区 */
  const unmergeSelection = useCallback(() => {
    const rect = currentSelectionRect()
    if (!rect) return
    const current = latestDataRef.current
    let next = current
    for (const merge of workDocTableRectMerges(current, rect)) {
      next = unmergeWorkDocTableCells(next, merge.row, merge.col)
    }
    if (next === current) return
    endCellEditing()
    latestDataRef.current = next
    onChangeRef.current?.(next)
  }, [currentSelectionRect, endCellEditing])

  useImperativeHandle(
    ref,
    () => ({ applyStructureChange, beginCellEdit, mergeSelection, unmergeSelection }),
    [applyStructureChange, beginCellEdit, mergeSelection, unmergeSelection],
  )

  useEffect(
    () => () => {
      cellEditorRef.current = null
      editorContextRef.current?.setActiveCellScope?.(null)
      cellControllerRef.current?.destroy()
      cellControllerRef.current = null
      editorContextRef.current?.reportTablePresence?.(null)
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
      clearTableSelection()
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

  /** 跨格拖选的 window 级指针跟踪：离开起始格后接管高亮 */
  useEffect(() => {
    window.addEventListener('pointermove', onTableWindowPointerMove, true)
    window.addEventListener('pointerup', onTableWindowPointerUp, true)
    window.addEventListener('pointercancel', onTableWindowPointerUp, true)
    return () => {
      window.removeEventListener('pointermove', onTableWindowPointerMove, true)
      window.removeEventListener('pointerup', onTableWindowPointerUp, true)
      window.removeEventListener('pointercancel', onTableWindowPointerUp, true)
      clearTableSelection()
    }
  }, [])

  /** 单元格展示态文档：与进入编辑态使用同一份模型，展示由只读文档树组件渲染 */
  function cellDoc(row: number, col: number): DocDocument {
    const data = latestDataRef.current
    const source = data.rows[row]?.[col] ?? ''
    const key = `${row}:${col}`
    const cache = cellDocCacheRef.current!
    const cached = cache.get(key)
    if (cached && cached.source === source) return cached.doc
    const doc = workDocTableCellDocument(data, row, col)
    cache.set(key, { source, doc })
    return doc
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
  /** 单元格编辑器内部还能沿 visual line 上下移动时交给它自己处理；走不动才切行 / 退出表格 */
  function canMoveWithinCell(wrapper: HTMLElement | null, direction: -1 | 1): boolean {
    const controller = cellControllerRef.current
    if (!controller) return true
    const state = controller.getState()
    if (!isSameDocPoint(state.selection.anchor, state.selection.head)) return true
    const body = wrapper?.querySelector<HTMLElement>('.bs-doc-body')
    if (!body) return true
    const next = docPointFromVerticalStep(body, state.selection.head, direction)
    if (!next) return false
    const stepPoint = resolveDocVerticalAtomPoint(state.doc, state.selection.head, next, direction) ?? next
    return hasDocVerticalProgress(state.selection.head, stepPoint, direction)
  }

  /** 单元格内左右方向键在当前光标位置是否还能继续移动（含折行边界亲和性变化） */
  function canMoveWithinCellHorizontally(direction: -1 | 1): boolean {
    const controller = cellControllerRef.current
    if (!controller) return true
    const state = controller.getState()
    if (!isSameDocPoint(state.selection.anchor, state.selection.head)) return true
    const from = state.selection.head
    const next = moveDocSelectionHorizontal(state.doc, state.selection, direction, { extend: false }).head
    if (!isSameDocPoint(from, next)) return true
    return (from.affinity ?? '') !== (next.affinity ?? '')
  }

  function onCellEditorKeydownCapture(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const direction = event.key === 'ArrowLeft' ? -1 : 1
      if (canMoveWithinCellHorizontally(direction)) return
      event.preventDefault()
      event.stopPropagation()
      const at = activeCellRef.current
      if (!at) return
      const data = latestDataRef.current
      const colCount = workDocTableColumnCount(data)
      const nextCol = at.col + direction
      if (nextCol >= 0 && nextCol < colCount) {
        beginCell(at.row, nextCol, undefined, direction < 0 ? 'end' : 'start')
        return
      }
      // 表格按阅读顺序换行：首列左移去上一行末尾，末列右移去下一行开头；只有首尾边界才退出表格
      const nextRow = at.row + direction
      if (colCount > 0 && nextRow >= 0 && nextRow < data.rows.length) {
        beginCell(nextRow, direction < 0 ? colCount - 1 : 0, undefined, direction < 0 ? 'end' : 'start')
        return
      }
      endCellEditing()
      onExitTableRef.current?.(direction < 0 ? 'left' : 'right')
      return
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      const direction = event.key === 'ArrowUp' ? -1 : 1
      if (canMoveWithinCell(event.currentTarget, direction)) return
      event.preventDefault()
      event.stopPropagation()
      const at = activeCellRef.current
      if (!at) return
      const data = latestDataRef.current
      const nextRow = at.row + direction
      if (nextRow >= 0 && nextRow < data.rows.length) {
        beginCell(nextRow, at.col)
        return
      }
      endCellEditing()
      onExitTableRef.current?.(direction < 0 ? 'up' : 'down')
      return
    }
    if (event.key === 'Tab') {
      cellSelectAllStageRef.current = 0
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
      return
    }
    const modifier = event.ctrlKey || event.metaKey
    const key = event.key.toLowerCase()
    // 光标到单元格行首按左键 / 行尾按右键：切到相邻单元格，行首/行尾折到上一行末 / 下一行首
    if (!modifier && !event.altKey && !event.shiftKey && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      const state = cellControllerRef.current?.getState()
      const at = activeCellRef.current
      if (state && at && isSameDocPoint(state.selection.anchor, state.selection.head)) {
        const direction = event.key === 'ArrowLeft' ? 'left' : 'right'
        const atEdge = direction === 'left'
          ? isDocCaretAtStart(state.doc, state.selection)
          : isDocCaretAtEnd(state.doc, state.selection)
        if (atEdge) {
          const data = latestDataRef.current
          const next = moveWorkDocTableCell(at, direction, data.rows.length, workDocTableColumnCount(data))
          if (next) {
            event.preventDefault()
            event.stopPropagation()
            beginCell(next.row, next.col, undefined, direction === 'left' ? 'end' : 'start')
            return
          }
        }
      }
    }
    if (modifier && !event.altKey && !event.shiftKey && key === 'a') {
      const state = cellControllerRef.current?.getState()
      if (!state) return
      const step = advanceWorkDocTableCellSelectAll(cellSelectAllStageRef.current, state.doc)
      cellSelectAllStageRef.current = step.nextStage
      if (step.action === 'selectLocal') return
      event.preventDefault()
      event.stopPropagation()
      endCellEditing()
      onSelectTableRef.current?.()
      return
    }
    // 单按 Ctrl / Shift 等修饰键不算打断连续 Ctrl+A
    const modifierOnlyKey = key === 'control' || key === 'shift' || key === 'meta' || key === 'alt'
    if (!modifierOnlyKey) cellSelectAllStageRef.current = 0
    // 单元格自己的撤销栈用尽后交给外层文档：跨格删除等表格级改写记在外层历史里
    if (!modifier || event.altKey) return
    const redo = key === 'y' || (key === 'z' && event.shiftKey)
    const undo = key === 'z' && !event.shiftKey
    if (!undo && !redo) return
    const state = cellControllerRef.current?.getState()
    if (!state) return
    const canLocal = redo ? canRedoDocHistory(state.history) : canUndoDocHistory(state.history)
    if (canLocal) return
    const context = editorContextRef.current
    if (!context) return
    event.preventDefault()
    event.stopPropagation()
    context.controller.execute({ type: redo ? 'redo' : 'undo' })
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

  /** 当前单元格的 DOM 根与格文档：活动格用内嵌编辑器，其余格用带坐标标记的展示态 */
  function readonlyCellTarget(row: number, col: number): { root: HTMLElement; doc: DocDocument } | null {
    const host = rootRef.current
    if (!host) return null
    const td = host.querySelector<HTMLElement>(
      `[data-cw-doc-cell][data-cw-doc-row="${row}"][data-cw-doc-col="${col}"]`,
    )
    if (!td) return null
    const at = activeCellRef.current
    if (at?.row === row && at?.col === col) {
      const root = td.querySelector<HTMLElement>('[data-cw-doc-cell-editor] .bs-doc-body')
      const doc = cellControllerRef.current?.getState().doc
      if (!root || !doc) return null
      return { root, doc }
    }
    const root = td.querySelector<HTMLElement>('.bs-doc-table-text')
    if (!root) return null
    return { root, doc: workDocTableCellDocument(latestDataRef.current, row, col) }
  }

  /** 视口坐标 → 单元格坐标 + 格内文档点；指针不在任何格子里返回 null */
  function tablePointAtClientPosition(clientX: number, clientY: number): WorkDocTableSelectionPoint | null {
    const host = rootRef.current
    if (!host) return null
    const hit = host.ownerDocument?.elementFromPoint(clientX, clientY)
    const td = hit instanceof Element ? hit.closest<HTMLElement>('[data-cw-doc-cell]') : null
    if (!td || !host.contains(td)) return null
    const row = Number(td.getAttribute('data-cw-doc-row'))
    const col = Number(td.getAttribute('data-cw-doc-col'))
    if (!Number.isFinite(row) || !Number.isFinite(col)) return null
    const cell = readonlyCellTarget(row, col)
    if (!cell) return null
    const point = docPointAtClientPosition(cell.root, clientX, clientY) ?? docPointAtEnd(cell.doc)
    return { row, col, point }
  }

  const TABLE_SELECTION_HIGHLIGHT = 'bs-doc-table-selection'

  /**
   * 把跨格选区按格映射成单元格边框高亮。
   *
   * `writeNativeSelection` 只在松手后（或需要派发 copy/cut 时）为真：
   * 拖选过程中反复写原生选区会在内嵌单元格编辑器里不断触发 selectionchange → 模型回写 → 重渲染，
   * 表现出来就是表格闪烁。
   */
  function applyTableSelectionDom(writeNativeSelection = false): void {
    const selection = tableSelectionRef.current
    if (!selection) return
    // 单元格级边框高亮按起止行列铺成矩形；内部文字不画选区高亮，只保留不可见原生选区供 copy/cut 事件派发
    const cells = workDocTableSelectionCells(latestDataRef.current, selection)
    const keys = new Set(cells.map((cell) => `${cell.row}:${cell.col}`))
    setSelectedCells((prev) => (sameStringSet(prev, keys) ? prev : keys))
    const neighborEdges: Record<string, string> = {}
    for (const border of workDocTableSelectionNeighborBorders(latestDataRef.current, cells)) {
      neighborEdges[`${border.row}:${border.col}`] = `${border.bottom ? 'b' : ''}${border.right ? 'r' : ''}`
    }
    setSelectedNeighborEdges((prev) => (sameEdgeRecord(prev, neighborEdges) ? prev : neighborEdges))
    reportPresence()
    if (!writeNativeSelection) return
    const ranges = workDocTableSelectionRanges(latestDataRef.current, selection)
    const segments = ranges.flatMap((range) => {
      const cell = readonlyCellTarget(range.row, range.col)
      return cell ? [{ root: cell.root, doc: range.doc, selection: range.selection }] : []
    })
    writeDocSelectionHighlight(TABLE_SELECTION_HIGHLIGHT, segments, false)
  }

  function clearTableSelectionDom(): void {
    setSelectedCells((prev) => (prev.size ? new Set<string>() : prev))
    setSelectedNeighborEdges((prev) => (Object.keys(prev).length ? {} : prev))
    clearDocSelectionHighlight(TABLE_SELECTION_HIGHLIGHT, rootRef.current)
  }

  function selectedNeighborClass(row: number, col: number): string[] {
    const edges = selectedNeighborEdges[`${row}:${col}`]
    if (!edges) return []
    const classes: string[] = []
    if (edges.includes('b')) classes.push('bs-doc-table-cell-sel-neighbor-bottom')
    if (edges.includes('r')) classes.push('bs-doc-table-cell-sel-neighbor-right')
    return classes
  }

  function clearTableSelection(): void {
    if (!tableSelectionRef.current) return
    tableSelectionRef.current = null
    clearTableSelectionDom()
    reportPresence()
  }

  /** 拖回起始格时恢复单格选区（内嵌编辑器的模型选区） */
  function applySingleCellSelection(anchor: WorkDocTableSelectionPoint, target: WorkDocTableSelectionPoint): void {
    const controller = cellControllerRef.current
    const cell = readonlyCellTarget(anchor.row, anchor.col)
    if (!controller || !cell) return
    const selection = normalizeDocSelection(cell.doc, { anchor: anchor.point, head: target.point })
    controller.execute({ type: 'setSelection', selection })
    reportPresence()
  }

  function onTablePointerDownCapture(event: ReactPointerEvent<HTMLDivElement>): void {
    if (event.button !== 0 || readonly) return
    cellSelectAllStageRef.current = 0
    dragCandidateRef.current = null
    if (tableSelectionRef.current) clearTableSelection()
    const host = rootRef.current
    const target = event.target
    if (!host || !(target instanceof Element)) return
    const td = target.closest<HTMLElement>('[data-cw-doc-cell]')
    if (!td || !host.contains(td)) return
    const point = tablePointAtClientPosition(event.clientX, event.clientY)
    if (!point) return
    dragCandidateRef.current = { pointerId: event.pointerId, anchor: point, ownsSelection: false }
  }

  function onTableWindowPointerMove(event: PointerEvent): void {
    const candidate = dragCandidateRef.current
    if (!candidate || event.pointerId !== candidate.pointerId) return
    if ((event.buttons & 1) === 0) return
    const target = tablePointAtClientPosition(event.clientX, event.clientY)
    if (!target) return
    const anchor = candidate.anchor
    if (target.row === anchor.row && target.col === anchor.col) {
      // 普通格内拖选交给内嵌编辑器手势；只有表格接管过的拖选拖回起始格时
      // 才由这里持续更新单格选区，直到松手
      if (!candidate.ownsSelection) return
      if (tableSelectionRef.current) {
        tableSelectionRef.current = null
        clearTableSelectionDom()
      }
      applySingleCellSelection(anchor, target)
      return
    }
    if (!tableSelectionRef.current) cellEditorRef.current?.cancelPointerGesture?.()
    candidate.ownsSelection = true
    tableSelectionRef.current = { anchor, head: target }
    if (event.cancelable) event.preventDefault()
    applyTableSelectionDom()
  }

  function onTableWindowPointerUp(event: PointerEvent): void {
    if (dragCandidateRef.current?.pointerId === event.pointerId) dragCandidateRef.current = null
    if (!tableSelectionRef.current) return
    // pointerup 的浏览器默认动作可能折叠原生选区，下一帧把跨格范围重新投上去
    window.requestAnimationFrame(() => {
      if (tableSelectionRef.current) applyTableSelectionDom(true)
    })
  }

  function writeTableClipboard(event: { clipboardData: DataTransfer | null }): void {
    const selection = tableSelectionRef.current
    if (!selection || !event.clipboardData) return
    const content = serializeWorkDocTableSelection(latestDataRef.current, selection)
    event.clipboardData.setData('text/plain', content.text)
    if (content.html) event.clipboardData.setData('text/html', content.html)
  }

  function deleteTableSelectionContent(): void {
    const selection = tableSelectionRef.current
    if (!selection) return
    const { from } = orderWorkDocTableSelection(selection)
    const current = latestDataRef.current
    const next = deleteWorkDocTableSelection(current, selection)
    tableSelectionRef.current = null
    clearTableSelectionDom()
    if (next !== current) {
      latestDataRef.current = next
      // 跨格删除是外层文档的一步历史：单元格控制器重建历史，撤销时交给外层恢复整片选区
      const controller = cellControllerRef.current
      if (controller) {
        syncingCellFromTableRef.current = true
        try {
          controller.resetDocument(workDocTableCellDocument(next, from.row, from.col))
        } finally {
          syncingCellFromTableRef.current = false
        }
      }
      onChangeRef.current?.(next)
    }
    focusCellAtDocPoint(from.row, from.col, from.point)
  }

  /** 切换 / 更新活动格后把模型光标落到指定文档点 */
  function applyCaretAtDocPoint(row: number, col: number, point: DocPoint): void {
    const at = activeCellRef.current
    if (!at || at.row !== row || at.col !== col) return
    const controller = cellControllerRef.current
    if (!controller) return
    const body = rootRef.current?.querySelector<HTMLElement>(
      `[data-cw-doc-cell][data-cw-doc-row="${row}"][data-cw-doc-col="${col}"] [data-cw-doc-cell-editor] .bs-doc-body`,
    )
    if (body && document.activeElement !== body) body.focus({ preventScroll: true })
    const doc = controller.getState().doc
    const normalized = normalizeDocSelection(doc, { anchor: point, head: point })
    const caret = normalized.anchor
    controller.execute({ type: 'setSelection', selection: { anchor: caret, head: caret } })
    reportPresence()
  }

  function focusCellAtDocPoint(row: number, col: number, point: DocPoint): void {
    const at = activeCellRef.current
    const same = at?.row === row && at?.col === col
    if (same) {
      const controller = cellControllerRef.current
      if (!controller) return
      controller.setDocument(workDocTableCellDocument(latestDataRef.current, row, col))
      applyCaretAtDocPoint(row, col, point)
      return
    }
    beginCell(row, col)
    // beginCell 默认把光标放到格尾；等它挂载 / 定位完再覆盖为选区的起点
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => applyCaretAtDocPoint(row, col, point))
    })
  }

  /** 跨格选区激活时的键盘处理：Esc 取消，Backspace / Delete 删除覆盖内容 */
  function onTableKeydownCapture(event: ReactKeyboardEvent<HTMLDivElement>): void {
    if (!tableSelectionRef.current) return
    if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      clearTableSelection()
      return
    }
    if (event.ctrlKey || event.metaKey) return
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault()
      event.stopPropagation()
      deleteTableSelectionContent()
      return
    }
    // 其它输入键回到单格编辑，避免原生跨格选区与内嵌编辑器的模型选区错位
    clearTableSelection()
  }

  function onTableCopyCapture(event: React.ClipboardEvent<HTMLDivElement>): void {
    if (!tableSelectionRef.current) return
    event.preventDefault()
    event.stopPropagation()
    writeTableClipboard(event)
  }

  function onTableCutCapture(event: React.ClipboardEvent<HTMLDivElement>): void {
    if (!tableSelectionRef.current) return
    event.preventDefault()
    event.stopPropagation()
    writeTableClipboard(event)
    deleteTableSelectionContent()
  }

  return (
    <div
      ref={rootRef}
      className={`bs-doc-table-host${selectedCells.size ? ' bs-doc-table-cross-selecting' : ''}`}
      contentEditable={false}
      onContextMenuCapture={() => endCellEditing()}
      onPointerDownCapture={onTablePointerDownCapture}
      onKeyDownCapture={onTableKeydownCapture}
      onCopyCapture={onTableCopyCapture}
      onCutCapture={onTableCutCapture}
    >
      <table className="bs-doc-table">
        <colgroup>
          {model.percents.map((width, index) => (
            <col key={`col-${index}`} style={{ width: `${width}%` }} />
          ))}
        </colgroup>
        <tbody>
          {rowItems.map((item) => {
            if (item.kind === 'spacer') {
              return (
                <tr key={item.key} {...{ [DOC_TABLE_ROW_SPACER_ATTR]: 'true' }} aria-hidden="true">
                  <td
                    colSpan={model.colCount}
                    className="bs-doc-table-spacer-cell"
                    style={{ height: `${item.height}px` }}
                  />
                </tr>
              )
            }
            const rowIndex = item.index
            const spans = model.spans[rowIndex] ?? []
            return (
              <tr key={item.key}>
                {spans.map((span, colIndex) => {
                  if (span.covered) return null
                  return (
                  <td
                    key={`cell-${rowIndex}-${colIndex}`}
                    data-cw-doc-cell
                    data-cw-doc-row={rowIndex}
                    data-cw-doc-col={colIndex}
                    rowSpan={span.rowSpan > 1 ? span.rowSpan : undefined}
                    colSpan={span.colSpan > 1 ? span.colSpan : undefined}
                    className={[
                      'bs-doc-table-cell',
                      headerRow && rowIndex === 0 ? 'bs-doc-table-header-row' : '',
                      headerColumn && colIndex === 0 ? 'bs-doc-table-header-col' : '',
                      selectedCells.has(`${rowIndex}:${colIndex}`) ? 'bs-doc-table-cell-selected' : '',
                      ...selectedNeighborClass(rowIndex, colIndex),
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
                        <BsDocumentEditor ref={setCellEditorRef} state={cellEditorState} embedded />
                      </div>
                    ) : (
                      <div className="bs-doc-table-text bs-doc-body">
                        <BsDocumentReadonlyView
                          doc={cellDoc(rowIndex, colIndex)}
                          highlightCode={editorContextRef.current?.highlightCode}
                          renderFormula={editorContextRef.current?.renderFormula}
                        />
                      </div>
                    )}
                  </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
})
