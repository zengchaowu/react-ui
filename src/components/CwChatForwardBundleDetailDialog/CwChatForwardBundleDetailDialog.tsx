import { useMemo } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { attachQuotePreviewsToMessages } from '@zengchaowu/shared/functions/im/imQuotePreview'
import { forwardBundleItemToChatMessage } from '@zengchaowu/shared/functions/im/forwardBundleItemToChatMessage'
import CwChatDialogReadonlyMessagesBody from '../CwChatDialogReadonlyMessagesBody/CwChatDialogReadonlyMessagesBody'
import type { CwChatForwardBundleDetailDialogProps } from './types'

/** 合并转发详情：把 bundle 快照转成只读消息列 */
export default function CwChatForwardBundleDetailDialog({
  items,
  mentionLabelResolver,
  peerAvatarFallbackSrc = CHAT_DEFAULT_AVATAR_SRC,
  mediaBubbleMaxSide = 280,
  onAttachmentPreviewOpen,
  onInlineAttachmentsOpen,
  onMarkdownCodeBlockCopy,
  actions,
}: CwChatForwardBundleDetailDialogProps) {
  const chatMessages = useMemo(() => {
    const rows = items.map((item, index) =>
      forwardBundleItemToChatMessage(item, index, mentionLabelResolver),
    )
    return attachQuotePreviewsToMessages(rows, mentionLabelResolver) as ChatMessage[]
  }, [items, mentionLabelResolver])

  return (
    <CwChatDialogReadonlyMessagesBody
      messages={chatMessages}
      mentionLabelResolver={mentionLabelResolver}
      peerAvatarFallbackSrc={peerAvatarFallbackSrc}
      mediaBubbleMaxSide={mediaBubbleMaxSide}
      onAttachmentPreviewOpen={onAttachmentPreviewOpen}
      onInlineAttachmentsOpen={onInlineAttachmentsOpen}
      onMarkdownCodeBlockCopy={onMarkdownCodeBlockCopy}
      actions={actions}
    />
  )
}