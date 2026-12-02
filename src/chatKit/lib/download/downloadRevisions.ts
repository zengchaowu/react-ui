import { getFileDownloadRevision } from './chatDownloadByUrl'
import { getInlineAttachmentDownloadRevision } from './chatInlineAttachmentDownload'

/**
 * 与 Vue `ref(0)` 的 `.value` 同形的只读版本号对象，供命令式代码读取下载进度版本。
 * React 组件内请用 `useFileDownloadRevision` / `useInlineAttachmentDownloadRevision` 订阅。
 */
export const fileDownloadRevision = {
  get value(): number {
    return getFileDownloadRevision()
  },
}

/** 与 `inlineAttachmentDownloadRevision` 对应 Vue 侧同名 ref */
export const inlineAttachmentDownloadRevision = {
  get value(): number {
    return getInlineAttachmentDownloadRevision()
  },
}