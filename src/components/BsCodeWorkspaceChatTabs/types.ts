import type { WorkCodeRepoConversation } from '@zengchaowu/shared/types/work-code-repo'

/** BsCodeWorkspaceChatTabs 对外契约：项目内对话标签条 + 历史会话菜单。 */
export interface BsCodeWorkspaceChatTabsProps {
  /** 已打开的对话标签 id */
  openTabIds: string[]
  /** 当前激活标签 id */
  activeTabId: string | null
  /** 标签标题解析 */
  tabTitle: (conversationId: string) => string
  /** 历史会话候选 */
  conversations: WorkCodeRepoConversation[]
  /** 归一化 conversationId → 正在 AI 响应 */
  aiReplyingByConversationId?: Record<string, true>
  /** 等价 Vue `@select` */
  onSelect?: (conversationId: string) => void
  /** 等价 Vue `@close` */
  onClose?: (conversationId: string) => void
  /** 等价 Vue `@close-others` */
  onCloseOthers?: (conversationId: string) => void
  /** 等价 Vue `@close-to-the-right` */
  onCloseToTheRight?: (conversationId: string) => void
  /** 等价 Vue `@close-all` */
  onCloseAll?: () => void
  /** 等价 Vue `@create` */
  onCreate?: () => void
  /** 等价 Vue `@open-history-item` */
  onOpenHistoryItem?: (conversationId: string) => void
  /** 等价 Vue `@open-history`（历史菜单打开时触发） */
  onOpenHistory?: () => void
}