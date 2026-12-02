import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { chatDialogReadonlyMessageListScrollClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { openNestedForwardBundleFromMessage } from '../CwChatForwardBundleDetailDialog/openChatForwardBundleDetailDialog'
import CwChatReadonlyMessageBubbleList from '../CwChatReadonlyMessageBubbleList/CwChatReadonlyMessageBubbleList'
import type { CwChatDialogReadonlyMessagesBodyProps } from './types'

/** 弹窗内的只读消息体：固定 flex 布局 + 合并转发卡片可继续下钻 */
export default function CwChatDialogReadonlyMessagesBody({
  messages,
  mentionLabelResolver,
  peerAvatarFallbackSrc = CHAT_DEFAULT_AVATAR_SRC,
  mediaBubbleMaxSide = 280,
  onAttachmentPreviewOpen,
  onInlineAttachmentsOpen,
  onMarkdownCodeBlockCopy,
  listClass,
  layoutLikeForwardBundle,
  actions,
}: CwChatDialogReadonlyMessagesBodyProps) {
  function onForwardBundleOpen(m: ChatMessage) {
    openNestedForwardBundleFromMessage(m, {
      mentionLabelResolver,
      peerAvatarFallbackSrc,
      mediaBubbleMaxSide,
      onAttachmentPreviewOpen,
      onInlineAttachmentsOpen,
      onMarkdownCodeBlockCopy,
      actions,
    })
  }

  return (
    <div className="flex min-h-0 min-w-0 w-full max-w-full flex-1 flex-col">
      <CwChatReadonlyMessageBubbleList
        messages={messages}
        mentionLabelResolver={mentionLabelResolver}
        peerAvatarFallbackSrc={peerAvatarFallbackSrc}
        mediaBubbleMaxSide={mediaBubbleMaxSide}
        listClass={listClass ?? chatDialogReadonlyMessageListScrollClass}
        onAttachmentPreviewOpen={onAttachmentPreviewOpen}
        onInlineAttachmentsOpen={onInlineAttachmentsOpen}
        onMarkdownCodeBlockCopy={onMarkdownCodeBlockCopy}
        layoutLikeForwardBundle={layoutLikeForwardBundle}
        onForwardBundleOpen={onForwardBundleOpen}
        actions={actions}
      />
    </div>
  )
}