import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import type { ConversationManageSheetPanesProps } from '../../chatKit/hooks/conversation/useConversationManageSheetPanes'

/**
 * 会话管理 Sheet props（与 Vue `BsConversationManageSheet` 的 props + emits 对齐）。
 * `onUpdated` / `onMessagesCleared` / `onConversationGone` / `onPrefsChanged` /
 * `onClose` / `onBack` / `onOpenConversationHistory` 对应 Vue 同名 emit。
 */
export interface BsConversationManageSheetProps
  extends ConversationManageSheetPanesProps {
  /** 对应 Vue `updated` */
  onUpdated?: () => void
  /** 对应 Vue `messagesCleared` */
  onMessagesCleared?: (conversationId: string) => void
  /** 对应 Vue `conversationGone` */
  onConversationGone?: (conversationId: string) => void
  /** 对应 Vue `prefsChanged` */
  onPrefsChanged?: () => void
  /** 对应 Vue `close` */
  onClose?: () => void
  /** 对应 Vue `back` */
  onBack?: () => void
  /** 对应 Vue `openConversationHistory` */
  onOpenConversationHistory?: () => void
  /**
   * 覆盖默认的成员资料弹层。Vue 侧固定调用 `openImPeerProfileDialog`，
   * React 侧同样内置该命令式弹层，仅需自定义时才注入本回调。
   */
  onOpenMemberProfile?: (member: ImConversationMemberProfile) => void
}