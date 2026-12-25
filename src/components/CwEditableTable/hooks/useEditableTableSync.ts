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

/** 网格形状（行数 × 列数）：只有形状变了才需要复位列宽缓存 */
function gridShapeKey(grid: CwEditableGrid): string {
  return `${grid.cells.length}:${grid.cells[0]?.length ?? 0}`
}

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
  /** 当前内核网格（最新引用）：判断宿主回写是否改变了网格形状 */
  getGrid: () => CwEditableGrid
  /** 宿主网格 → 内核网格 */
  toGrid: (value: CwEditableGrid | undefined) => CwEditableGrid
  /** 视口所有者：局部回写后由它把滚动位置放回去 */
  viewport: { restore: (frames?: number) => void }
  /** 宿主回写的网格是否与内核当前内容完全一致（引用不同但内容相同） */
  isSameContent: (grid: CwEditableGrid) => boolean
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
    getGrid,
    toGrid,
    viewport,
    isSameContent,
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
    // 宿主深拷贝 / 归一化后回传（协同层重读、store 重建）：内容与内核手上的一致就什么都不做
    if (isSameContent(modelValue)) return
    setEditing(false)
    setTypeover(null)
    draftStore.set('')
    const previousSize = gridShapeKey(current)
    setGridState(toGrid(modelValue))
    // 合并单元格 / 改内容 / 协同回写都是同一张表的局部变化：列窗与滚动位置必须保留。
    // 只有形状变了（插删行列、换表）才复位列宽缓存，可视范围由上面的 extent effect 收口。
    if (gridShapeKey(getGrid()) !== previousSize) resetColumnWidths()
    refreshGrid()
    // 局部变化：位置由视口所有者还原（内容被夹取、视口被换掉两种情况都覆盖）
    viewport.restore()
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