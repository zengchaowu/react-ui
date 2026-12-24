/**
 * 可编辑网格的编辑态：网格数据、选区、是否在编辑、草稿订阅源、覆盖输入与列窗状态。
 *
 * 全部走 `useMirroredState`（state + 同步镜像 ref）：同一事件里 publish 之后
 * 还要继续读最新值，React setState 之后的快照不够用。
 */
import { useMemo, useRef } from 'react'
import type {
  CwEditableGrid,
  CwEditableSelection,
} from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import { guessColumnRenderCount } from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'
import { useMirroredState } from './useMirroredState'
import { toEditableGrid } from '@zengchaowu/shared/functions/editable-table/editableTableGridNormalization'
import type { EditableDraftStore } from '../types'

export interface UseEditableGridStateOptions {
  modelValue?: CwEditableGrid
  selectionProp?: CwEditableSelection | null
}

export function useEditableGridState(options: UseEditableGridStateOptions) {
  const { modelValue, selectionProp } = options

  /** 整张网格在内部以「单工作表工作簿」表示，复用工作表的度量/结构逻辑 */
  const [gridState, setGridState, gridStateRef] = useMirroredState<CwEditableGrid>(() =>
    toEditableGrid(modelValue),
  )
  const [selection, setSelection, selectionRef] = useMirroredState<CwEditableSelection | null>(
    selectionProp
      ? {
          row: selectionProp.row,
          col: selectionProp.col,
          focusRow: selectionProp.focusRow,
          focusCol: selectionProp.focusCol,
        }
      : null,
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

  return {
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
  }
}

export type EditableGridState = ReturnType<typeof useEditableGridState>