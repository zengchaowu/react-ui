import type { MouseEvent, ReactNode } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import type { CwPopupInstance } from '../CwPopup/types'

export interface CwChatViewConversationListPanelProps {
  conversationListClass: string
  conversationListContentClass: string
  newConvSubmitting: boolean
  newConvInlinePanel: null | 'by-peer-input'
  newConvPopupPlugins: unknown[]
  filteredConversations: ChatConversation[]
  /** 会话列表首次/空列表同步中 */
  listLoading?: boolean
  activeId: string | null
  /** 桌面端高亮当前会话；移动端列表不显示选中态（新建会话入口与桌面一致在顶栏） */
  showActiveSelection: boolean
  /** 移动端：NavBar 背景延伸至状态栏（与消息顶栏一致） */
  extendNavBarUnderStatusBar?: boolean
  /** 移动端：左滑会话行展示与右键菜单一致的操作 */
  enableConversationSwipeActions?: boolean

  /** 等价 Vue `v-model:newPeerUserIdInput` */
  newPeerUserIdInput: string
  /** 等价 Vue `v-model:newPeerUserIdInput` */
  onNewPeerUserIdInputChange?: (value: string) => void

  /** 等价 Vue 具名插槽 `nav-bar-extra` */
  navBarExtraSlot?: ReactNode

  /** 等价 Vue `@new-conv-popup-visible` */
  onNewConvPopupVisible?: (visible: boolean) => void
  /** 等价 Vue `@open-agent-select` */
  onOpenAgentSelect?: () => void
  /** 等价 Vue `@open-new-by-peer-input-dialog` */
  onOpenNewByPeerInputDialog?: () => void
  /** 等价 Vue `@open-member-picker-dialog` */
  onOpenMemberPickerDialog?: () => void
  /** 等价 Vue `@close-inline-panel` */
  onCloseInlinePanel?: () => void
  /** 等价 Vue `@submit-peer-input-inline` */
  onSubmitPeerInputInline?: () => void
  /** 等价 Vue `@list-contextmenu` */
  onListContextmenu?: (event: MouseEvent) => void
  /** 等价 Vue `@select-conversation` */
  onSelectConversation?: (conversation: ChatConversation) => void
  /** 等价 Vue `@conversation-swipe-action` */
  onConversationSwipeAction?: (payload: {
    key: string
    conversation: ChatConversation
  }) => void
}

/** 等价 Vue `defineExpose` 暴露的实例 API */
export interface CwChatViewConversationListPanelHandle {
  /** 新建会话浮层实例（父级用于手动开关/定位） */
  readonly newConvPopupRef: CwPopupInstance | null
}