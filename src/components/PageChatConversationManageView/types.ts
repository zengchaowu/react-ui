import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import type { ChatConversationHistoryContext } from '../PageChatConversationHistoryView/types'

export interface PageChatConversationManageViewProps {
  /** 会话 id */
  conversationId: string
  /** 会话展示名 */
  title: string
  /** 当前登录用户 id（管理员 / 负责人判定） */
  myUserId: string | null
  /** 打开聊天记录弹层的入参 */
  historyContext: ChatConversationHistoryContext
  /** 等价 Vue `@back` */
  onBack?: () => void
  /** 等价 Vue `@updated` */
  onUpdated?: () => void
  /** 等价 Vue `@messagesCleared` */
  onMessagesCleared?: (conversationId: string) => void
  /** 等价 Vue `@conversationGone` */
  onConversationGone?: (conversationId: string) => void
  /** 等价 Vue `@prefsChanged` */
  onPrefsChanged?: () => void
  /** 等价 Vue `@openConversationHistory` */
  onOpenConversationHistory?: () => void
  /**
   * 打开成员资料（Vue 侧由 `openImPeerProfileDialog` 提供，React 侧由宿主注入）
   */
  onOpenMemberProfile?: (member: ImConversationMemberProfile) => void
}