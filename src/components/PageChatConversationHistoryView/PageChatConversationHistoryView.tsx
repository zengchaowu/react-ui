import CwChatMobileSubPage from '../CwChatMobileSubPage/CwChatMobileSubPage'
import CwChatConversationHistoryPanel from '../CwChatConversationHistoryPanel/CwChatConversationHistoryPanel'
import { chatConversationManagePageClass } from '@zengchaowu/shared/constants/chat/chatConversationManageCellGroupStyles'
import type { PageChatConversationHistoryViewProps } from './types'
import { useCommonText as useCwText } from '../../i18n/domains/common'

/** 移动端聊天记录页：二级页骨架 + 聊天记录面板 */
export default function PageChatConversationHistoryView({
  messages,
  mentionItems,
  mentionLabelResolver,
  mediaBubbleMaxSide,
  onAttachmentPreviewOpen,
  onInlineAttachmentsOpen,
  onMarkdownCodeBlockCopy,
  actions,
  onBack,
}: PageChatConversationHistoryViewProps) {
  const t = useCwText()

  return (
    <CwChatMobileSubPage
      title={t('common.conversationHistory.title')}
      pageClass={chatConversationManagePageClass}
      onBack={onBack}
    >
      <div className="flex h-full min-h-0 flex-col">
        <CwChatConversationHistoryPanel
          messages={messages}
          mentionItems={mentionItems}
          mentionLabelResolver={mentionLabelResolver}
          mediaBubbleMaxSide={mediaBubbleMaxSide}
          onAttachmentPreviewOpen={onAttachmentPreviewOpen}
          onInlineAttachmentsOpen={onInlineAttachmentsOpen}
          onMarkdownCodeBlockCopy={onMarkdownCodeBlockCopy}
          actions={actions}
        />
      </div>
    </CwChatMobileSubPage>
  )
}