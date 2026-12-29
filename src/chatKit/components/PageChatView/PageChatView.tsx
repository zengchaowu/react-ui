import { useEffect, type ReactNode } from 'react'
import { imChatClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { escapeHtml } from '@zengchaowu/shared/functions/string/htmlEscape'
import CwSplit from '../../../components/CwSplit/CwSplit'
import CwStackShell from '../../../components/CwStackShell/CwStackShell'
import CwChatViewConversationListSlot from '../../../components/CwChatViewConversationListSlot/CwChatViewConversationListSlot'
import CwChatMessageColumn from '../../../components/CwChatMessageColumn/CwChatMessageColumn'
import CwChatViewMobileMessageColumn from '../../../components/CwChatViewMobileMessageColumn/CwChatViewMobileMessageColumn'
import type { CwChatChoicePickPayload } from '../../../components/CwChatMessageCell/types'
import PageChatConversationManageView from '../../../components/PageChatConversationManageView/PageChatConversationManageView'
import BsChatImCallOverlay from '../../../components/BsChatImCallOverlay/BsChatImCallOverlay'
import BsChatImRemoteAssistOverlay from '../../../components/BsChatImRemoteAssistOverlay/BsChatImRemoteAssistOverlay'
import { useChatViewCallToolbarActions } from '../../hooks/chatView/useChatViewCallToolbarActions'
import { setRemoteAssistLocalUserId } from '../../hooks/imCall/useImRemoteAssistSession'
import { openChatKnowledgeSourcePreview } from '../../lib/openChatKnowledgeSourcePreview'
import type { ChatPageActions, ChatPageState } from './types'

export interface PageChatViewProps {
  /** 页面状态聚合（宿主用 memo / 普通对象传入） */
  state: ChatPageState
  /** 页面动作聚合（宿主注入路由 / hooks 能力） */
  actions: ChatPageActions
  /** 会话列表导航栏右侧扩展（如壳更新按钮），等价 Vue `conversationListNavExtra` 插槽 */
  conversationListNavExtra?: ReactNode
}

/**
 * 聊天页：宽屏会话列表 + 消息列分栏，窄屏用两层栈壳切换列表 / 会话详情 / 会话管理。
 * 对应 vue-ui `PageChatView`，只做组装，状态与动作全部由宿主注入。
 */
export default function PageChatView({
  state,
  actions,
  conversationListNavExtra,
}: PageChatViewProps) {
  /**
   * 消息列只接受「必定返回字符串」的 label resolver；
   * 宿主的 resolver 允许返回 undefined（由消息列内部兜底），这里仅做类型收敛。
   */
  const mentionLabelResolver = state.chatMentionLabelResolver as
    | ((userId: string) => string)
    | undefined

  const { onComposerToolbarTap } = useChatViewCallToolbarActions({
    getCurrentConversation: () => state.currentConversation,
    handleMessageInputToolbarAction: actions.handleMessageInputToolbarAction,
  })

  /**
   * `im.choice` 卡片点选：以当前用户身份发一条**引用回复**卡片消息的文本。
   * 群里可能多 agent / 多人，必须带上 reply_to 才能明确是回到哪条提问；
   * 复用输入框提交链路，乐观插入 / 失败重试与手输一致。
   */
  const handleChoicePick = (payload: CwChatChoicePickPayload): void => {
    const text = String(payload?.text ?? '').trim()
    if (!text) return
    void actions.handleMessageInputSubmit({
      html: `<p>${escapeHtml(text)}</p>`,
      files: [],
      replyToMessageId: String(payload.message.id),
    })
  }

  useEffect(() => {
    if (state.myUserId) setRemoteAssistLocalUserId(state.myUserId)
  }, [state.myUserId])

  function renderConversationList(variant: 'desktop' | 'mobile'): ReactNode {
    return (
      <CwChatViewConversationListSlot
        ref={actions.setConversationListPanelRef}
        variant={variant}
        newPeerUserIdInput={state.newPeerUserIdInput}
        newConvSubmitting={state.newConvSubmitting}
        newConvInlinePanel={state.newConvInlinePanel}
        newConvPopupPlugins={state.newConvPopupPlugins}
        filteredConversations={state.filteredConversations}
        listLoading={state.listLoading}
        activeId={state.activeId}
        onNewPeerUserIdInputChange={actions.updateNewPeerUserIdInput}
        navBarExtraSlot={conversationListNavExtra}
        onNewConvPopupVisible={actions.onNewConvPopupVisibleChange}
        onOpenAgentSelect={actions.openAgentSelectDialog}
        onOpenNewByPeerInputDialog={actions.openNewConversationByPeerInputDialog}
        onOpenMemberPickerDialog={actions.createAndOpenMemberPickerConversation}
        onCloseInlinePanel={actions.closeInlineNewConversationPanel}
        onSubmitPeerInputInline={actions.createAndOpenConversationByPeerInput}
        onListContextmenu={actions.onConversationListContextMenu}
        onConversationSwipeAction={({ key, conversation }) =>
          actions.onConversationSwipeRowAction(key, conversation)
        }
        onSelectConversation={actions.onSelectConversation}
      />
    )
  }

  function renderDesktopMessageColumn(): ReactNode {
    return (
      <CwChatMessageColumn
        ref={actions.setDesktopMessageColumnRef}
        focusComposerNonce={state.composerFocusNonce}
        messages={state.displayMessages}
        loading={state.messagesLoading}
        conversation={state.currentConversation}
        showConversationManage
        mentionLabelResolver={mentionLabelResolver}
        mentionProfileResolver={state.chatMentionProfileResolver}
        transferProfileResolver={state.chatTransferProfileResolver}
        mediaBubbleMaxSide={state.chatMediaBubbleMaxSide}
        composerDisabled={state.isMessageInputDisabled}
        mentionItems={state.messageInputMentionItems}
        activeAiStreamRunId={state.activeAiStreamRunId}
        outboundHoldActive={state.outboundHoldActive}
        replyPreview={state.replyingPreview}
        messagesHasOlder={state.messagesHasOlder}
        messagesLoadingOlder={state.messagesLoadingOlder}
        onLoadOlder={actions.onLoadOlder}
        messagesBackgroundLayerStyle={state.messagesBackgroundLayerStyle}
        onScroll={actions.onMessagesViewportScroll}
        onCancelReply={actions.clearReply}
        onListContextMenu={actions.onChatMessageListContextMenu}
        onListLongPress={actions.onChatMessageListLongPress}
        onPeerAvatarClick={actions.openPeerProfileDialog}
        onMentionProfileClick={actions.openMentionProfileDialog}
        onRetryAgentProxy={actions.onRetryAgentProxy}
        onRetryOutbound={actions.onRetryOutbound}
        onChoicePick={handleChoicePick}
        onAttachmentPreviewOpen={actions.onChatAttachmentPreviewOpen}
        onInlineAttachmentsOpen={actions.openMessageInlineAttachmentsDialog}
        onForwardBundleOpen={actions.openForwardBundleDetailDialog}
        onKnowledgeSourceClick={openChatKnowledgeSourcePreview}
        onMessageClick={actions.onChatMessageClick}
        onMarkdownCodeBlockCopy={actions.onMarkdownCodeBlockCopy}
        onMarkdownImageContextMenu={actions.onMarkdownImageContextMenu}
        onSubmit={actions.handleMessageInputSubmit}
        onToolbarTap={onComposerToolbarTap}
        onToolbarFilesPicked={actions.onComposerToolbarFilesPicked}
        onStickerPick={actions.handleStickerPick}
        stickerPacks={state.stickerPacks}
        onExpressionPanelOpen={actions.ensureStickerPacksLoaded}
        onConversationManage={actions.handleOpenConversationManage}
        onStopAiReply={actions.onStopActiveAiReply}
      />
    )
  }

  function renderMobileMessageColumn(): ReactNode {
    return (
      <CwChatViewMobileMessageColumn
        ref={actions.setMobileMessageColumnRef}
        onSendVoiceMessage={actions.handleSendVoiceMessage}
        focusComposerNonce={state.composerFocusNonce}
        currentConversation={state.currentConversation}
        displayMessages={state.displayMessages}
        loading={state.messagesLoading}
        iconChevronLeft={state.iconChevronLeft}
        chatHeaderClass={imChatClass.chatHeader}
        chatMessagesClass={imChatClass.chatMessages}
        chatMessagesContentClass={imChatClass.chatMessagesContent}
        chatAreaClass={imChatClass.chatArea}
        mentionLabelResolver={mentionLabelResolver}
        mentionProfileResolver={state.chatMentionProfileResolver}
        transferProfileResolver={state.chatTransferProfileResolver}
        mediaBubbleMaxSide={state.chatMediaBubbleMaxSide}
        isMessageInputDisabled={state.isMessageInputDisabled}
        messageInputMentionItems={state.messageInputMentionItems}
        activeAiStreamRunId={state.activeAiStreamRunId}
        outboundHoldActive={state.outboundHoldActive}
        replyPreview={state.replyingPreview}
        messagesHasOlder={state.messagesHasOlder}
        messagesLoadingOlder={state.messagesLoadingOlder}
        onLoadOlder={actions.onLoadOlder}
        messagesBackgroundLayerStyle={state.messagesBackgroundLayerStyle}
        onMobileBack={actions.mobileBackToList}
        onCancelReply={actions.clearReply}
        onScroll={actions.onMessagesViewportScroll}
        onListContextmenu={actions.onChatMessageListContextMenu}
        onListLongpress={actions.onChatMessageListLongPress}
        onMultiSelectBatchAction={actions.onMultiSelectBatchAction}
        onPeerAvatarClick={actions.openPeerProfileDialog}
        onMentionProfileClick={actions.openMentionProfileDialog}
        onRetryAgentProxy={actions.onRetryAgentProxy}
        onRetryOutbound={actions.onRetryOutbound}
        onChoicePick={handleChoicePick}
        onAttachmentPreviewOpen={actions.onChatAttachmentPreviewOpen}
        onInlineAttachmentsOpen={actions.openMessageInlineAttachmentsDialog}
        onForwardBundleOpen={actions.openForwardBundleDetailDialog}
        onKnowledgeSourceClick={openChatKnowledgeSourcePreview}
        onMessageClick={actions.onChatMessageClick}
        onMarkdownCodeBlockCopy={actions.onMarkdownCodeBlockCopy}
        onMarkdownImageContextMenu={actions.onMarkdownImageContextMenu}
        onSubmit={actions.handleMessageInputSubmit}
        onToolbarTap={onComposerToolbarTap}
        onToolbarFilesPicked={actions.onComposerToolbarFilesPicked}
        onStickerPick={actions.handleStickerPick}
        stickerPacks={state.stickerPacks}
        onExpressionPanelOpen={actions.ensureStickerPacksLoaded}
        onConversationManage={actions.handleOpenConversationManage}
        onStopAiReply={actions.onStopActiveAiReply}
      />
    )
  }

  function renderConversationManageView(): ReactNode {
    if (!state.currentConversation) return null
    return (
      <PageChatConversationManageView
        conversationId={state.currentConversation.id}
        title={state.currentConversation.name}
        myUserId={state.myUserId}
        historyContext={state.activeConversationHistoryContext}
        onBack={actions.mobileBackFromManage}
        onUpdated={actions.onConversationManageUpdated}
        onMessagesCleared={actions.onConversationMessagesCleared}
        onConversationGone={actions.onConversationGone}
        onPrefsChanged={actions.onConversationManagePrefsChanged}
        onOpenConversationHistory={actions.openActiveConversationHistory}
      />
    )
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <div className={imChatClass.root}>
          {state.isBelowMd ? (
            <CwStackShell
              stack={state.mobileChatStack}
              listSlot={renderConversationList('mobile')}
              detailSlot={
                <CwStackShell
                  stack={state.mobileMessageStackLayer}
                  listSlot={renderMobileMessageColumn()}
                  detailSlot={renderConversationManageView()}
                />
              }
            />
          ) : (
            <CwSplit
              direction="horizontal"
              className="flex-1 min-h-0 min-w-0"
              firstSize={state.conversationPanelSize}
              firstMinSize="15rem"
              firstMaxSize="32.5rem"
              secondMinSize="17.5rem"
              dividerHitPx={5}
              onFirstSizeChange={(size) => actions.updateConversationPanelSize(String(size))}
              firstSlot={renderConversationList('desktop')}
              secondSlot={renderDesktopMessageColumn()}
            />
          )}
        </div>
      </div>
      <BsChatImCallOverlay />
      <BsChatImRemoteAssistOverlay />
    </div>
  )
}