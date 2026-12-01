import type { CwPdfDocument, CwPdfEditorError } from '@zengchaowu/ui-shared/components/CwPdfEditor/types'

/** Emits（Vue defineEmits 的 React 回调等价） */
export interface CwPdfEditorEmits {
  /** v-model:modelValue */
  onModelValueChange?: (document: CwPdfDocument) => void
  onChange?: (document: CwPdfDocument) => void
  /** 读入 / 解析 PDF 失败（对应 Vue `error`） */
  onError?: (error: CwPdfEditorError) => void
}

/** defineExpose 暴露的实例 API */
export interface CwPdfEditorHandle {
  toArrayBuffer: () => Promise<ArrayBuffer>
}
