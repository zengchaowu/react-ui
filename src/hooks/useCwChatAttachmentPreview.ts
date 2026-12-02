import { useCallback } from 'react'
import { showCwAttachmentPreview } from '../components/CwAttachmentPreview/showCwAttachmentPreview'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'

/** 聊天气泡点图：打开全屏附件预览 */
export function useCwChatAttachmentPreview() {
  const onChatAttachmentPreviewOpen = useCallback(
    (payload: CwChatAttachmentPreviewOpenPayload) => {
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
    },
    [],
  )

  return {
    onChatAttachmentPreviewOpen,
  }
}