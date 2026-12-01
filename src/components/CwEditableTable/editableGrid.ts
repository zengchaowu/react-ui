import './editable-grid.css'
import { createElement, type ReactElement } from 'react'
import type { ExcelGridCellRole } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'

export {
  excelGridCellRole as editableGridCellRole,
  type ExcelGridCellRole,
} from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'

/** 底层 CwDataTable 单元格占位（合并区 / padding 列不渲染 EditableGridCell）。 */
export function renderEditableGridSlot(role: ExcelGridCellRole): ReactElement {
  return createElement('span', { 'data-excel-grid': role })
}
