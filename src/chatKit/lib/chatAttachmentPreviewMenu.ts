import type { ChatInlineAttachmentListItem } from '@zengchaowu/shared/types/im-chat'
import { resolveAttachmentPreviewActionSource } from '@zengchaowu/ui-shared/utils/attachmentPreviewActions'
import {
  resolveAttachmentGalleryDownloadSource,
  resolveAttachmentGallerySourceIndex,
} from '../../utils/attachmentGalleryActions'
import { showCwContextMenu, type CwContextMenuItem } from '../../components/CwContextMenu'
import type { AttachmentPreviewContextMenuEvent } from '../../components/CwAttachmentPreview/types'
import { buildImAttachmentPreviewItemContextMenuItems } from '@zengchaowu/shared/functions/ui/imAttachmentPreviewContextMenuMaterialize'
import { resolveChatAttachmentPreviewContextMenuSelect } from '@zengchaowu/shared/functions/ui/resolveChatAttachmentPreviewContextMenuSelect'
import { resolveChatAttachmentPreviewMenuActionFeedback } from '@zengchaowu/shared/functions/ui/resolveChatAttachmentPreviewMenuActionFeedback'
import { resolveAttachmentPreviewContextMenuEvent } from '@zengchaowu/shared/functions/ui/resolveAttachmentPreviewContextMenuEvent'
import { showMessage } from '../../utils/appMessage'
import { download } from './download/index'
import { chatDownloadByUrl } from './download/chatDownloadByUrl'
import { downloadChatInlineAttachmentWithProgress } from './download/chatInlineAttachmentDownload'
import { chatAttachmentPreviewMenuHostDeps } from './chatAttachmentPreviewMenuHostDeps'
import { readChatInlineAttachmentRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/chatInlineAttachmentRuntimeConfig'

export function buildChatAttachmentPreviewContextMenuItems(
  ctx: AttachmentPreviewContextMenuEvent,
): CwContextMenuItem[] {
  const imageSource = resolveAttachmentPreviewActionSource(ctx.item)
  const downloadSource = resolveAttachmentGalleryDownloadSource(ctx.item)
  return buildImAttachmentPreviewItemContextMenuItems(
    !!imageSource,
    !!downloadSource,
  ) as CwContextMenuItem[]
}

export async function handleChatAttachmentPreviewContextMenuSelect(
  key: string,
  payload: AttachmentPreviewContextMenuEvent,
  options?: {
    chatMessageId?: string
    inlineAttachmentList?: ChatInlineAttachmentListItem[]
  },
): Promise<{ action: 'copy' | 'download'; ok: boolean } | null> {
  const imageSource = resolveAttachmentPreviewActionSource(payload.item)
  const downloadSource = resolveAttachmentGalleryDownloadSource(payload.item)
  return resolveChatAttachmentPreviewContextMenuSelect(key, {
    imageSource: imageSource
      ? { src: imageSource.src, filename: imageSource.filename }
      : null,
    downloadSource,
    attachmentPreviewMenuDeps: chatAttachmentPreviewMenuHostDeps,
    downloadByUrl: chatDownloadByUrl,
    downloadLocal: (opts) => download(opts),
    downloadInlineAttachment: downloadChatInlineAttachmentWithProgress,
    contextMenuEvent: resolveAttachmentPreviewContextMenuEvent(payload),
    chatMessageId: options?.chatMessageId,
    sourceIndex: resolveAttachmentGallerySourceIndex(payload.item),
    inlineAttachmentList: options?.inlineAttachmentList,
  })
}

/** 附件全屏预览右键：弹出复制/下载菜单 */
export function openChatAttachmentPreviewContextMenu(
  event: AttachmentPreviewContextMenuEvent,
  options?: {
    chatMessageId?: string
    inlineAttachmentList?: ChatInlineAttachmentListItem[]
  },
): void {
  const items = buildChatAttachmentPreviewContextMenuItems(event)
  showCwContextMenu({
    x: event.clientX,
    y: event.clientY,
    items,
    appearance: readChatInlineAttachmentRuntimeConfig().contextMenuAppearance ?? 'glass-frosted',
    onSelect: async (key) => {
      const result = await handleChatAttachmentPreviewContextMenuSelect(key, event, options)
      if (!result) return
      const feedback = resolveChatAttachmentPreviewMenuActionFeedback(result)
      if (feedback) showMessage(feedback.message, feedback.tone)
    },
  })
}