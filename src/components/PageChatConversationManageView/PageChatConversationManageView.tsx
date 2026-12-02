import BsConversationManageSheet from '../BsConversationManageSheet/BsConversationManageSheet'
import type { PageChatConversationManageViewProps } from './types'

/**
 * 会话设置页：移动端二级页骨架 + 会话基本信息 / 成员 / 设置项。
 *
 * 等价 Vue `PageChatConversationManageView`：整块设置能力由 `BsConversationManageSheet`
 * 承担（成员网格、名称编辑、聊天背景、退出 / 删除等），本组件只做移动端全页装配。
 */
export default function PageChatConversationManageView({
  conversationId,
  title,
  myUserId,
  historyContext,
  onBack,
  onUpdated,
  onMessagesCleared,
  onConversationGone,
  onPrefsChanged,
  onOpenConversationHistory,
  onOpenMemberProfile,
}: PageChatConversationManageViewProps) {
  return (
    <BsConversationManageSheet
      mobilePageNav
      conversationId={conversationId}
      title={title}
      myUserId={myUserId}
      historyContext={historyContext}
      onBack={onBack}
      onUpdated={onUpdated}
      onMessagesCleared={onMessagesCleared}
      onConversationGone={onConversationGone}
      onPrefsChanged={onPrefsChanged}
      onClose={onBack}
      onOpenConversationHistory={onOpenConversationHistory}
      onOpenMemberProfile={onOpenMemberProfile}
    />
  )
}