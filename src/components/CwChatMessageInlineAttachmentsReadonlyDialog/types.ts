import type { ChatInlineAttachmentListItem } from '@zengchaowu/shared/types/im-chat'

export interface CwChatMessageInlineAttachmentsReadonlyDialogProps {
  items: ChatInlineAttachmentListItem[]
  /** 关联消息 id，用于下载进度与完成 Toast */
  chatMessageId: string
}