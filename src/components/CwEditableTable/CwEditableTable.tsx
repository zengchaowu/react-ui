import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import type {
  DragEvent as ReactDragEvent,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import { CwDataTable } from '../CwDataTable'
import type { CwDataTableHandle } from '../CwDataTable/types'
import EditableMergeOverlay from './EditableMergeOverlay'
import EditableFormulaBar from './EditableFormulaBar'
import {
  editableTableBase,
  editableTableLayoutContent,
  editableTableLayoutFill,
} from '@zengchaowu/ui-shared/components/CwEditableTable/styles'
import { defaultTexts } from '@zengchaowu/ui-shared/components/CwEditableTable/texts'
import type {
  CwEditableGrid,
  CwEditableSelection,
  CwEditableSheet,
  CwEditableWorkbook,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import type {
  CwEditableTableComponentProps,
  CwEditableTableHandle,
  EditableCommitMove,
} from './types'
import { buildSheetRows, buildSheetTable } from './functions/buildEditableTable'
import { toEditableGrid } from '@zengchaowu/shared/functions/editable-table/editableTableGridNormalization'
import { buildEditableGridContentSignature } from '@zengchaowu/shared/functions/table/editableGridSignature'
import { cloneWorkbook, mergeCovering } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import { removeCellBlockAt, setCellImageWidthAt } from '@zengchaowu/shared/functions/editable-table/editableTableSheetEdits'
import { pickImageFile } from '@zengchaowu/shared/functions/editable-table/editableTableCellContent'
import { useEditableCellImage } from './hooks/useEditableCellImage'
import { useEditableClipboard } from './hooks/useEditableClipboard'
import { useEditableContextMenu } from './hooks/useEditableContextMenu'
import { useEditableFormulaBar } from './hooks/useEditableFormulaBar'
import { useEditableGridKeyboard } from './hooks/useEditableGridKeyboard'
import { useEditableGridMetrics } from './hooks/useEditableGridMetrics'
import { useEditableGridSelectionActions } from './hooks/useEditableGridSelectionActions'
import { useEditableGridState } from './hooks/useEditableGridState'
import { useEditableMergeOverlay } from './hooks/useEditableMergeOverlay'
import { useEditableSelectionPaint } from './hooks/useEditableSelectionPaint'
import { useEditableSelectionDrag } from './hooks/useEditableSelectionDrag'
import { useEditableSheetStructure } from './hooks/useEditableSheetStructure'
import { useEditableTableScroll } from './hooks/useEditableTableScroll'
import { useEditableTableSync } from './hooks/useEditableTableSync'
import { useEditableTableViewport } from './hooks/useEditableTableViewport'
import { useEditableViewExtent } from './hooks/useEditableViewExtent'
import { planColumnWindow } from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'

/** Vue nextTick 的等价：等本轮 state 落地、DOM 画完再执行。 */
function afterRender(callback: () => void) {
  setTimeout(callback, 0)
}

/**
 * 可编辑网格内核（文档内嵌表格 / 工作表共用）。
 *
 * 与 `CwExcelEditor` 的分工：
 * - 这里只有网格本身：单元格、选区、行列拖拽、合并浮层、右键菜单、剪贴板；
 * - 撤销/重做由宿主注入（文档交给编辑器 UndoManager，Excel 用自己的本地栈）；
 * - 监听绑在根节点上，不会抢占页面其他区域的键盘与剪贴板。
 *
 * 拆分为：编辑态（`useEditableGridState`）、选区/编辑动作（`useEditableGridSelectionActions`）、
 * 外部同步（`useEditableTableSync`）、度量 / 绘制 / 滚动 / 剪贴板 / 结构 / 键盘 / 编辑栏各自一个 hook。
 */
export const CwEditableTable = forwardRef<CwEditableTableHandle, CwEditableTableComponentProps>(
  function CwEditableTable(props, ref) {
    const {
      modelValue,
      headerRow = true,
      mode = 'edit',
      readonly = false,
      layout = 'fill',
      showRowNumber = true,
      editTrigger = 'double',
      resizable = true,
      formulaBar = false,
      selection: selectionProp = null,
      remoteSelections = [],
      history = null,
      revision = 0,
      uploadImage,
      texts: textsProp,
      onModelValueChange,
      onSelectionChange,
      onChange,
      className,
      ...rest
    } = props

    const previewing = mode === 'preview' || readonly
    const contentLayout = layout === 'content'
    const texts = useMemo(() => ({ ...defaultTexts, ...textsProp }), [textsProp])
    const layoutClass = contentLayout ? editableTableLayoutContent : editableTableLayoutFill

    const grid = useEditableGridState({ modelValue, selectionProp })
    const {
      gridState,
      setGridState,
      gridStateRef,
      selection,
      setSelection,
      selectionRef,
      editing,
      setEditing,
      editingRef,
      draftRef,
      draftStore,
      typeover,
      setTypeover,
      editFocus,
      setEditFocus,
      gridEpoch,
      setGridEpoch,
      editAtRef,
      windowStart,
      setWindowStart,
      windowStartRef,
      columnRenderCount,
      setColumnRenderCount,
      columnRenderCountRef,
    } = grid

    function getActiveSheet(): CwEditableSheet {
      return { name: '', ...gridStateRef.current }
    }

    /**
     * 内核网格的内容指纹。
     *
     * 宿主写库后往往从协同层 / store 重读出新对象回传（深拷贝），引用比较必然失效；
     * 改成只比内容：内容没变就说明这轮回写不带来任何变化，内核直接跳过。
     */
    const gridSignatureRef = useRef('')
    if (!gridSignatureRef.current) {
      gridSignatureRef.current = buildEditableGridContentSignature(gridStateRef.current)
    }

    /** 换掉内核网格：指纹跟着重算，避免旧指纹误判下一轮回写 */
    function replaceGrid(next: CwEditableGrid) {
      gridSignatureRef.current = buildEditableGridContentSignature(next)
      setGridState(next)
    }

    function getWorkbook(): CwEditableWorkbook {
      return { sheets: [getActiveSheet()] }
    }

    const workbook = useMemo<CwEditableWorkbook>(
      () => ({ sheets: [{ name: '', ...gridState }] }),
      [gridState],
    )
    const activeSheet = workbook.sheets[0]

    function publish(next: CwEditableWorkbook) {
      const sheet = next.sheets[0]
      if (!sheet) return
      const normalized = toEditableGrid(sheet)
      replaceGrid(normalized)
      onModelValueChange?.(normalized)
      onChange?.(normalized)
    }

    function canUndo() {
      return history ? history.canUndo() : false
    }

    function canRedo() {
      return history ? history.canRedo() : false
    }

    function undo() {
      history?.undo()
    }

    function redo() {
      history?.redo()
    }

    const mergeSyncRef = useRef<() => void>(() => {})
    const paintRef = useRef<{ schedulePaint: () => void; clearPaint: () => void } | null>(null)
    const rootRef = useRef<HTMLDivElement | null>(null)
    /** 表体视口由 CwDataTable 实例提供：不再靠 querySelector 猜 DOM，也不用重挂来复位 */
    const tableRef = useRef<CwDataTableHandle | null>(null)

    const metrics = useEditableGridMetrics({
      rootRef,
      getWorkbook,
      getActiveSheet,
      previewing,
      publish,
      scheduleMergeLayoutSync: () => mergeSyncRef.current(),
    })
    const {
      committedWidths,
      committedRowHeights,
      committedWidth,
      layoutWidth,
      layoutLeft,
      layoutHeight,
      layoutRowTop,
      layoutRowSpanHeight,
      resetColumnWidths,
      shiftRowHeights,
      shiftColumnWidths,
      startRowResize,
      onColumnResizing,
      onColumnResize,
    } = metrics

    const mergeLayout = useEditableMergeOverlay({
      rootRef,
      getActiveSheet,
      headerRow,
      layoutLeft,
      layoutWidth,
      layoutRowTop,
      layoutRowSpanHeight,
    })
    mergeSyncRef.current = mergeLayout.scheduleMergeLayoutSync

    const viewExtent = useEditableViewExtent({
      resetColumnWidths,
      setWindowStart,
    })
    const {
      viewRows,
      viewRowsRef,
      viewColsRef,
      setViewRows,
      setViewCols,
      syncViewExtent,
      ensureViewCovers,
    } = viewExtent

    function sheetViewport(): HTMLElement | null {
      return tableRef.current?.bodyRef ?? null
    }

    /**
     * 视口状态唯一所有者：滚动位置只由它维护。
     *
     * 局部变化（改内容 / 合并 / 样式 / 协同回写）走 `restore()`，整表替换（切表 / 导入）走 `reset()`；
     * 其它 hook 不允许再写 scrollTop。
     */
    const tableViewport = useEditableTableViewport({
      getViewport: sheetViewport,
      getRoot: () => rootRef.current,
    })

    function sheetColCount() {
      return viewExtent.sheetColCount(gridStateRef.current.cells, contentLayout)
    }

    /** fill 布局：视口里的列都挂上表头，走出视口再整窗平移；content 布局一次渲染全部列 */
    function syncColumnWindow(scrollLeft: number, viewWidth?: number) {
      if (contentLayout) return
      const viewport = sheetViewport()
      const planned = planColumnWindow({
        scrollLeft,
        viewWidth: viewWidth ?? (viewport?.clientWidth || 0),
        sheetWidth: sheetColCount(),
        windowStart: windowStartRef.current,
        columnRenderCount: columnRenderCountRef.current,
        widthAt: committedWidth,
      })
      if (planned.columnRenderCount !== columnRenderCountRef.current) {
        setColumnRenderCount(planned.columnRenderCount)
      }
      if (planned.windowStart == null || planned.windowStart === windowStartRef.current) return
      setWindowStart(planned.windowStart)
      paintRef.current?.schedulePaint()
    }

    const paintedRef = useRef<HTMLElement[]>([])
    /** 表格内是否有焦点：文档内嵌表格的选中框只在聚焦时出现 */
    const tableFocusedRef = useRef(false)
    /** 正在从「编辑中的单元格」切到另一个单元格：切换期间不画旧选中框 */
    const switchPendingRef = useRef(false)
    const pendingSwitchRef = useRef<{ row: number; col: number; x: number; y: number } | null>(null)
    const swallowClickRef = useRef<{ row: number; col: number; at: number } | null>(null)
    const ignoreEdgeGrowRef = useRef(0)
    const frameHandleRef = useRef(0)
    const pendingFrameRef = useRef<{ row: number; col: number; scroll: boolean } | null>(null)

    const paint = useEditableSelectionPaint({
      rootRef,
      headerRow,
      paintedRef,
      ignoreEdgeGrowRef,
      frameHandleRef,
      pendingFrameRef,
      getActiveSheet,
      getSelection: () => selectionRef.current,
      sheetViewport,
      layoutRowTop,
      layoutRowSpanHeight,
      layoutHeight,
      layoutLeft,
      layoutWidth,
      syncColumnWindow,
      // 单击即编辑模式：失焦整体不画选中框，编辑中的格子也不画；双击模式保持原有选中框
      skipCell: () =>
        editTrigger !== 'single'
          ? null
          : switchPendingRef.current
            ? 'all'
            : !tableFocusedRef.current
              ? 'all'
              : editAtRef.current,
    })
    paintRef.current = { schedulePaint: paint.schedulePaint, clearPaint: paint.clearPaint }

    const closeContextMenuRef = useRef<(() => void) | null>(null)
    const rowGrowAtRef = useRef(0)
    const colGrowAtRef = useRef(0)
    const paintedScrollBucketRef = useRef(-1)

    const scroll = useEditableTableScroll({
      onScrollStart: () => closeContextMenuRef.current?.(),
      ignoreEdgeGrowRef,
      rowGrowAtRef,
      colGrowAtRef,
      paintedScrollBucketRef,
      viewRowsRef,
      setViewRows,
      viewColsRef,
      setViewCols,
      syncColumnWindow,
      schedulePaint: () => paintRef.current?.schedulePaint(),
      sheetViewport,
      readScrollMetrics: () => {
        const viewport = sheetViewport()
        if (!viewport) return null
        return {
          scrollTop: viewport.scrollTop,
          scrollLeft: viewport.scrollLeft,
          scrollHeight: viewport.scrollHeight,
          clientHeight: viewport.clientHeight,
          scrollWidth: viewport.scrollWidth,
          clientWidth: viewport.clientWidth,
        }
      },
    })

    const actions = useEditableGridSelectionActions({
      previewing,
      headerRow,
      contentLayout,
      rootRef,
      getActiveSheet,
      getWorkbook,
      publish,
      viewRowsRef,
      sheetColCount,
      editingRef,
      selectionRef,
      editAtRef,
      draftStore,
      setSelection,
      setEditing,
      setTypeover,
      setEditFocus,
      setGridEpoch,
      onSelectionChange,
      ensureViewCovers: (row, col) => ensureViewCovers(row, col, contentLayout),
      scheduleReveal: (row, col) => paint.scheduleReveal(row, col),
    })
    const {
      cellTextAt,
      anchor,
      setDraft,
      placeSelection,
      selectCell: placeCellSelection,
      setRange,
      selectAll,
      clearCellOrRange,
      copySelectionText,
      isInsideSelection,
      focusCell,
      editCell,
      cancelEdit,
      commitAt,
      refreshGrid,
      focusGrid,
    } = actions

    /** 鼠标拖选 / Shift+点击扩选；单击仍走单元格自己的 click 流程（只读模式同样可框选） */
    const drag = useEditableSelectionDrag({
      rootRef,
      editingRef,
      selectionRef,
      setRange,
    })

    /** 单元格插图域：上传 / 选图 / 写入单元格（宿主没注入 uploadImage 时整条链路不生效） */
    const cellImage = useEditableCellImage({
      getWorkbook,
      previewing,
      uploadImage,
      publish,
      ensureViewCovers: (row, col) => ensureViewCovers(row, col, contentLayout),
      placeSelection,
    })
    const { uploadingAt, canInsertImage, insertImageFile } = cellImage

    /**
     * 删掉格子里的一张图片：只删这一块，同格其余文字 / 图片保留。
     * 合并格与普通格走同一个入口（写库由 shared 落到合并锚点）。
     */
    function removeCellImageBlock(row: number, col: number, index: number) {
      if (previewing) return
      const next = cloneWorkbook(getWorkbook())
      const sheet = next.sheets[0]
      if (!sheet) return
      if (!removeCellBlockAt(sheet, row, col, index)) return
      publish(next)
      ensureViewCovers(row, col, contentLayout)
    }

    /** 调整格子里一张图片的显示宽度比例：松手后才走到这里，一次发布进撤销栈 */
    function resizeCellImageBlock(row: number, col: number, index: number, width: number) {
      if (previewing) return
      const next = cloneWorkbook(getWorkbook())
      const sheet = next.sheets[0]
      if (!sheet) return
      if (!setCellImageWidthAt(sheet, row, col, index, width)) return
      publish(next)
    }

    /** 拖选结束后浏览器还会补一次 click，那一下不能把范围选区折叠回单格 */
    function selectCell(row: number, col: number) {
      if (drag.justDragged()) return
      placeCellSelection(row, col)
    }

    /** 单击即编辑模式同理：Shift+点击扩选后紧接着的 click 不能马上进编辑 */
    function editCellFromCell(row: number, col: number) {
      if (drag.justDragged()) return
      editCell(row, col)
    }

    const clipboard = useEditableClipboard({
      rootRef,
      previewing,
      selectionRef,
      anchor,
      cellTextAt,
      copyText: copySelectionText,
      isInsideSelection,
      clearSelection: clearCellOrRange,
      getWorkbook,
      publish,
      ensureViewCovers: (row, col) => ensureViewCovers(row, col, contentLayout),
      placeSelection,
      insertImageFile,
    })

    const structure = useEditableSheetStructure({
      getWorkbook,
      selectionRef,
      getActiveSheet,
      publish,
      shiftRowHeights,
      shiftColumnWidths,
      placeSelection,
    })

    const contextMenu = useEditableContextMenu({
      rootRef,
      texts,
      previewing,
      selectionRef,
      anchor,
      grid: gridState,
      canUndo,
      canRedo,
      undo,
      redo,
      copyCell: clipboard.copyCell,
      clearSelection: clearCellOrRange,
      isInsideSelection,
      pasteFromClipboard: clipboard.pasteFromClipboard,
      canInsertImage,
      insertImage: (row, col) => {
        void cellImage.pickAndInsertImage(row, col)
      },
      placeSelection,
      insertRow: structure.insertRow,
      deleteRow: structure.deleteRow,
      insertColumn: structure.insertColumn,
      deleteColumn: structure.deleteColumn,
      closeContextMenuRef,
    })

    /** 编辑中按键落回表格时，把光标放回正在用的输入框末尾 */
    function focusActiveEditor() {
      const root = rootRef.current
      if (!root) return
      const input = [...root.querySelectorAll('.cw-excel-input')].find(
        (el) => !el.closest('.cw-excel-merge-cell'),
      )
      if (!(input instanceof HTMLTextAreaElement) || input.readOnly) return
      input.focus()
      const end = input.value.length
      input.setSelectionRange(end, end)
    }

    const keyboard = useEditableGridKeyboard({
      previewing,
      selectionRef,
      editingRef,
      draftRef,
      anchor,
      focusCell,
      getActiveSheet,
      setSelection,
      setRange,
      selectAll,
      clearCellOrRange,
      setDraftValue: setDraft,
      setDraft,
      placeSelection,
      editCell,
      undo,
      redo,
      focusActiveEditor,
      afterRender,
    })

    const formula = useEditableFormulaBar({
      previewing,
      editingRef,
      selectionRef,
      draftRef,
      anchor,
      editCell,
      setDraft,
      commitAt,
      cancelEdit,
    })

    function cellCoordsAt(target: EventTarget | null): { row: number; col: number } | null {
      if (!(target instanceof Element)) return null
      const el = target.closest('[data-excel-row][data-excel-col]')
      if (!el) return null
      const surface = el.getAttribute('data-excel-grid')
      if (surface === 'axis' || surface === 'covered') return null
      const row = Number(el.getAttribute('data-excel-row'))
      const col = Number(el.getAttribute('data-excel-col'))
      return Number.isInteger(row) && Number.isInteger(col) ? { row, col } : null
    }

    /**
     * 编辑中直接点另一个单元格时，失焦提交会让整张表重绘：
     * 原来按下的 DOM 被卸载，click 丢失，新单元格也进不了编辑。
     * 这里在 pointerup 时补一次目标单元格的处理，并吞掉随后那次无效 click。
     */
    function handleSwitchPointerUp(event: PointerEvent) {
      window.removeEventListener('pointerup', handleSwitchPointerUp)
      const pending = pendingSwitchRef.current
      pendingSwitchRef.current = null
      if (!pending) {
        switchPendingRef.current = false
        return
      }
      // 位移超过阈值视为拖选，交给单元格自己的 select 流程
      if (Math.abs(event.clientX - pending.x) > 4 || Math.abs(event.clientY - pending.y) > 4) {
        switchPendingRef.current = false
        return
      }
      swallowClickRef.current = { row: pending.row, col: pending.col, at: Date.now() }
      window.setTimeout(() => {
        // 单击即编辑模式直接进入目标格；双击模式只把选区移过去（双击才编辑）
        if (editTrigger === 'single') editCell(pending.row, pending.col)
        else selectCell(pending.row, pending.col)
        switchPendingRef.current = false
      }, 0)
    }

    /** 提交重绘后补发的 click 只用来兜底，不能让它把刚进入的编辑又切回选中 */
    function handleRootClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
      const swallow = swallowClickRef.current
      if (!swallow) return
      if (Date.now() - swallow.at > 500) {
        swallowClickRef.current = null
        return
      }
      const hit = cellCoordsAt(event.target)
      if (!hit || hit.row !== swallow.row || hit.col !== swallow.col) {
        swallowClickRef.current = null
        return
      }
      event.preventDefault()
      event.stopPropagation()
      swallowClickRef.current = null
    }

    /** 拖拽落点所在的格子：合并区内的被盖格子也接住（写值时统一落到锚点） */
    function dropCellAt(target: EventTarget | null): { row: number; col: number } | null {
      if (!(target instanceof Element)) return null
      const el = target.closest('[data-excel-row][data-excel-col]')
      if (!el) return null
      const row = Number(el.getAttribute('data-excel-row'))
      const col = Number(el.getAttribute('data-excel-col'))
      if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0) return null
      return { row, col }
    }

    /** 只有拖进来的是文件才接管；dragOver 必须 preventDefault 才允许 drop */
    function handleImageDragOver(event: ReactDragEvent<HTMLDivElement>) {
      if (!canInsertImage()) return
      if (!Array.from(event.dataTransfer?.types ?? []).includes('Files')) return
      event.preventDefault()
    }

    function handleImageDrop(event: ReactDragEvent<HTMLDivElement>) {
      if (!canInsertImage()) return
      const image = pickImageFile(event.dataTransfer?.files as unknown as { type: string }[] | null)
      if (!image) return
      event.preventDefault()
      const at = dropCellAt(event.target) ?? selectionRef.current ?? anchor()
      void insertImageFile(image as unknown as File, at.row, at.col)
    }

    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
      const root = rootRef.current
      if (!root) return
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
      // 框选：Shift+点击立即扩选，普通拖拽在移出阈值后落范围选区
      drag.onPointerDown(event.nativeEvent)
      // 编辑中按下另一个单元格：记录目标，等本轮失焦提交重绘完再处理它
      if (editingRef.current && !pendingSwitchRef.current) {
        const hit = cellCoordsAt(target)
        const current = editAtRef.current
        if (hit && current && (hit.row !== current.row || hit.col !== current.col)) {
          pendingSwitchRef.current = { ...hit, x: event.clientX, y: event.clientY }
          switchPendingRef.current = true
          window.addEventListener('pointerup', handleSwitchPointerUp, { once: true })
        }
      }
      // 不能 preventDefault：取消 pointerdown 会吞掉后面的 click / dblclick，合并块就无法双击进入编辑。
      if (document.activeElement !== root) root.focus({ preventScroll: true })
    }

    function handleRootKeydown(event: ReactKeyboardEvent<HTMLDivElement>) {
      const root = rootRef.current
      if (!root) return
      const active = document.activeElement
      if (!active || !root.contains(active)) return
      const target = event.target
      const inField =
        target instanceof Element &&
        !!target.closest('input, textarea, select, button, a, [contenteditable="true"]')
      if (inField) return
      keyboard.onGridKeydown(event.nativeEvent)
    }

    useEditableTableSync({
      modelValue,
      revision,
      selectionProp,
      remoteSelections,
      contentLayout,
      layout,
      gridState,
      gridStateRef,
      activeSheet,
      selection,
      selectionRef,
      gridEpoch,
      windowStart,
      committedWidths,
      committedRowHeights,
      draftStore,
      rootRef,
      mergeSyncRef,
      closeContextMenuRef,
      frameHandleRef,
      sheetViewport,
      syncColumnWindow,
      syncViewExtent,
      resetColumnWidths,
      setWindowStart,
      setGridState: replaceGrid,
      setEditing,
      setTypeover,
      setSelection,
      refreshGrid,
      schedulePaint: paint.schedulePaint,
      scheduleMergeLayoutSync: mergeLayout.scheduleMergeLayoutSync,
      getGrid: () => gridStateRef.current,
      toGrid: toEditableGrid,
      viewport: tableViewport,
      isSameContent: (grid) => buildEditableGridContentSignature(grid) === gridSignatureRef.current,
    })

    const selectedKey = (() => {
      const current = selection
      if (!current) return ''
      const merge = mergeCovering(activeSheet?.merges ?? [], current.row, current.col)
      return `${merge?.row ?? current.row}:${merge?.col ?? current.col}`
    })()
    const editingKey = editing ? selectedKey : ''
    const selectionLabelText = actions.selectionLabel(selection)
    const selectionText = selection ? cellTextAt(selection.row, selection.col) : ''

    const remoteSelectionMap = useMemo(() => {
      const map = new Map<
        string,
        { color: string; name: string; avatar: string; initial: string }
      >()
      for (const item of remoteSelections) {
        const name = item.name ?? ''
        map.set(`${item.row}:${item.col}`, {
          color: item.color || 'var(--cw-excel-selection)',
          name,
          avatar: item.avatar ?? '',
          initial: name.slice(0, 1) || '·',
        })
      }
      return map
    }, [remoteSelections])

    const tableRows = useMemo(
      () =>
        buildSheetRows({
          cells: activeSheet?.cells ?? [],
          headerRow,
          viewRows,
          heightAt: layoutHeight,
        }),
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [
        activeSheet,
        headerRow,
        viewRows,
        committedRowHeights,
        committedWidths,
        gridEpoch,
      ],
    )

    const tableTexts = useMemo(
      () => ({ emptyText: texts.emptyText, loadingText: texts.loadingText }),
      [texts],
    )

    const renderWindowStart = contentLayout ? 0 : windowStart
    const renderColumnCount = contentLayout ? sheetColCount() : columnRenderCount

    const tableConfig = buildSheetTable({
      headerRow,
      previewing,
      layout: contentLayout ? 'content' : 'fill',
      showRowNumber,
      editTrigger,
      gridEpoch,
      windowStart: renderWindowStart,
      columnRenderCount: renderColumnCount,
      sheetWidth: sheetColCount(),
      cells: activeSheet?.cells ?? [],
      merges: activeSheet?.merges ?? [],
      styles: activeSheet?.styles ?? [],
      draftStore,
      typeover,
      editFocus,
      editAt: editAtRef.current,
      uploadingAt,
      imageUploadingText: texts.imageUploading,
      imageRemoveText: texts.removeImage,
      imageResizeText: texts.resizeImage,
      selection: () => selectionRef.current,
      widthAt: committedWidth,
      selectCell,
      editCell: editCellFromCell,
      setDraft,
      cancelEdit,
      commitAt,
      removeBlock: removeCellImageBlock,
      resizeBlock: resizeCellImageBlock,
      startRowResize,
      remoteAt: (row, col) => remoteSelectionMap.get(`${row}:${col}`) ?? null,
    })

    function currentStructureTarget() {
      const at = selectionRef.current ?? anchor()
      const span = mergeCovering(getActiveSheet().merges, at.row, at.col)
      return { at, span }
    }

    useImperativeHandle(ref, () => ({
      focus: focusGrid,
      selectCell,
      editCell,
      refresh: () => {
        // 整表替换（切工作表 / 导入）：这是唯一允许把视口复位到左上的入口
        tableViewport.reset()
        syncViewExtent(gridStateRef.current.cells, gridStateRef.current.merges, contentLayout, true)
        refreshGrid()
        // 上一张表的表头列宽是量出来的，换表后必须重测，否则沿用旧宽度
        afterRender(() => tableRef.current?.remeasure())
      },
      insertRowAbove: () => structure.insertRow(currentStructureTarget().at.row),
      insertRowBelow: () => {
        const target = currentStructureTarget()
        structure.insertRow(target.at.row + (target.span?.rowspan ?? 1))
      },
      insertColumnLeft: () => structure.insertColumn(currentStructureTarget().at.col),
      insertColumnRight: () => {
        const target = currentStructureTarget()
        structure.insertColumn(target.at.col + (target.span?.colspan ?? 1))
      },
      insertImageAtSelection: () => {
        const at = selectionRef.current ?? anchor()
        void cellImage.pickAndInsertImage(at.row, at.col)
      },
    }))

    const headerPieces = mergeLayout.headerPieces()
    const bodyPieces = mergeLayout.bodyPieces()
    const mergeOverlayProps = {
      selectedKey,
      editingKey,
      draftStore,
      typeover,
      autofocus: editFocus === 'cell',
      readonly: previewing,
      removeLabel: texts.removeImage,
      resizeLabel: texts.resizeImage,
      onSelect: selectCell,
      onEdit: editCellFromCell,
      onInput: setDraft,
      onCancel: cancelEdit,
      onCommit: (payload: { row: number; col: number; value: string; move: EditableCommitMove }) =>
        commitAt(payload.row, payload.col, payload.value, payload.move),
      onRemoveBlock: removeCellImageBlock,
      onResizeBlock: resizeCellImageBlock,
    }

    return (
      <div
        {...rest}
        ref={rootRef}
        tabIndex={0}
        className={[editableTableBase.root, layoutClass.root, className].filter(Boolean).join(' ')}
        onPointerDown={handlePointerDown}
        onClickCapture={handleRootClickCapture}
        onFocus={() => {
          tableFocusedRef.current = true
          paintRef.current?.schedulePaint()
        }}
        onBlur={(event) => {
          const next = event.relatedTarget as Node | null
          if (next && rootRef.current?.contains(next)) return
          tableFocusedRef.current = false
          // selection 可能已被清空，schedulePaint 不会再进重绘，这里直接清掉已画的框
          paintRef.current?.clearPaint()
        }}
        onContextMenu={contextMenu.onContextMenu}
        onKeyDown={handleRootKeydown}
        onCopy={(event) => clipboard.onCopy(event.nativeEvent)}
        onCut={(event) => clipboard.onCut(event.nativeEvent)}
        onPaste={(event) => clipboard.onPaste(event.nativeEvent)}
        onDragOver={handleImageDragOver}
        onDrop={handleImageDrop}
      >
        {/* 只读态不渲染公式栏：它自带 border-b，只读时上方工具栏又被摘掉，
            两条下边框紧贴会显得特别粗；只读只是查看选中格值，没有编辑价值 */}
        {formulaBar && !previewing ? (
          <EditableFormulaBar
            label={selectionLabelText}
            text={selectionText}
            readonly={previewing}
            editing={editing}
            draftStore={draftStore}
            onFocus={formula.onFormulaFocus}
            onInput={formula.onFormulaInput}
            onKeydown={formula.onFormulaKeydown}
            onBlur={formula.onFormulaBlur}
          />
        ) : null}

        <CwDataTable
          ref={tableRef}
          className={[editableTableBase.table, layoutClass.table].filter(Boolean).join(' ')}
          config={tableConfig}
          modelValue={tableRows}
          texts={tableTexts}
          onScroll={(top, left) => {
            scroll.onTableScroll(top, left)
            // 记下用户停留的位置：局部回写后要还原到这里
            tableViewport.rememberScroll(top, left)
          }}
          onColumnResizing={onColumnResizing}
          onColumnResize={onColumnResize}
          headerOverlaySlot={
            headerPieces.length ? (
              <EditableMergeOverlay pieces={headerPieces} {...mergeOverlayProps} />
            ) : undefined
          }
          bodyOverlaySlot={
            bodyPieces.length ? (
              <EditableMergeOverlay pieces={bodyPieces} {...mergeOverlayProps} />
            ) : undefined
          }
        />
      </div>
    )
  },
)