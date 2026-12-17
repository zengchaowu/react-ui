import { useMemo, useRef } from 'react'
import type { MutableRefObject } from 'react'
import type { CwDataTableColumn } from '../types'
import { computeDataTableVisibleColumns } from '@zengchaowu/shared/functions/data-table/dataTableColumns'

/** 处理可见列和固定列逻辑（规则在 shared，vue 端用同一个函数） */
export function useVisibleColumns(
  columns: CwDataTableColumn[],
  fixedLeftColumns: number,
  fixedRightColumns: number,
): {
  visibleColumns: CwDataTableColumn[]
  visibleColumnsRef: MutableRefObject<CwDataTableColumn[]>
} {
  const visibleColumns = useMemo(
    () => computeDataTableVisibleColumns(columns, fixedLeftColumns, fixedRightColumns),
    [columns, fixedLeftColumns, fixedRightColumns],
  )
  const visibleColumnsRef = useRef(visibleColumns)
  visibleColumnsRef.current = visibleColumns

  return { visibleColumns, visibleColumnsRef }
}
