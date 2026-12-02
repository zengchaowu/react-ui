import { createElement } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { MESSAGE_ATTACHMENT_DIALOG_CONTENT_CLASS } from '@zengchaowu/shared/functions/chat/lib/messageAttachmentGridConfig'
import { chatDialogSectionTitleClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { showDynamicDialog } from '../../components/CwDynamicDialog/showDynamicDialog'
import ChatMessageInlineAttachmentsReadonlyDialog from '../../components/CwChatMessageInlineAttachmentsReadonlyDialog/CwChatMessageInlineAttachmentsReadonlyDialog'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'

/** 弹窗标题（在组件内取文案，才能随语言切换更新） */
function ChatInlineAttachmentsDialogHeader() {
  const t = useCommonChatKitText()
  return createElement(
    'div',
    { className: chatDialogSectionTitleClass },
    t('commonChatKit.inlineAttachments.title'),
  )
}

/** 打开消息内联附件的只读弹窗；无附件时不弹（对应 Vue `openChatMessageInlineAttachmentsDialog`）。 */
export function openChatMessageInlineAttachmentsDialog(m: ChatMessage): void {
  const list = m.inlineAttachments
  if (!list || list.length === 0) return
  showDynamicDialog({
    component: createElement(ChatMessageInlineAttachmentsReadonlyDialog, {
      items: list,
      chatMessageId: String(m.id),
    }),
    config: {
      content: { class: MESSAGE_ATTACHMENT_DIALOG_CONTENT_CLASS },
      header: createElement(ChatInlineAttachmentsDialogHeader),
    },
  })
}