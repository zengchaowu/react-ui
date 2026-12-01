import type { CwExcelWorkbook, CwExcelEditorError } from '@zengchaowu/ui-shared/components/CwExcelEditor/types'

/** Emits（Vue defineEmits 的 React 回调等价） */
export interface CwExcelEditorEmits {
  /** v-model:modelValue */
  onModelValueChange?: (workbook: CwExcelWorkbook) => void
  /** v-model:activeSheet */
  onActiveSheetChange?: (index: number) => void
  onChange?: (workbook: CwExcelWorkbook) => void
  /** 读入 / 解析表格失败（对应 Vue `error`） */
  onError?: (error: CwExcelEditorError) => void
}

/** defineExpose 暴露的实例 API */
export interface CwExcelEditorHandle {
  getWorkbook: () => CwExcelWorkbook
  undo: () => void
  redo: () => void
  toBlob: () => Promise<Blob>
  toArrayBuffer: () => Promise<ArrayBuffer>
}
