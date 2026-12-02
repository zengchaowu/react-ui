import { showCwAttachmentPreview } from '../CwAttachmentPreview/showCwAttachmentPreview'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'

/** 助手回复 / 附件条点图：打开全屏预览 */
export function openAiChatAttachmentPreview(
  payload: CwChatAttachmentPreviewOpenPayload,
): void {
  const items = payload.items ?? []
  if (items.length === 0) return
  showCwAttachmentPreview({
    items: items.map((item, index) => ({
      key: item.key,
      kind: 'image' as const,
      src: typeof item.src === 'string' ? item.src : '',
      sourceIndex: index,
    })),
    initialIndex: payload.initialIndex ?? 0,
  })
}