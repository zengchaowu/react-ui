import { forwardRef, useImperativeHandle, useRef } from 'react'
import { imChatClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import CwChatViewConversationListPanel from '../CwChatViewConversationListPanel/CwChatViewConversationListPanel'
import type { CwChatViewConversationListPanelHandle } from '../CwChatViewConversationListPanel/types'
import { useChatLayoutViewport } from '../../chatKit/hooks/chatLayout/useChatLayoutViewport'
import type {
  CwChatViewConversationListSlotHandle,
  CwChatViewConversationListSlotProps,
} from './types'

/** 会话列表插槽壳：把桌面/移动端差异折叠成面板参数 */
const CwChatViewConversationListSlot = forwardRef<
  CwChatViewConversationListSlotHandle,
  CwChatViewConversationListSlotProps
>(function CwChatViewConversationListSlot(
  {
    variant,
    newConvSubmitting,
    newConvInlinePanel,
    newConvPopupPlugins,
    filteredConversations,
    listLoading,
    activeId,
    newPeerUserIdInput,
    onNewPeerUserIdInputChange,
    navBarExtraSlot,
    onNewConvPopupVisible,
    onOpenAgentSelect,
    onOpenNewByPeerInputDialog,
    onOpenMemberPickerDialog,
    onCloseInlinePanel,
    onSubmitPeerInputInline,
    onListContextmenu,
    onSelectConversation,
    onConversationSwipeAction,
  },
  ref,
) {
  const panelRef = useRef<CwChatViewConversationListPanelHandle | null>(null)
  const { isMobileTouchInteraction } = useChatLayoutViewport()

  useImperativeHandle(
    ref,
    () => ({
      get newConvPopupRef() {
        return panelRef.current?.newConvPopupRef ?? null
      },
    }),
    [],
  )

  return (
    <div className={imChatClass.shellListSlot}>
      <CwChatViewConversationListPanel
        ref={panelRef}
        newPeerUserIdInput={newPeerUserIdInput}
        onNewPeerUserIdInputChange={onNewPeerUserIdInputChange}
        conversationListClass={imChatClass.conversationList}
        conversationListContentClass={imChatClass.conversationListContent}
        newConvSubmitting={newConvSubmitting}
        newConvInlinePanel={newConvInlinePanel}
        newConvPopupPlugins={newConvPopupPlugins}
        filteredConversations={filteredConversations}
        listLoading={listLoading}
        activeId={activeId}
        showActiveSelection={variant === 'desktop'}
        extendNavBarUnderStatusBar={variant === 'mobile'}
        enableConversationSwipeActions={isMobileTouchInteraction}
        navBarExtraSlot={navBarExtraSlot}
        onNewConvPopupVisible={(visible) => onNewConvPopupVisible?.(visible)}
        onOpenAgentSelect={() => onOpenAgentSelect?.()}
        onOpenNewByPeerInputDialog={() => onOpenNewByPeerInputDialog?.()}
        onOpenMemberPickerDialog={() => onOpenMemberPickerDialog?.()}
        onCloseInlinePanel={() => onCloseInlinePanel?.()}
        onSubmitPeerInputInline={() => onSubmitPeerInputInline?.()}
        onListContextmenu={(event) => onListContextmenu?.(event)}
        onSelectConversation={(conversation) => onSelectConversation?.(conversation)}
        onConversationSwipeAction={(payload) => onConversationSwipeAction?.(payload)}
      />
    </div>
  )
})

export default CwChatViewConversationListSlot