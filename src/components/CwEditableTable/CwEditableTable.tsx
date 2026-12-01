import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from 'react'
import { CwDataTable } from '../CwDataTable'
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
import type { CwEditableTableComponentProps, CwEditableTableHandle } from './types'
import { buildSheetRows, buildSheetTable } from './functions/buildEditableTable'
import { writeCellDraft } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetEdits'
import {
  anchorCell,
  guessColumnRenderCount,
  planColumnWindow,
  selectionLabel as formatSelectionLabel,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetMetrics'
import {
  cloneWorkbook,
  formatCell,
  mergeCovering,
  normalizeSheet,
  stepFromMerge,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'
import { useEditableClipboard } from './hooks/useEditableClipboard'
import { useEditableContextMenu } from './hooks/useEditableContextMenu'
import { useEditableFormulaBar } from './hooks/useEditableFormulaBar'
import { useEditableGridKeyboard } from './hooks/useEditableGridKeyboard'
import { useEditableGridMetrics } from './hooks/useEditableGridMetrics'
import { useEditableMergeOverlay } from './hooks/useEditableMergeOverlay'
import { useEditableSelectionPaint } from './hooks/useEditableSelectionPaint'
import { useEditableSheetStructure } from './hooks/useEditableSheetStructure'
import { useEditableTableScroll } from './hooks/useEditableTableScroll'
import { useEditableViewExtent } from './hooks/useEditableViewExtent'
import { useMirroredState } from './hooks/useMirroredState'
import type { EditableCommitMove, EditableDraftStore } from './types'

/** Vue nextTick 的等价：等本轮 state 落地、DOM 画完再执行。 */
function afterRender(callback: () => void) {
  setTimeout(callback, 0)
}

/**
 * 归一化结果按来源网格缓存：切回同一张工作表时直接复用，
 * 避免每次切换都重新 rectangularize + 克隆全表样式（大表这是切换卡顿的主因）。
 */
const normalizedGridCache = new WeakMap<object, CwEditableGrid>()

/**
 * 可编辑网格内核（文档内嵌表格 / 工作表共用）。
 *
 * 与 `CwExcelEditor` 的分工：
 * - 这里只有网格本身：单元格、选区、行列拖拽、合并浮层、右键菜单、剪贴板；
 * - 撤销/重做由宿主注入（文档交给编辑器 UndoManager，Excel 用自己的本地栈）；
 * - 监听绑在根节点上，不会抢占页面其他区域的键盘与剪贴板。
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
      resizable = true,
      formulaBar = false,
      selection: selectionProp = null,
      remoteSelections = [],
      history = null,
      revision = 0,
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

    function toGrid(value: CwEditableGrid | undefined): CwEditableGrid {
      if (value) {
        const cached = normalizedGridCache.get(value)
        if (cached) return cached
      }
      const normalized = normalizeSheet({
        name: '',
        cells: value?.cells ?? [[null]],
        merges: value?.merges ?? [],
        colWidths: value?.colWidths,
        rowHeights: value?.rowHeights,
        styles: value?.styles,
      })
      const grid = {
        cells: normalized.cells,
        merges: normalized.merges,
        colWidths: normalized.colWidths,
        rowHeights: normalized.rowHeights,
        styles: normalized.styles,
      }
      if (value) normalizedGridCache.set(value, grid)
      return grid
    }

    /** 整张网格在内部以「单工作表工作簿」表示，复用工作表的度量/结构逻辑 */
    const [gridState, setGridState, gridStateRef] = useMirroredState<CwEditableGrid>(() =>
      toGrid(modelValue),
    )
    const [selection, setSelection, selectionRef] = useMirroredState<CwEditableSelection | null>(
      selectionProp ? { row: selectionProp.row, col: selectionProp.col } : null,
    )
    const [editing, setEditing, editingRef] = useMirroredState(false)
    /**
     * 草稿只存在订阅源里：编辑栏与正在编辑的单元格各自 useSyncExternalStore，
     * 内核不持有 draft state，击键才不会重渲染整张表。
     */
    const draftRef = useRef('')
    const draftStore = useMemo<EditableDraftStore>(() => {
      const listeners = new Set<() => void>()
      return {
        get: () => draftRef.current,
        set: (value) => {
          if (draftRef.current === value) return
          draftRef.current = value
          for (const listener of listeners) listener()
        },
        subscribe: (listener) => {
          listeners.add(listener)
          return () => {
            listeners.delete(listener)
          }
        },
      }
    }, [])
    const [typeover, setTypeover] = useMirroredState<string | null>(null)
    const [editFocus, setEditFocus] = useMirroredState<'cell' | 'formula'>('cell')
    /** 只有进入或离开编辑时才让表格重画；方向键移动选中不走这里 */
    const [gridEpoch, setGridEpoch] = useMirroredState(0)
    const editAtRef = useRef<CwEditableSelection | null>(null)
    const [tableLayoutKey, setTableLayoutKey, tableLayoutKeyRef] = useMirroredState(0)
    const [windowStart, setWindowStart, windowStartRef] = useMirroredState(0)
    const [columnRenderCount, setColumnRenderCount, columnRenderCountRef] = useMirroredState(() =>
      guessColumnRenderCount(),
    )
    const rootRef = useRef<HTMLDivElement | null>(null)

    function getActiveSheet(): CwEditableSheet {
      return { name: '', ...gridStateRef.current }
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
      const grid = toGrid(sheet)
      setGridState(grid)
      onModelValueChange?.(grid)
      onChange?.(grid)
    }

    function focusGrid() {
      const root = rootRef.current
      if (!root || document.activeElement === root) return
      root.focus({ preventScroll: true })
    }

    function updateSelection(next: CwEditableSelection | null) {
      setSelection(next)
      onSelectionChange?.(next ? { ...next } : null)
    }

    function refreshGrid() {
      const current = selectionRef.current
      editAtRef.current = editingRef.current && current ? { row: current.row, col: current.col } : null
      setGridEpoch((epoch) => epoch + 1)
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
    const paintRef = useRef<{ schedulePaint: () => void } | null>(null)

    const metrics = useEditableGridMetrics({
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
      bumpTableLayoutKey: () => setTableLayoutKey(tableLayoutKeyRef.current + 1),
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
      const viewport = rootRef.current?.querySelector('.cw-div__viewport')
      return viewport instanceof HTMLElement ? viewport : null
    }

    function sheetColCount() {
      return viewExtent.sheetColCount(gridStateRef.current.cells, contentLayout)
    }

    function gridSize() {
      return {
        width: sheetColCount(),
        height: Math.max(viewRowsRef.current, gridStateRef.current.cells.length || 1),
      }
    }

    /** fill 布局：视口里的列都挂上表头，走出视口再整窗平移；content 布局一次渲染全部列 */
    function syncColumnWindow(scrollLeft: number) {
      if (contentLayout) return
      const viewport = sheetViewport()
      const planned = planColumnWindow({
        scrollLeft,
        viewWidth: viewport?.clientWidth || 0,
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
    })
    paintRef.current = { schedulePaint: paint.schedulePaint }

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
    })

    function cellTextAt(row: number, col: number) {
      const sheet = getActiveSheet()
      const merge = mergeCovering(sheet.merges, row, col)
      const targetRow = merge?.row ?? row
      const targetCol = merge?.col ?? col
      return formatCell(sheet.cells[targetRow]?.[targetCol] ?? null)
    }

    function anchor(): CwEditableSelection {
      return anchorCell(headerRow, getActiveSheet().cells.length)
    }

    function setDraft(value: string) {
      draftStore.set(value)
    }

    function placeSelection(row: number, col: number, reveal = false) {
      const { width, height } = gridSize()
      const clamped = {
        row: Math.min(Math.max(0, row), Math.max(0, height - 1)),
        col: Math.min(Math.max(0, col), Math.max(0, width - 1)),
      }
      const covered = mergeCovering(getActiveSheet().merges, clamped.row, clamped.col)
      const next = covered ? { row: covered.row, col: covered.col } : clamped
      const wasEditing = editingRef.current
      updateSelection(next)
      setEditing(false)
      setTypeover(null)
      if (wasEditing) refreshGrid()
      focusGrid()
      if (reveal) paint.scheduleReveal(next.row, next.col)
    }

    function selectCell(row: number, col: number) {
      placeSelection(row, col)
    }

    function editCell(row: number, col: number, initial?: string, focus: 'cell' | 'formula' = 'cell') {
      if (previewing) return
      ensureViewCovers(row, col, contentLayout)
      const covered = mergeCovering(getActiveSheet().merges, row, col)
      updateSelection(covered ? { row: covered.row, col: covered.col } : { row, col })
      setDraft(initial ?? cellTextAt(row, col))
      setTypeover(initial ?? null)
      setEditFocus(focus)
      setEditing(true)
      refreshGrid()
    }

    function cancelEdit() {
      setEditing(false)
      setTypeover(null)
      draftStore.set('')
      refreshGrid()
      focusGrid()
    }

    function commitAt(row: number, col: number, text: string, move: EditableCommitMove) {
      const next = cloneWorkbook(getWorkbook())
      const sheet = next.sheets[0]
      if (!sheet) return
      if (writeCellDraft(sheet, row, col, text)) publish(next)
      const target =
        move === 'stay' ? { row, col } : stepFromMerge(sheet.merges, row, col, move)
      placeSelection(target.row, target.col, move !== 'stay')
    }

    const clipboard = useEditableClipboard({
      rootRef,
      previewing,
      selectionRef,
      anchor,
      cellTextAt,
      commitAt,
      getWorkbook,
      publish,
      ensureViewCovers: (row, col) => ensureViewCovers(row, col, contentLayout),
      placeSelection,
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
      commitAt,
      pasteFromClipboard: clipboard.pasteFromClipboard,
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
      getActiveSheet,
      setSelection,
      setDraftValue: setDraft,
      setDraft,
      placeSelection,
      editCell,
      commitAt,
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

    function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
      const root = rootRef.current
      if (!root) return
      const target = event.target
      if (!(target instanceof Element)) return
      if (target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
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

    // 首帧与内容变化时对齐可视范围：content 与内容等高，fill 至少铺满一屏
    const extentSignature = useMemo(() => {
      const cells = gridState.cells
      let rows = cells.length
      let cols = cells[0]?.length ?? 0
      for (const merge of gridState.merges) {
        rows = Math.max(rows, merge.row + merge.rowspan)
        cols = Math.max(cols, merge.col + merge.colspan)
      }
      return `${rows}:${cols}:${layout}`
    }, [gridState, layout])

    useEffect(() => {
      syncViewExtent(gridStateRef.current.cells, gridStateRef.current.merges, contentLayout)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [extentSignature])

    useEffect(() => {
      const timer = setTimeout(() => {
        mergeSyncRef.current()
        const viewport = sheetViewport()
        if (!viewport || typeof ResizeObserver === 'undefined') return
        const observer = new ResizeObserver(() => {
          syncColumnWindowRef.current(viewport.scrollLeft)
          mergeSyncRef.current()
        })
        observer.observe(viewport)
        resizeObserverRef.current = observer
      }, 0)
      return () => {
        clearTimeout(timer)
        resizeObserverRef.current?.disconnect()
        closeContextMenuRef.current?.()
        if (frameHandleRef.current) cancelAnimationFrame(frameHandleRef.current)
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    const resizeObserverRef = useRef<ResizeObserver | null>(null)
    const syncColumnWindowRef = useRef(syncColumnWindow)
    syncColumnWindowRef.current = syncColumnWindow

    // props.modelValue 外部变化：重新归一化后重画；行列数变化交给可视范围 effect
    const firstModelValueEffect = useRef(true)
    useEffect(() => {
      if (firstModelValueEffect.current) {
        firstModelValueEffect.current = false
        return
      }
      if (!modelValue) return
      const current = gridStateRef.current
      // 自己刚 publish 出去又被宿主原样传回来：cells/merges 是同一引用，直接跳过
      if (modelValue.cells === current.cells && modelValue.merges === current.merges) return
      setEditing(false)
      setTypeover(null)
      draftStore.set('')
      setGridState(toGrid(modelValue))
      // 换源（切表 / 外部替换）后列宽、列窗与滚动位置回到新表
      resetColumnWidths()
      setWindowStart(0)
      const viewport = sheetViewport()
      if (viewport) {
        viewport.scrollTop = 0
        viewport.scrollLeft = 0
      }
      refreshGrid()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modelValue])

    // 外部编辑器整体替换数据（revision 变化）
    const firstRevisionEffect = useRef(true)
    useEffect(() => {
      if (firstRevisionEffect.current) {
        firstRevisionEffect.current = false
        return
      }
      syncViewExtent(gridStateRef.current.cells, gridStateRef.current.merges, contentLayout)
      refreshGrid()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [revision])

    // 受控选区
    useEffect(() => {
      const current = selectionRef.current
      if ((selectionProp?.row ?? null) === (current?.row ?? null) && (selectionProp?.col ?? null) === (current?.col ?? null)) {
        return
      }
      setSelection(selectionProp ? { row: selectionProp.row, col: selectionProp.col } : null)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectionProp?.row, selectionProp?.col])

    // 远端选区只关心位置与配色，宿主每次重建数组不应触发重画
    const remoteSignature = useMemo(
      () => remoteSelections.map((item) => `${item.row}:${item.col}:${item.color}:${item.name ?? ''}`).join('|'),
      [remoteSelections],
    )
    const firstRemotesEffect = useRef(true)
    useEffect(() => {
      if (firstRemotesEffect.current) {
        firstRemotesEffect.current = false
        return
      }
      refreshGrid()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [remoteSignature])

    // 选中框 / 合并块跟随
    useEffect(() => {
      paint.schedulePaint()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selection?.row, selection?.col, gridEpoch])

    useEffect(() => {
      mergeLayout.scheduleMergeLayoutSync()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
      windowStart,
      activeSheet?.merges.length,
      gridEpoch,
      committedWidths.length,
      committedRowHeights.length,
    ])

    const selectedKey = (() => {
      const current = selection
      if (!current) return ''
      const merge = mergeCovering(activeSheet?.merges ?? [], current.row, current.col)
      return `${merge?.row ?? current.row}:${merge?.col ?? current.col}`
    })()
    const editingKey = editing ? selectedKey : ''
    const selectionLabelText = selection
      ? formatSelectionLabel(selection.row, selection.col, activeSheet?.merges ?? [])
      : ''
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
      selection: () => selectionRef.current,
      widthAt: committedWidth,
      selectCell,
      editCell,
      setDraft,
      cancelEdit,
      commitAt,
      startRowResize,
      remoteAt: (row, col) => remoteSelectionMap.get(`${row}:${col}`) ?? null,
    })

    useImperativeHandle(ref, () => ({
      focus: focusGrid,
      selectCell,
      editCell,
      refresh: () => {
        syncViewExtent(gridStateRef.current.cells, gridStateRef.current.merges, contentLayout, true)
        refreshGrid()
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
      onSelect: selectCell,
      onEdit: editCell,
      onInput: setDraft,
      onCancel: cancelEdit,
      onCommit: (payload: { row: number; col: number; value: string; move: EditableCommitMove }) =>
        commitAt(payload.row, payload.col, payload.value, payload.move),
    }

    return (
      <div
        {...rest}
        ref={rootRef}
        tabIndex={0}
        className={[editableTableBase.root, layoutClass.root, className].filter(Boolean).join(' ')}
        onPointerDown={handlePointerDown}
        onContextMenu={contextMenu.onContextMenu}
        onKeyDown={handleRootKeydown}
        onCopy={(event) => clipboard.onCopy(event.nativeEvent)}
        onCut={(event) => clipboard.onCut(event.nativeEvent)}
        onPaste={(event) => clipboard.onPaste(event.nativeEvent)}
      >
        {formulaBar ? (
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
          key={tableLayoutKey}
          className={[editableTableBase.table, layoutClass.table].filter(Boolean).join(' ')}
          config={tableConfig}
          modelValue={tableRows}
          texts={tableTexts}
          onScroll={scroll.onTableScroll}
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
