/**
 * 可编辑网格的外部同步：props.modelValue / revision / 受控选区 / 远端选区 / 尺寸变化。
 *
 * 每个 effect 都以「指纹」而不是数组引用做依赖：宿主每次重建数组不应该触发整表重画。
 */
import { useEffect, useMemo, useRef } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import {
  buildEditableGridExtentSignature,
  buildEditableRemoteSelectionSignature,
} from '@zengchaowu/shared/functions/table/editableGridSignature'
import type {
  CwEditableGrid,
  CwEditableRemoteSelection,
  CwEditableSelection,
  CwEditableSheet,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import type { EditableDraftStore } from '../types'

export interface UseEditableTableSyncOptions {
  modelValue?: CwEditableGrid
  revision: number | string
  selectionProp?: CwEditableSelection | null
  remoteSelections: CwEditableRemoteSelection[]
  contentLayout: boolean
  layout: string
  gridState: CwEditableGrid
  gridStateRef: MutableRefObject<CwEditableGrid>
  activeSheet: CwEditableSheet | undefined
  selection: CwEditableSelection | null
  selectionRef: MutableRefObject<CwEditableSelection | null>
  gridEpoch: number
  windowStart: number
  committedWidths: number[]
  committedRowHeights: number[]
  draftStore: EditableDraftStore
  rootRef: RefObject<HTMLDivElement | null>
  mergeSyncRef: MutableRefObject<() => void>
  closeContextMenuRef: MutableRefObject<(() => void) | null>
  frameHandleRef: MutableRefObject<number>
  sheetViewport: () => HTMLElement | null
  syncColumnWindow: (scrollLeft: number) => void
  syncViewExtent: (
    cells: CwEditableGrid['cells'],
    merges: CwEditableGrid['merges'],
    content: boolean,
    remount?: boolean,
  ) => void
  resetColumnWidths: () => void
  setWindowStart: (value: number) => void
  setGridState: (next: CwEditableGrid) => void
  setEditing: (next: boolean) => void
  setTypeover: (next: string | null) => void
  setSelection: (next: CwEditableSelection | null) => void
  refreshGrid: () => void
  schedulePaint: () => void
  scheduleMergeLayoutSync: () => void
  /** 宿主网格 → 内核网格 */
  toGrid: (value: CwEditableGrid | undefined) => CwEditableGrid
}

export function useEditableTableSync(options: UseEditableTableSyncOptions) {
  const {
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
    schedulePaint,
    scheduleMergeLayoutSync,
    toGrid,
  } = options

  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const syncColumnWindowRef = useRef(syncColumnWindow)
  syncColumnWindowRef.current = syncColumnWindow

  // 首帧与内容变化时对齐可视范围：content 与内容等高，fill 至少铺满一屏
  const extentSignature = useMemo(
    () =>
      buildEditableGridExtentSignature({
        rowCount: gridState.cells.length,
        columnCount: gridState.cells[0]?.length ?? 0,
        merges: gridState.merges,
        layout,
      }),
    [gridState, layout],
  )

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

  // props.modelValue 外部变化：重新归一化后重画；行列数变化交给可视范围 effect
  const firstModelValueEffect = useRef(true)
  useEffect(() => {
    if (firstModelValueEffect.current) {
      firstModelValueEffect.current = false
      return
    }
    if (!modelValue) return
    const current = gridStateRef.current
    // 自己刚 publish 出去又被宿主原样传回来：cells/merges 是同一引用直接跳过；
    // 只改了样式（工具栏加粗 / 颜色等）时只刷新样式，不重置滚动与列宽
    if (modelValue.cells === current.cells && modelValue.merges === current.merges) {
      if (modelValue.styles !== current.styles) {
        setGridState(toGrid(modelValue))
        refreshGrid()
      }
      return
    }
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
    if (
      (selectionProp?.row ?? null) === (current?.row ?? null) &&
      (selectionProp?.col ?? null) === (current?.col ?? null) &&
      (selectionProp?.focusRow ?? null) === (current?.focusRow ?? null) &&
      (selectionProp?.focusCol ?? null) === (current?.focusCol ?? null)
    ) {
      return
    }
    setSelection(
      selectionProp
        ? {
            row: selectionProp.row,
            col: selectionProp.col,
            focusRow: selectionProp.focusRow,
            focusCol: selectionProp.focusCol,
          }
        : null,
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectionProp?.row, selectionProp?.col, selectionProp?.focusRow, selectionProp?.focusCol])

  // 远端选区只关心位置与配色，宿主每次重建数组不应触发重画
  const remoteSignature = useMemo(
    () => buildEditableRemoteSelectionSignature(remoteSelections),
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
    schedulePaint()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection?.row, selection?.col, selection?.focusRow, selection?.focusCol, gridEpoch])

  useEffect(() => {
    scheduleMergeLayoutSync()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    windowStart,
    activeSheet?.merges.length,
    gridEpoch,
    committedWidths.length,
    committedRowHeights.length,
  ])

  return { extentSignature, remoteSignature }
}