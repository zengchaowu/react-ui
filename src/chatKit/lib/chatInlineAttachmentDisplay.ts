import type { ChatInlineAttachmentListItem } from '@zengchaowu/shared/types/im-chat'
import type { CwAttachmentGalleryItem } from '../../components/CwAttachmentGallery/types'
import { showCwAttachmentPreview } from '../../components/CwAttachmentPreview'
import {
  buildChatInlineAttachmentGallerySpecs,
  chatInlineAttachmentDisplayName,
  isPreviewableChatInlineAttachmentUrl,
  previewableInlineAttachmentGalleryIndex,
} from '@zengchaowu/shared/functions/im/imChatInlineAttachmentDisplay'
import { mapChatInlineAttachmentGallerySpecsToViewItems } from '@zengchaowu/shared/functions/im/mapChatInlineAttachmentGallerySpecsToViewItems'
import { openChatAttachmentPreviewContextMenu } from './chatAttachmentPreviewMenu'
import { download } from './download/index'
import { chatDownloadByUrl } from './download/chatDownloadByUrl'
import { downloadChatInlineAttachmentWithProgress } from './download/chatInlineAttachmentDownload'
import { resolveChatPublicAssetOrigin } from '@zengchaowu/shared/functions/chat/lib/resolveChatStaticAssetBaseUrl'

/** 转为与输入框待传附件相同的 CwAttachmentGallery 条目 */
export function buildChatInlineAttachmentGalleryItems(
  items: ChatInlineAttachmentListItem[],
): CwAttachmentGalleryItem[] {
  return mapChatInlineAttachmentGallerySpecsToViewItems(
    buildChatInlineAttachmentGallerySpecs(items),
    (displayName, mimeType) => {
      const type = mimeType.trim()
      return new File([], displayName, type ? { type } : undefined)
    },
  ) as CwAttachmentGalleryItem[]
}

/**
 * 预览：与 CwMessageInput 待传附件一致，走 showCwAttachmentPreview。
 *
 * TODO(react-ui): React 版 `showCwAttachmentPreview` / `CwAttachmentPreview` 暂无 `download` 回调，
 * 预览内下载走组件内置的 `triggerAttachmentGalleryDownload`，不会带 chatMessageId 进度；
 * 待组件补齐 download 入参后在此恢复 `download: ({ url, filename }) => chatDownloadByUrl(url, filename)`。
 */
export function previewChatInlineAttachment(
  item: ChatInlineAttachmentListItem,
  index: number,
  allItems: ChatInlineAttachmentListItem[],
  options?: { chatMessageId?: string },
): void {
  const url = item.url?.trim() ?? ''
  if (!isPreviewableChatInlineAttachmentUrl(url)) return
  const galleryItems = buildChatInlineAttachmentGalleryItems(allItems)
  if (galleryItems.length === 0) return
  showCwAttachmentPreview({
    items: galleryItems,
    startPosition: previewableInlineAttachmentGalleryIndex(allItems, index),
    publicAssetBaseUrl: resolveChatPublicAssetOrigin(),
    onContextMenu: (event) => {
      openChatAttachmentPreviewContextMenu(event, {
        chatMessageId: options?.chatMessageId,
        inlineAttachmentList: allItems,
      })
    },
  })
}

/** 下载附件到本地（需 messageId 以展示格内进度与完成 Toast） */
export function downloadChatInlineAttachment(
  item: ChatInlineAttachmentListItem,
  index: number,
  messageId?: string,
): void {
  const url = item.url?.trim() ?? ''
  if (!url) return
  const mid = messageId?.trim()
  if (mid) {
    void downloadChatInlineAttachmentWithProgress(item, index, mid)
    return
  }
  void download({
    url,
    filename: chatInlineAttachmentDisplayName(item, index),
  })
}