export interface CwMessageAttachmentGridCellProps {
  displayName: string
  isDownloading?: boolean
  /** 0–100；未传且 isDownloading 时为不定进度 */
  downloadProgress?: number | null
  /** 等价 Vue `@preview` */
  onPreview?: () => void
  /** 等价 Vue `@download` */
  onDownload?: () => void
}