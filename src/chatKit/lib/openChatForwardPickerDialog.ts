import { createElement } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import {
  chatDialogMobileContentClass,
  chatDialogSectionTitleClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { showDynamicDialog } from '../../components/CwDynamicDialog/showDynamicDialog'
import ChatForwardConversationPickerDialog from '../../components/CwChatForwardConversationPickerDialog/CwChatForwardConversationPickerDialog'
import { useCommonChatShellText } from '../../i18n/domains/commonChatShell'

export interface ChatForwardPickerOptions {
  conversations: ChatConversation[]
  excludeConversationId?: string | null
  onConfirm: (conversationIds: string[]) => void
}

/** 站点注入：打开转发选人弹层（弹层 UI 由站点提供） */
export type OpenChatForwardPicker = (options: ChatForwardPickerOptions) => void

/** 弹窗标题（在组件内取文案，才能随语言切换更新） */
function ChatForwardPickerDialogHeader() {
  const t = useCommonChatShellText()
  return createElement(
    'div',
    { className: chatDialogSectionTitleClass },
    t('commonChatShell.forwardPicker.title'),
  )
}

/** 打开转发目标会话选择弹层（对应 Vue `openChatForwardPickerDialog`） */
export function openChatForwardPickerDialog(options: ChatForwardPickerOptions) {
  let closeDialog: () => void = () => {}
  const dialog = showDynamicDialog({
    component: createElement(ChatForwardConversationPickerDialog, {
      conversations: options.conversations,
      excludeConversationId: options.excludeConversationId,
      close: () => closeDialog(),
      onConfirm: (ids: string[]) => {
        options.onConfirm(ids)
      },
    }),
    config: {
      content: { class: chatDialogMobileContentClass },
      header: createElement(ChatForwardPickerDialogHeader),
      bodyPadding: false,
    },
  })
  closeDialog = () => dialog.close()
}