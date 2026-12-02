import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMentionLabelResolver } from '@zengchaowu/shared/functions/im/imQuotePreview'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageMarkdownCodeBlockCopyPayload } from '../../../components/CwChatMessageCell/types'
import { showCwAttachmentPreview } from '../../../components/CwAttachmentPreview/showCwAttachmentPreview'
import { openChatAttachmentPreviewContextMenu } from '../../lib/chatAttachmentPreviewMenu'
import { copyTextWithChatFeedback } from '../../lib/copyTextWithChatFeedback'
import { openChatMessageInlineAttachmentsDialog } from '../../lib/openChatMessageInlineAttachmentsDialog'
import { chatReadonlyMessageActions } from '../../lib/chatReadonlyMessageActions'
import { openChatForwardBundleDetailDialog } from '../../../components/CwChatForwardBundleDetailDialog/openChatForwardBundleDetailDialog'

export interface UseChatViewMessageAttachmentPreviewOptions {
  /** 图片预览即将打开（保存 scroll、关闭其它浮层等） */
  onChatAttachmentPreviewWillOpen?: () => void
  /** 图片预览关闭动画结束后 */
  onChatAttachmentPreviewDidClose?: () => void
  resolveMentionLabel?: ImMentionLabelResolver
}

/**
 * 消息附件相关的命令式能力：全屏图片预览、markdown 代码块复制、内联附件弹窗、合并转发详情。
 * 对应 Vue `useChatViewMessageAttachmentPreview`。
 */
export function useChatViewMessageAttachmentPreview(
  options: UseChatViewMessageAttachmentPreviewOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const activeCloseRef = useRef<(() => void) | null>(null)

  const onChatAttachmentPreviewOpen = useCallback(
    (payload: CwChatAttachmentPreviewOpenPayload) => {
      activeCloseRef.current?.()
      activeCloseRef.current = null

      const initial = payload.initialIndex ?? 0
      const chatMessageId = payload.chatMessageId?.trim() || undefined

      optionsRef.current.onChatAttachmentPreviewWillOpen?.()

      const { close } = showCwAttachmentPreview({
        items: payload.items.map((item, index) => ({
          key: item.key,
          kind: 'image' as const,
          src: typeof item.src === 'string' ? item.src : '',
          sourceIndex: index,
        })),
        initialIndex: initial,
        onContextMenu: (event) => {
          openChatAttachmentPreviewContextMenu(event, { chatMessageId })
        },
        onClose: () => {
          activeCloseRef.current = null
          optionsRef.current.onChatAttachmentPreviewDidClose?.()
        },
      })
      activeCloseRef.current = close
    },
    [],
  )

  const onMarkdownCodeBlockCopy = useCallback(
    async (payload: CwChatMessageMarkdownCodeBlockCopyPayload) => {
      await copyTextWithChatFeedback(String(payload?.code ?? ''))
    },
    [],
  )

  const openMessageInlineAttachmentsDialog = useCallback((m: ChatMessage) => {
    openChatMessageInlineAttachmentsDialog(m)
  }, [])

  const openForwardBundleDetailDialog = useCallback((m: ChatMessage) => {
    const items = m.forwardBundle
    if (!items?.length) return
    openChatForwardBundleDetailDialog({
      items,
      mentionLabelResolver: optionsRef.current.resolveMentionLabel,
      onAttachmentPreviewOpen: onChatAttachmentPreviewOpen,
      onInlineAttachmentsOpen: openMessageInlineAttachmentsDialog,
      onMarkdownCodeBlockCopy,
      actions: chatReadonlyMessageActions,
    })
  }, [
    onChatAttachmentPreviewOpen,
    onMarkdownCodeBlockCopy,
    openMessageInlineAttachmentsDialog,
  ])

  return {
    onChatAttachmentPreviewOpen,
    onMarkdownCodeBlockCopy,
    openMessageInlineAttachmentsDialog,
    openForwardBundleDetailDialog,
  }
}