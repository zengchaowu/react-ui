import { createElement } from 'react'
import {
  chatDialogConversationHistoryContentClass,
  chatDialogSectionTitleClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import CwChatConversationHistoryPanel from '../CwChatConversationHistoryPanel/CwChatConversationHistoryPanel'
import type { ChatConversationHistoryContext } from './types'
import { showMessage } from '../../utils/appMessage'
import { translateCwText } from '../../i18n'
// 引入域文件以注册 common 文案，translateCwText 才能取到
import '../../i18n/domains/common'

export type OpenChatConversationHistoryDialogOptions = ChatConversationHistoryContext

/** 命令式打开聊天记录弹窗（对应 Vue `openChatConversationHistoryDialog`） */
export function openChatConversationHistoryDialog(
  options: OpenChatConversationHistoryDialogOptions,
): void {
  if (!options.messages.length) {
    showMessage(translateCwText('common.conversationHistory.noMessages'), 'info')
    return
  }
  void showDynamicDialog({
    component: createElement(CwChatConversationHistoryPanel, {
      messages: options.messages,
      mentionItems: options.mentionItems,
      mentionLabelResolver: options.mentionLabelResolver,
      mediaBubbleMaxSide: options.mediaBubbleMaxSide,
      onAttachmentPreviewOpen: options.onAttachmentPreviewOpen,
      onInlineAttachmentsOpen: options.onInlineAttachmentsOpen,
      onMarkdownCodeBlockCopy: options.onMarkdownCodeBlockCopy,
      actions: options.actions,
    }),
    config: {
      content: { class: chatDialogConversationHistoryContentClass },
      header: createElement(
        'div',
        { className: chatDialogSectionTitleClass },
        translateCwText('common.conversationHistory.dialogTitle'),
      ),
      bodyPadding: false,
      bodyScroll: false,
    },
  })
}