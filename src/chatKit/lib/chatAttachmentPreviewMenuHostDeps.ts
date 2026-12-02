import {
  resolveAttachmentPreviewDownloadUrl,
  suggestImageDownloadFilename,
} from '@zengchaowu/ui-shared/utils/attachmentPreviewActions'
import type { ChatAttachmentPreviewMenuActionHostDeps } from '@zengchaowu/shared/functions/im/executeChatAttachmentPreviewMenuAction'
import { copyChatMessageImageToClipboard } from '@zengchaowu/shared/functions/chat/lib/copyChatMessageImageToClipboard'
import { chatDownloadByUrl } from './download/chatDownloadByUrl'

export const chatAttachmentPreviewMenuHostDeps: ChatAttachmentPreviewMenuActionHostDeps = {
  copyImage: async (src, options) =>
    copyChatMessageImageToClipboard(
      src as unknown as Parameters<typeof copyChatMessageImageToClipboard>[0],
      options,
    ),
  downloadByUrl: chatDownloadByUrl,
  resolveDownloadUrl: resolveAttachmentPreviewDownloadUrl,
  suggestFilename: suggestImageDownloadFilename,
}