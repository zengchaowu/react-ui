import './editable-grid.css'
import { createElement, type ReactElement } from 'react'
import type { EditableTableCellRole } from '@zengchaowu/shared/functions/editable-table/editableTableTypes'

export { excelGridCellRole as editableGridCellRole } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'

/** 网格单元格角色（沿用两端既有类型名） */
export type ExcelGridCellRole = EditableTableCellRole

/** 底层 CwDataTable 单元格占位（合并区 / padding 列不渲染 EditableGridCell）。 */
export function renderEditableGridSlot(role: ExcelGridCellRole): ReactElement {
  return createElement('span', { 'data-excel-grid': role })
}
