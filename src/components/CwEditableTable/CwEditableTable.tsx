import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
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
import { toEditableGrid } from './functions/editableGridNormalization'
import { mergeCovering } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'
import { useEditableClipboard } from './hooks/useEditableClipboard'
import { useEditableContextMenu } from './hooks/useEditableContextMenu'
import { useEditableFormulaBar } from './hooks/useEditableFormulaBar'
import { useEditableGridKeyboard } from './hooks/useEditableGridKeyboard'
import { useEditableGridMetrics } from './hooks/useEditableGridMetrics'
import { useEditableGridSelectionActions } from './hooks/useEditableGridSelectionActions'
import { useEditableGridState } from './hooks/useEditableGridState'
import { useEditableMergeOverlay } from './hooks/useEditableMergeOverlay'
import { useEditableSelectionPaint } from './hooks/useEditableSelectionPaint'
import { useEditableSheetStructure } from './hooks/useEditableSheetStructure'
import { useEditableTableScroll } from './hooks/useEditableTableScroll'
import { useEditableTableSync } from './hooks/useEditableTableSync'
import { useEditableViewExtent } from './hooks/useEditableViewExtent'
import { planColumnWindow } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/sheetMetrics'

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
      tableLayoutKey,
      setTableLayoutKey,
      tableLayoutKeyRef,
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
      setGridState(normalized)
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
    const paintRef = useRef<{ schedulePaint: () => void } | null>(null)
    const rootRef = useRef<HTMLDivElement | null>(null)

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
      selectCell,
      editCell,
      cancelEdit,
      commitAt,
      refreshGrid,
      focusGrid,
    } = actions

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
      setGridState,
      setEditing,
      setTypeover,
      setSelection,
      refreshGrid,
      schedulePaint: paint.schedulePaint,
      scheduleMergeLayoutSync: mergeLayout.scheduleMergeLayoutSync,
      toGrid: toEditableGrid,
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