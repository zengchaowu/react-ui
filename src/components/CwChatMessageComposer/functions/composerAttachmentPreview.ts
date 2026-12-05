/**
 * Composer 的两类附件预览：待传附件栏（pending）与输入框内联图片（inline）。
 * 两者都把宿主数据拍平成画廊项，再把画廊右键事件映射回各自的 payload。
 */
import { showCwAttachmentPreview } from '../../CwAttachmentPreview/showCwAttachmentPreview'
import type { CwAttachmentGalleryItem } from '../../CwAttachmentGallery/types'
import type {
  CwPendingAttachmentPreviewItem,
  CwPendingAttachmentPreviewRequest,
} from '../../CwPendingComposerAttachments/types'
import type { CwMessageInputInlineImagePreviewPayload } from '../../CwMessageInput/types'

/** 画廊项 → 待传附件项；拿不到原始文件（如外链）时返回 null */
export function mapGalleryItemToPending(
  item: CwAttachmentGalleryItem,
): CwPendingAttachmentPreviewItem | null {
  if (!item.file) return null
  return {
    key: String(item.key),
    file: item.file,
    kind: item.kind === 'video' || item.kind === 'file' ? item.kind : 'image',
    sizeBytes: item.sizeBytes ?? item.file.size,
    sourceIndex: item.sourceIndex ?? 0,
    objectUrl: item.objectUrl,
  }
}

/** 打开待传附件全屏预览 */
export function openPendingAttachmentPreview(
  request: CwPendingAttachmentPreviewRequest,
  publicAssetBaseUrl: string,
) {
  showCwAttachmentPreview({
    items: request.items.map((item) => ({
      key: item.key,
      kind: item.kind,
      file: item.file,
      sizeBytes: item.sizeBytes,
      sourceIndex: item.sourceIndex,
      objectUrl: item.objectUrl,
    })),
    startPosition: request.startPosition,
    onContextMenu: request.onContextMenu
      ? (payload) => {
          request.onContextMenu?.({
            clientX: payload.clientX,
            clientY: payload.clientY,
            index: payload.index,
            item: payload.item ? mapGalleryItemToPending(payload.item) : null,
          })
        }
      : undefined,
    publicAssetBaseUrl,
  })
}

/** 打开输入框内联图片全屏预览 */
export function openInlineImageAttachmentPreview(
  payload: CwMessageInputInlineImagePreviewPayload,
  publicAssetBaseUrl: string,
) {
  showCwAttachmentPreview({
    items: payload.items.map((item) => ({
      key: item.key,
      kind: 'image' as const,
      file: item.file,
      objectUrl: item.objectUrl,
    })),
    startPosition: payload.startPosition,
    onContextMenu: payload.onContextMenu
      ? (event) => {
          const item =
            event.item && event.item.file && event.item.kind === 'image'
              ? {
                  key: String(event.item.key),
                  file: event.item.file,
                  kind: 'image' as const,
                  objectUrl: event.item.objectUrl,
                }
              : null
          payload.onContextMenu?.({
            clientX: event.clientX,
            clientY: event.clientY,
            index: event.index,
            item,
          })
        }
      : undefined,
    publicAssetBaseUrl,
  })
}