import type { MouseEvent, ReactNode } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import type { CwPopupInstance } from '../CwPopup/types'

export interface CwChatViewConversationListSlotProps {
  variant: 'desktop' | 'mobile'
  newConvSubmitting: boolean
  newConvInlinePanel: null | 'by-peer-input'
  newConvPopupPlugins: unknown[]
  filteredConversations: ChatConversation[]
  listLoading?: boolean
  activeId: string | null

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
export interface CwChatViewConversationListSlotHandle {
  /** 新建会话浮层实例（父级用于手动开关/定位） */
  readonly newConvPopupRef: CwPopupInstance | null
}