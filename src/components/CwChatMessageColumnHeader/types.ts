import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'

export interface CwChatMessageColumnHeaderProps {
  mode: 'conversation' | 'custom' | 'none'
  conversation?: ChatConversation | null
  headerTitle?: string
  showHeaderBack?: boolean
  showConversationManage?: boolean
  messageSelectionActive?: boolean
  selectedMessageIds?: string[]
  totalMessagesCount?: number
  /** 顶栏是否使用聊天导航栏底色；workspace 等自带分栏底色的场景传 false */
  navbarBackground?: boolean
  /** 等价 Vue `@back` */
  onBack?: () => void
  /** 等价 Vue `@conversation-manage` */
  onConversationManage?: () => void
  /** 等价 Vue `@exit-selection` */
  onExitSelection?: () => void
  /** 等价 Vue `@toggle-select-all` */
  onToggleSelectAll?: () => void
}