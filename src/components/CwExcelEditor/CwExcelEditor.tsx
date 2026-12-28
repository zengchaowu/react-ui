import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type {
  HTMLAttributes,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  WheelEvent as ReactWheelEvent,
} from 'react'
import { CwEditableTable } from '../CwEditableTable'
import type { CwEditableTableHandle } from '../CwEditableTable'
import { CwDropdown } from '../CwDropdown'
import type { CwDropdownItem } from '../CwDropdown'
import { CwExcelToolbar } from './CwExcelToolbar'
import { excelEditorBase } from '@zengchaowu/ui-shared/components/CwExcelEditor/styles'
import { EXCEL_TOOLBAR_ICONS } from '@zengchaowu/ui-shared/components/CwExcelEditor/icons'
import type { CwExcelToolbarIconName } from '@zengchaowu/ui-shared/components/CwExcelEditor/icons'
import { defaultTexts } from '@zengchaowu/ui-shared/components/CwExcelEditor/texts'
import { tokenSolidColors } from '@zengchaowu/ui-shared/assets/tokens/tokenSolidColors'
import type { CwExcelEditorEmits, CwExcelEditorHandle } from './types'
import type {
  CwExcelCellStyle,
  CwExcelEditorProps,
  CwExcelSheet,
  CwExcelToolbarActions,
  CwExcelToolbarState,
  CwExcelWorkbook,
} from '@zengchaowu/ui-shared/components/CwExcelEditor/types'
import type {
  CwEditableGrid,
  CwEditableSelection,
  CwEditableTableHistory,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import { useExcelSheetTabs } from './hooks/useExcelSheetTabs'
import { useMirroredState } from '../CwEditableTable/hooks/useMirroredState'
import { insertSheetAt } from '@zengchaowu/shared/functions/editable-table/editableTableSheetEdits'
import { computeHorizontalScrollDelta } from '@zengchaowu/shared/functions/dom/computeHorizontalScrollDelta'
import { resolveHorizontalWheelDelta } from '@zengchaowu/shared/functions/dom/resolveHorizontalWheelDelta'
import {
  applyEditableCellStyle,
  EDITABLE_SHEET_FONT_SIZE,
  toggleEditableCellStyleFlag,
  type EditableCellStylePatch,
} from '@zengchaowu/shared/functions/editable-table/editableTableFormatting'
import {
  canMergeSelection,
  expandRectWithMerges,
  fillRectStyle,
  mergeSelection,
  selectionIsMerged,
  selectionRect as toRect,
  unmergeSelection,
} from '@zengchaowu/shared/functions/editable-table/editableTableSelection'
import {
  cloneWorkbook,
  createBlankWorkbook,
  mergeCovering,
  normalizeWorkbook,
} from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import {
  attachExcelSource,
  carryExcelSource,
  parseExcelSource,
  readExcelBytes,
  workbookToArrayBuffer,
  workbookToBlob,
} from './functions/workbookIo'

/** 底部工作表面板图标（16px） */
function SheetBarIcon({ name }: { name: CwExcelToolbarIconName }) {
  const icon = EXCEL_TOOLBAR_ICONS[name]
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox={icon.viewBox}
      fill="none"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon.html }}
    />
  )
}

export interface CwExcelEditorComponentProps
  extends CwExcelEditorProps,
    CwExcelEditorEmits,
    Omit<
      HTMLAttributes<HTMLDivElement>,
      'className' | 'children' | 'onChange' | 'onPointerDown' | 'onContextMenu' | 'onError'
    > {
  className?: string
}

const HISTORY_LIMIT = 100

/** Vue nextTick 的等价：等本轮 state 落地、DOM 画完再执行。 */
function afterRender(callback: () => void) {
  setTimeout(callback, 0)
}

function sheetToGrid(sheet: CwExcelSheet | undefined): CwEditableGrid {
  return {
    cells: sheet?.cells ?? [[null]],
    merges: sheet?.merges ?? [],
    colWidths: sheet?.colWidths,
    rowHeights: sheet?.rowHeights,
    styles: sheet?.styles,
  }
}

