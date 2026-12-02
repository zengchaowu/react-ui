import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type {
  HTMLAttributes,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import { CwEditableTable } from '../CwEditableTable'
import { excelEditorBase } from '@zengchaowu/ui-shared/components/CwExcelEditor/styles'
import { defaultTexts } from '@zengchaowu/ui-shared/components/CwExcelEditor/texts'
import type { CwExcelEditorEmits, CwExcelEditorHandle } from './types'
import type {
  CwExcelEditorProps,
  CwExcelSheet,
  CwExcelWorkbook,
} from '@zengchaowu/ui-shared/components/CwExcelEditor/types'
import type {
  CwEditableGrid,
  CwEditableSelection,
  CwEditableTableHistory,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import { useExcelSheetTabs } from './hooks/useExcelSheetTabs'
import { useMirroredState } from '../CwEditableTable/hooks/useMirroredState'
import {
  cloneWorkbook,
  createBlankWorkbook,
  normalizeWorkbook,
} from '@zengchaowu/ui-shared/components/CwExcelEditor/functions/workbook'
import {
  attachExcelSource,
  carryExcelSource,
  parseExcelSource,
  readExcelBytes,
  workbookToArrayBuffer,
  workbookToBlob,
} from './functions/workbookIo'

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
      collab = null,
      remoteSelections = [],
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

    function selectSheet(index: number) {
      if (index === sheetIndexRef.current) return
      setSheetIndex(index)
      const sheet = workbookRef.current.sheets[index]
      setSelection(anchorFor(sheet, headerRow))
      bumpRevision()
      onActiveSheetChange?.(index)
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
      setSheetIndex(activeSheetProp)
      clampSheet()
      bumpRevision()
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

        <CwEditableTable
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
          onModelValueChange={handleGridChange}
          onSelectionChange={setSelection}
        />

        <div
          className={excelEditorBase.sheetBar}
          role="tablist"
          onContextMenu={onSheetBarContextMenu}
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
                {sheet.name}
              </button>
            ),
          )}
          {!previewing ? (
            <button type="button" className={excelEditorBase.action} onClick={addSheet}>
              {texts.addSheet}
            </button>
          ) : null}
        </div>
      </div>
    )
  },
)

export default CwExcelEditor
