import { useState } from 'react'
import type { CwEditableImageUpload, CwEditableWorkbook } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import { pickImageFiles } from '@zengchaowu/shared/functions/dom/pickImageFiles'
import { createImageBlock } from '@zengchaowu/shared/functions/editable-table/editableTableCellContent'
import { cloneWorkbook } from '@zengchaowu/shared/functions/editable-table/editableTableWorkbook'
import { insertCellImage } from '@zengchaowu/shared/functions/editable-table/editableTableSheetEdits'

/**
 * 单元格插图域：上传 / 选图 / 写入单元格。
 *
 * 入口（右键菜单、工具栏、粘贴、拖拽）都收敛到 `insertImageFile`：
 * 先上传拿到地址，再把图片追加到单元格内容里，发布新工作簿并进入撤销栈。
 * 追加语义：格里已有文字或图片时都保留，新图排在最后（同格多图纵向排列）。
 * 宿主没注入 `uploadImage` 时整条链路直接不生效（入口也置灰）。
 */
export function useEditableCellImage(opts: {
  getWorkbook: () => CwEditableWorkbook
  previewing: boolean
  uploadImage?: CwEditableImageUpload
  publish: (next: CwEditableWorkbook) => void
  ensureViewCovers: (row: number, col: number) => void
  placeSelection: (row: number, col: number, reveal?: boolean) => void
}) {
  /** 正在上传的格子：表格据此显示「图片上传中…」 */
  const [uploadingAt, setUploadingAt] = useState<{ row: number; col: number } | null>(null)

  function canInsertImage() {
    return !opts.previewing && !!opts.uploadImage
  }

  async function insertImageFile(file: File, row: number, col: number): Promise<boolean> {
    const upload = opts.uploadImage
    if (!upload || opts.previewing) return false
    setUploadingAt({ row, col })
    try {
      const result = await upload(file)
      const value = createImageBlock(result?.publicUrl ?? '', file.name)
      if (!value) return false
      const next = cloneWorkbook(opts.getWorkbook())
      const sheet = next.sheets[0]
      if (!sheet) return false
      if (!insertCellImage(sheet, row, col, value)) return false
      opts.publish(next)
      opts.ensureViewCovers(row, col)
      opts.placeSelection(row, col)
      return true
    } catch (cause) {
      console.warn('[CwEditableTable] image upload failed', cause)
      return false
    } finally {
      setUploadingAt(null)
    }
  }

  async function pickAndInsertImage(row: number, col: number): Promise<boolean> {
    if (!canInsertImage()) return false
    // shared 的 DOM 引用类型与 lib.dom 的 File 结构一致，这里只做一次收窄
    const files = (await pickImageFiles()) as unknown as File[]
    const file = files[0]
    if (!file) return false
    return insertImageFile(file, row, col)
  }

  return { uploadingAt, canInsertImage, insertImageFile, pickAndInsertImage }
}