function applyGridToSheet(sheet: CwExcelSheet, grid: CwEditableGrid) {
  sheet.cells = grid.cells
  sheet.merges = grid.merges
  sheet.colWidths = grid.colWidths
  sheet.rowHeights = grid.rowHeights
  sheet.styles = grid.styles
}

/** 单元格首次选中位置：有表头时从第二行开始 */
function anchorFor(sheet: CwExcelSheet | undefined, headerRow: boolean): CwEditableSelection {
  const rows = sheet?.cells.length ?? 0
  return headerRow && rows > 1 ? { row: 1, col: 0 } : { row: 0, col: 0 }
}

/**
 * 表格编辑器外壳：工作表标签、xlsx 读写、加载/错误态、本地撤销栈。
 *
 * 网格本身（单元格、选区、行列拖拽、合并浮层、右键菜单、剪贴板）交给 `CwEditableTable`。
 */
export const CwExcelEditor = forwardRef<CwExcelEditorHandle, CwExcelEditorComponentProps>(
  function CwExcelEditor(props, ref) {
    const {
      modelValue,
      src = null,
      fileName = '',
      activeSheet: activeSheetProp = 0,
      headerRow = true,
      mode = 'edit',
      readonly = false,
      readonlyToolbar = false,
      collab = null,
      remoteSelections = [],
      uploadImage,
      texts: textsProp,
      onModelValueChange,
      onActiveSheetChange,
      onChange,
      onError,
      className,
      ...rest
    } = props

    const previewing = mode === 'preview' || readonly
    const texts = useMemo(() => ({ ...defaultTexts, ...textsProp }), [textsProp])

    const [workbook, setWorkbook, workbookRef] = useMirroredState<CwExcelWorkbook>(() =>
      normalizeWorkbook(modelValue ?? createBlankWorkbook()),
    )
    const [sheetIndex, setSheetIndex, sheetIndexRef] = useMirroredState(activeSheetProp ?? 0)
    const [selection, setSelection] = useMirroredState<CwEditableSelection | null>(null)
    /** 工作表切换 / 导入 / 撤销后强制内核重算可视范围 */
    const [revision, setRevision] = useMirroredState(0)
    const [loading, setLoading] = useState(src != null && modelValue == null)
    const [error, setError] = useState('')

    const rootRef = useRef<HTMLDivElement | null>(null)
    const undoStackRef = useRef<CwExcelWorkbook[]>([])
    const redoStackRef = useRef<CwExcelWorkbook[]>([])
    const closeContextMenuRef = useRef<(() => void) | null>(null)
    const [renamingSheet, setRenamingSheet, renamingSheetRef] = useMirroredState<number | null>(null)
    const [renameDraft, setRenameDraft, renameDraftRef] = useMirroredState('')
    const renameCancelledRef = useRef(false)

    const activeSheet = workbook.sheets[sheetIndex] ?? workbook.sheets[0]
    const activeGrid = useMemo(() => sheetToGrid(activeSheet), [activeSheet])
    const sheetListItems = useMemo<CwDropdownItem[]>(
      () =>
        workbook.sheets.map((sheet, index) => ({
          value: index,
          label: sheet.name,
          selected: index === sheetIndex,
        })),
      [workbook.sheets, sheetIndex],
    )

    function bumpRevision() {
      setRevision((value) => value + 1)
    }

    function applyWorkbook(next: CwExcelWorkbook, record = true) {
      // 协同模式由宿主 UndoManager 负责撤销，本地快照栈不再记录
      if (record && !collab) {
        undoStackRef.current.push(cloneWorkbook(workbookRef.current))
        if (undoStackRef.current.length > HISTORY_LIMIT) undoStackRef.current.shift()
        redoStackRef.current.length = 0
      }
      carryExcelSource(workbookRef.current, next)
      setWorkbook(next)
      onModelValueChange?.(next)
      onChange?.(next)
    }

    function undo() {
      if (previewing) return
      const entry = undoStackRef.current.pop()
      if (!entry) return
      redoStackRef.current.push(cloneWorkbook(workbookRef.current))
      applyWorkbook(cloneWorkbook(entry), false)
      bumpRevision()
    }

    function redo() {
      if (previewing) return
      const entry = redoStackRef.current.pop()
      if (!entry) return
      undoStackRef.current.push(cloneWorkbook(workbookRef.current))
      if (undoStackRef.current.length > HISTORY_LIMIT) undoStackRef.current.shift()
      applyWorkbook(cloneWorkbook(entry), false)
      bumpRevision()
    }

    const history = useMemo<CwEditableTableHistory>(
      () => ({
        undo: () => undo(),
        redo: () => redo(),
        canUndo: () => !previewing && undoStackRef.current.length > 0,
        canRedo: () => !previewing && redoStackRef.current.length > 0,
      }),
      // undo/redo/canUndo 只读写 ref，首渲染的闭包永久有效
      // eslint-disable-next-line react-hooks/exhaustive-deps
      [previewing],
    )

    /** 内核的 Ctrl+Z / 右键撤销：协同模式交给宿主的 UndoManager，否则用本地快照栈 */
    const kernelHistory = useMemo<CwEditableTableHistory>(
      () =>
        collab
          ? {
              undo: () => collab.undo(),
              redo: () => collab.redo(),
              canUndo: () => collab.canUndo(),
              canRedo: () => collab.canRedo(),
            }
          : history,
      [collab, history],
    )

    /** 只把当前工作表上的远端选区交给内核 */
    const kernelRemoteSelections = useMemo(
      () =>
        remoteSelections
          .filter((item) => (item.sheet ?? 0) === sheetIndex)
          .map((item, index) => ({
            clientId: index,
            row: item.row,
            col: item.col,
            name: item.name,
            color: item.color,
            avatar: item.avatar,
          })),
      [remoteSelections, sheetIndex],
    )

    /** 内核回写：把当前工作表的网格写回工作簿 */
    function handleGridChange(grid: CwEditableGrid) {
      const next = cloneWorkbook(workbookRef.current)
      const sheet = next.sheets[sheetIndexRef.current]
      if (!sheet) return
      applyGridToSheet(sheet, grid)
      applyWorkbook(next)
    }

    /** 工具栏作用的活动单元格：落在合并区时取合并锚点 */
    function toolbarAnchor() {
      const at = selection ?? anchorFor(workbookRef.current.sheets[sheetIndexRef.current], headerRow)
      const merge = mergeCovering(
        workbookRef.current.sheets[sheetIndexRef.current]?.merges ?? [],
        at.row,
        at.col,
      )
      return merge ? { row: merge.row, col: merge.col } : at
    }

    const activeCellStyle: CwExcelCellStyle | null = (() => {
      const at = toolbarAnchor()
      return workbook.sheets[sheetIndex]?.styles?.[at.row]?.[at.col] ?? null
    })()

    const canUndoNow = () => (collab ? collab.canUndo() : undoStackRef.current.length > 0)
    const canRedoNow = () => (collab ? collab.canRedo() : redoStackRef.current.length > 0)

    // 合并按钮：框选多格可合并；选区正好压在合并块上时改成取消合并
    const mergeArea = selectionArea()
    const mergeAreaMerges = workbook.sheets[sheetIndex]?.merges ?? []
    const mergedNow = selectionIsMerged(mergeArea, mergeAreaMerges)

    const toolbarState: CwExcelToolbarState = {
      canUndo: !previewing && canUndoNow(),
      canRedo: !previewing && canRedoNow(),
      readonly: previewing,
      fontSize: activeCellStyle?.fontSize ?? EDITABLE_SHEET_FONT_SIZE,
      bold: activeCellStyle?.bold === true,
      italic: activeCellStyle?.italic === true,
      underline: activeCellStyle?.underline === true,
      strike: activeCellStyle?.strike === true,
      color: activeCellStyle?.color ?? null,
      fill: activeCellStyle?.fill ?? null,
      align: activeCellStyle?.align ?? 'left',
      hasBorder: Boolean(
        activeCellStyle?.border
        && (activeCellStyle.border.left
          || activeCellStyle.border.right
          || activeCellStyle.border.top
          || activeCellStyle.border.bottom),
      ),
      canInsertImage: !previewing && Boolean(uploadImage),
      canMerge: !previewing && canMergeSelection(mergeArea, mergeAreaMerges),
      merged: mergedNow,
    }

    /** 工具栏作用范围：当前选区矩形（相交的合并块整块并入）；没有选区时退化成活动单元格 */
    function selectionArea() {
      const current = selection ?? anchorFor(workbookRef.current.sheets[sheetIndexRef.current], headerRow)
      const merges = workbookRef.current.sheets[sheetIndexRef.current]?.merges ?? []
      return expandRectWithMerges(toRect(current), merges)
    }

    function updateActiveCellStyle(
      update: (current: CwExcelCellStyle | null) => CwExcelCellStyle | null,
    ) {
      if (previewing) return
      const at = toolbarAnchor()
      const sourceWorkbook = workbookRef.current
      const sourceSheet = sourceWorkbook.sheets[sheetIndexRef.current]
      const next = cloneWorkbook(sourceWorkbook)
      const sheet = next.sheets[sheetIndexRef.current]
      if (!sourceSheet || !sheet) return
      // 只改样式：单元格 / 合并 / 宽高保持同一引用，内核只刷新样式，不重置滚动与选区
      sheet.cells = sourceSheet.cells
      sheet.merges = sourceSheet.merges
      sheet.colWidths = sourceSheet.colWidths
      sheet.rowHeights = sourceSheet.rowHeights
      const current = sheet.styles?.[at.row]?.[at.col] ?? null
      // 取活动单元格算一次目标样式，再铺满整个选区：框选加粗时每格结果一致
      fillRectStyle(sheet, selectionArea(), update(current))
      applyWorkbook(next)
    }

    function patchActiveCellStyle(patch: EditableCellStylePatch) {
      updateActiveCellStyle((current) => applyEditableCellStyle(current, patch))
    }

    function toggleActiveCellFlag(flag: 'bold' | 'italic' | 'underline' | 'strike') {
      updateActiveCellStyle((current) => toggleEditableCellStyleFlag(current, flag))
    }

    const THIN_BORDER = { style: 'thin' as const, color: tokenSolidColors.black }

    const kernelRef = useRef<CwEditableTableHandle | null>(null)
    const sheetTabsRef = useRef<HTMLDivElement | null>(null)

    /**
     * 页签条的横向滚动：滚轮换算与「滚进可视区」的偏移计算都在 shared 里，这里只负责落到 DOM。
     */
    function onSheetTabsWheel(event: ReactWheelEvent<HTMLDivElement>) {
      const el = sheetTabsRef.current
      if (!el) return
      const delta = resolveHorizontalWheelDelta(event, el)
      if (delta == null) return
      event.preventDefault()
      el.scrollLeft += delta
    }

    /** 切换工作表后把当前页签滚进可视区：用下拉 / 右键切换时也要能看见它 */
    function ensureSheetTabVisible(index: number) {
      const el = sheetTabsRef.current
      const tab = el?.querySelector<HTMLElement>(`[data-excel-sheet="${index}"]`)
      if (!el || !tab) return
      const delta = computeHorizontalScrollDelta(
        tab.getBoundingClientRect(),
        el.getBoundingClientRect(),
      )
      if (delta != null) el.scrollLeft += delta
    }

    const toolbarActions: CwExcelToolbarActions = {
      undo: () => {
        if (collab) collab.undo()
        else undo()
      },
      redo: () => {
        if (collab) collab.redo()
        else redo()
      },
      insertRowAbove: () => kernelRef.current?.insertRowAbove(),
      insertRowBelow: () => kernelRef.current?.insertRowBelow(),
      insertColLeft: () => kernelRef.current?.insertColumnLeft(),
      insertColRight: () => kernelRef.current?.insertColumnRight(),
      insertSheet: () => {
        if (previewing) return
        const created = insertSheetAt(workbookRef.current, sheetIndexRef.current + 1)
        applyWorkbook(created.workbook)
        selectSheet(created.index)
      },
      setFontSize: (size) => patchActiveCellStyle({ fontSize: size || null }),
      toggleBold: () => toggleActiveCellFlag('bold'),
      toggleItalic: () => toggleActiveCellFlag('italic'),
      toggleUnderline: () => toggleActiveCellFlag('underline'),
      toggleStrike: () => toggleActiveCellFlag('strike'),
      setColor: (color) => patchActiveCellStyle({ color: color || null }),
      setFill: (fill) => patchActiveCellStyle({ fill: fill || null }),
      setAlign: (align) => patchActiveCellStyle({ align }),
      toggleBorder: () => {
        patchActiveCellStyle({
          border: toolbarState.hasBorder
            ? null
            : { left: THIN_BORDER, right: THIN_BORDER, top: THIN_BORDER, bottom: THIN_BORDER },
        })
      },
      clearFormat: () => updateActiveCellStyle(() => null),
      insertCellImage: () => kernelRef.current?.insertImageAtSelection(),
      toggleMerge: () => toggleMergeSelection(),
    }

    /**
     * 合并 / 取消合并当前选区。
     *
     * 合并时把整块合成一个（左上角为锚点），被盖住的格子按 Excel 习惯清空取值；
     * 取消合并只拆掉与选区相交的合并块。两条路径都克隆整本工作簿后应用，
     * 因此会自动进撤销栈与协同同步。
     */
    function toggleMergeSelection() {
      if (previewing) return
      const index = sheetIndexRef.current
      const sourceSheet = workbookRef.current.sheets[index]
      if (!sourceSheet) return
      const rect = selectionArea()
      const next = cloneWorkbook(workbookRef.current)
      const sheet = next.sheets[index]
      if (!sheet) return
      // 未改动的部分保持同一引用，内核只按需重画
      sheet.styles = sourceSheet.styles
      sheet.colWidths = sourceSheet.colWidths
      sheet.rowHeights = sourceSheet.rowHeights

      if (selectionIsMerged(rect, sourceSheet.merges)) {
        sheet.merges = unmergeSelection(rect, sourceSheet.merges)
        sheet.cells = sourceSheet.cells
        applyWorkbook(next)
        return
      }

      const result = mergeSelection(rect, sourceSheet.merges)
      if (!result) return
      const cells = sourceSheet.cells.map((row) => row.slice())
      for (const cell of result.cleared) {
        const row = cells[cell.row]
        if (row) row[cell.col] = null
      }
      sheet.merges = result.merges
      sheet.cells = cells
      applyWorkbook(next)
    }

    function selectSheet(index: number) {
      if (index === sheetIndexRef.current) return
      setSheetIndex(index)
      // 切表不自动选中单元格：清空选区交给用户点选，工具栏 / 插入图片按 A1 兜底
      setSelection(null)
      bumpRevision()
      onActiveSheetChange?.(index)
      // 换表只换数据、不重挂表格：滚动位置（横纵）与表头列宽必须显式复位
      requestAnimationFrame(() => {
        ensureSheetTabVisible(index)
        kernelRef.current?.refresh()
      })
    }

    function resetHistory() {
      undoStackRef.current.length = 0
      redoStackRef.current.length = 0
    }

    function clampSheet() {
      const last = Math.max(0, workbookRef.current.sheets.length - 1)
      if (sheetIndexRef.current > last) setSheetIndex(last)
      if (sheetIndexRef.current < 0) setSheetIndex(0)
    }

    const { openSheetMenu, startRename, cancelRename, commitRename, addSheet } = useExcelSheetTabs({
      rootRef,
      texts,
      previewing,
      workbookRef,
      publish: (next) => applyWorkbook(next),
      selectSheet,
      renamingSheetRef,
      renameDraftRef,
      renameCancelledRef,
      setRenamingSheet,
      setRenameDraft,
      closeContextMenuRef,
      afterRender,
    })

    function onSheetBarContextMenu(event: ReactMouseEvent<HTMLDivElement>) {
      const target = event.target
      if (!(target instanceof Element)) return
      const sheetTab = target.closest('[data-excel-sheet]')
      if (!(sheetTab instanceof HTMLElement)) return
      event.preventDefault()
      const index = Number(sheetTab.dataset.excelSheet)
      if (Number.isFinite(index)) openSheetMenu(event.nativeEvent, index)
    }

    async function loadSource(source: NonNullable<CwExcelEditorProps['src']>) {
      setLoading(true)
      setError('')
      try {
        const bytes = await readExcelBytes(source)
        const next = await parseExcelSource(bytes, fileName || undefined)
        attachExcelSource(next, bytes)
        setSheetIndex(0)
        applyWorkbook(next, false)
        resetHistory()
        setSelection(anchorFor(next.sheets[0], headerRow))
        bumpRevision()
        onActiveSheetChange?.(0)
      } catch (cause) {
        setError(texts.loadError)
        onError?.({ message: texts.loadError, cause })
      } finally {
        setLoading(false)
        afterRender(() => rootRef.current?.focus())
      }
    }

    // props.modelValue 外部变化（非首次）
    const firstModelValueEffect = useRef(true)
    useEffect(() => {
      if (firstModelValueEffect.current) {
        firstModelValueEffect.current = false
        return
      }
      if (!modelValue || modelValue === workbookRef.current) return
      setWorkbook(normalizeWorkbook(modelValue))
      clampSheet()
      resetHistory()
      setSelection(null)
      bumpRevision()
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [modelValue])

    // props.activeSheet 外部变化（非首次）
    const firstActiveSheetEffect = useRef(true)
    useEffect(() => {
      if (firstActiveSheetEffect.current) {
        firstActiveSheetEffect.current = false
        return
      }
      if (activeSheetProp == null) return
      if (activeSheetProp === sheetIndexRef.current) return
      setSheetIndex(activeSheetProp)
      clampSheet()
      // 外部切表与点页签同一套语义：不自动选中单元格，滚动位置回到左上
      setSelection(null)
      bumpRevision()
      requestAnimationFrame(() => {
        ensureSheetTabVisible(activeSheetProp)
        kernelRef.current?.refresh()
      })
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeSheetProp])

    // src 载入（immediate 语义）
    const prevSrcRef = useRef<typeof src>(undefined)
    useEffect(() => {
      const prev = prevSrcRef.current
      prevSrcRef.current = src
      if (src == null) return
      if (prev === undefined && modelValue) return
      void loadSource(src)
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [src])

    useImperativeHandle(ref, () => ({
      getWorkbook: () => cloneWorkbook(workbookRef.current),
      undo,
      redo,
      toBlob: () => workbookToBlob(workbookRef.current),
      toArrayBuffer: () => workbookToArrayBuffer(workbookRef.current),
    }))

    return (
      <div
        {...rest}
        ref={rootRef}
        tabIndex={0}
        className={[excelEditorBase.root, className ?? ''].filter(Boolean).join(' ')}
        onPointerDown={(event: ReactPointerEvent<HTMLDivElement>) => {
          const target = event.target
          if (!(target instanceof Element)) return
          if (target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return
          if (document.activeElement !== rootRef.current) rootRef.current?.focus({ preventScroll: true })
        }}
      >
        {error ? (
          <div className={excelEditorBase.toolbar}>
            <span className={excelEditorBase.statusError}>{error}</span>
          </div>
        ) : null}
        {loading ? (
          <div className={excelEditorBase.toolbar}>
            <span className={excelEditorBase.statusError}>{texts.loadingText}</span>
          </div>
        ) : null}

        {!previewing || readonlyToolbar ? (
          <CwExcelToolbar state={toolbarState} actions={toolbarActions} texts={texts} />
        ) : null}

        <CwEditableTable
          ref={kernelRef}
          className="min-h-0 flex-1"
          modelValue={activeGrid}
          headerRow={headerRow}
          mode={mode}
          readonly={readonly}
          layout="fill"
          showRowNumber
          formulaBar={!error}
          selection={selection}
          remoteSelections={kernelRemoteSelections}
          history={previewing ? null : kernelHistory}
          revision={revision}
          texts={texts}
          uploadImage={uploadImage}
          onModelValueChange={handleGridChange}
          onSelectionChange={setSelection}
        />

        <div className={excelEditorBase.sheetBar} onContextMenu={onSheetBarContextMenu}>
          <div className={excelEditorBase.sheetBarLeft}>
            <div className={excelEditorBase.sheetBarIcons}>
              <CwDropdown
                items={sheetListItems}
                size="small"
                onSelect={(value) => selectSheet(Number(value))}
                triggerSlot={(scope) => (
                  <button
                    type="button"
                    className={excelEditorBase.sheetIconButton}
                    title={texts.sheetList}
                    aria-label={texts.sheetList}
                    onClick={scope.toggle}
                  >
                    <SheetBarIcon name="layers" />
                  </button>
                )}
              />
              {!previewing ? (
                <button
                  type="button"
                  className={excelEditorBase.sheetIconButton}
                  title={texts.addSheet}
                  aria-label={texts.addSheet}
                  onClick={addSheet}
                >
                  <SheetBarIcon name="plus" />
                </button>
              ) : null}
            </div>
            <div
              ref={sheetTabsRef}
              className={excelEditorBase.sheetBarTabs}
              role="tablist"
              onWheel={onSheetTabsWheel}
            >
              {workbook.sheets.map((sheet, index) =>
                renamingSheet === index ? (
                  <input
                    key={`${sheet.name}-${index}`}
                    data-excel-rename
                    className={[
                      excelEditorBase.sheet,
                      excelEditorBase.sheetActive,
                      excelEditorBase.sheetRename,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    value={renameDraft}
                    onChange={(event) => setRenameDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        commitRename()
                      } else if (event.key === 'Escape') {
                        event.preventDefault()
                        cancelRename()
                      }
                    }}
                    onBlur={commitRename}
                    onContextMenu={(event) => event.preventDefault()}
                  />
                ) : (
                  <button
                    key={`${sheet.name}-${index}`}
                    type="button"
                    role="tab"
                    data-excel-sheet={index}
                    aria-selected={index === sheetIndex}
                    className={[
                      excelEditorBase.sheet,
                      index === sheetIndex ? excelEditorBase.sheetActive : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => selectSheet(index)}
                    onDoubleClick={(event) => {
                      event.stopPropagation()
                      startRename(index)
                    }}
                  >
                    {index === sheetIndex ? (
                      <>
                        <svg
                          className={excelEditorBase.sheetTabCornerLeft}
                          viewBox="0 0 8 8"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path d="M8,0 L0,0 A8,8,0 0,1 8,8 Z" fill="currentColor" />
                        </svg>
                        <svg
                          className={excelEditorBase.sheetTabCornerRight}
                          viewBox="0 0 8 8"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path d="M0,0 L8,0 A8,8,0 0,0 0,8 Z" fill="currentColor" />
                        </svg>
                      </>
                    ) : null}
                    {sheet.name}
                  </button>
                ),
              )}
            </div>
          </div>
          <div className={excelEditorBase.sheetBarRight}>
            <button
              type="button"
              className={excelEditorBase.sheetIconButton}
              disabled
              title={texts.spotlight}
              aria-label={texts.spotlight}
            >
              <SheetBarIcon name="highlightLine" />
            </button>
            <div className={excelEditorBase.sheetZoom}>
              <button
                type="button"
                className={excelEditorBase.sheetZoomButton}
                disabled
                title={texts.zoomOut}
                aria-label={texts.zoomOut}
              >
                <SheetBarIcon name="minus" />
              </button>
              <span className={excelEditorBase.sheetZoomText}>100%</span>
              <button
                type="button"
                className={excelEditorBase.sheetZoomButton}
                disabled
                title={texts.zoomIn}
                aria-label={texts.zoomIn}
              >
                <SheetBarIcon name="plus" />
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  },
)

export default CwExcelEditor
