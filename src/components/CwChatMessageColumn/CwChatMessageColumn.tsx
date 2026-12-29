import { forwardRef, useImperativeHandle } from 'react'
import type { Ref, RefObject } from 'react'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { CwSplit } from '../CwSplit'
import { imChatClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX } from '@zengchaowu/shared/functions/im/imMessageViewLayout'
import CwChatMessageColumnHeader from '../CwChatMessageColumnHeader/CwChatMessageColumnHeader'
import CwChatMessageListArea from '../CwChatMessageListArea/CwChatMessageListArea'
import type {
  CwChatMessageListAreaHandle,
  CwChatMessageListAreaProps,
} from '../CwChatMessageListArea/types'
import CwChatMessageComposerArea from '../CwChatMessageComposerArea/CwChatMessageComposerArea'
import type {
  CwChatMessageComposerAreaHandle,
  CwChatMessageComposerAreaProps,
} from '../CwChatMessageComposerArea/types'
import { useChatMessageColumnModel } from '../../chatKit/hooks/chatView/useChatMessageColumnModel'
import type {
  CwChatMessageColumnHandle,
  CwChatMessageColumnProps,
} from './types'

/**
 * 通用聊天列组件：顶栏 + 消息列表区 + 输入区（普通聊天、CodeWorkspace 等场景）。
 */
const CwChatMessageColumn = forwardRef<
  CwChatMessageColumnHandle,
  CwChatMessageColumnProps
>(function CwChatMessageColumn(
  {
    messages,
    loading = false,
    mentionLabelResolver,
    mentionProfileResolver,
    transferProfileResolver,
    mediaBubbleMaxSide = 300,
    narrowLayoutBreakpointPx = IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX,
    alwaysFullWidthBubbles = false,
    headerMode = 'conversation',
    conversation = null,
    headerTitle,
    showHeaderBack = true,
    showConversationManage = false,
    showVoiceCall,
    showRemoteAssist,
    composerDisabled = false,
    mentionItems,
    showToolbar = true,
    enableAttachments = true,
    attachmentMultiple = true,
    fixedTextareaRows,
    composerVariant = 'default',
    composerPlaceholder,
    headerNavbarBackground = true,
    composerWorkspacePadding = 'default',
    dockedComposer = false,
    activeAiStreamRunId = null,
    outboundHoldActive = false,
    acceptTreePathDrop = false,
    treeDropAbsoluteRoot = null,
    rootClass = imChatClass.chatArea,
    messagesClass = imChatClass.chatMessages,
    messagesContentClass = imChatClass.chatMessagesContent,
    enableMessageMultiSelect = true,
    focusComposerNonce,
    replyPreview,
    messagesHasOlder = false,
    messagesLoadingOlder = false,
    onLoadOlder,
    stickerPacks,
    touchLongPressMenuEnabled,
    messagesBackgroundLayerStyle,
    peerSenderHeaderClickMode,
    messageCollapsed,
    messageListAppendSlot,
    aboveComposerSlot,
    attachmentsAboveSlot,
    onScroll,
    onListContextMenu,
    onListLongPress,
    onPeerAvatarClick,
    onMentionProfileClick,
    onRetryAgentProxy,
    onRetryOutbound,
    onChoicePick,
    onAttachmentPreviewOpen,
    onOpenPath,
    onInlineAttachmentsOpen,
    onForwardBundleOpen,
    onKnowledgeSourceClick,
    onMessageClick,
    onOwnMessageEditSubmit,
    onMarkdownCodeBlockCopy,
    onMarkdownImageContextMenu,
    onBack,
    onConversationManage,
    onSubmit,
    onToolbarTap,
    onToolbarFilesPicked,
    onStopAiReply,
    onCancelReply,
    onStickerPick,
    onExpressionPanelOpen,
  },
  ref,
) {
  const {
    messageListAreaRef,
    messageComposerAreaRef,
    listComposerSplitSize,
    setListComposerSplitSize,
    syncAtBottomFromUserScroll,
    scheduleScrollToBottom,
    pinToBottom,
    showPickConversationHint,
    effectiveShowVoiceCall,
    effectiveShowRemoteAssist,
    showMessageBody,
    showMessageColumnHeader,
    useSplitListComposer,
    showPeerSender,
    messageListRemountKey,
    messageSelectionActive,
    selectedMessageIds,
    enterMessageSelectionWithSeed,
    exitMessageSelection,
    toggleSelectAllVisibleMessages,
    onMessageListSelectedIdsUpdate,
    effectiveComposerDisabled,
    listPeerBubbleAppearance,
    listAlwaysFullWidthBubbles,
    listLayoutVariant,
    listAiReplyActive,
    workspaceEmptyComposerTop,
    onDragEnterMessageSelection,
    messageComposerRef,
    messageListRef,
  } = useChatMessageColumnModel({
    messages,
    loading,
    mentionLabelResolver,
    mentionProfileResolver,
    transferProfileResolver,
    mediaBubbleMaxSide,
    narrowLayoutBreakpointPx,
    alwaysFullWidthBubbles,
    headerMode,
    conversation,
    headerTitle,
    showHeaderBack,
    showConversationManage,
    showVoiceCall,
    showRemoteAssist,
    composerDisabled,
    mentionItems,
    showToolbar,
    enableAttachments,
    attachmentMultiple,
    fixedTextareaRows,
    composerVariant,
    composerPlaceholder,
    headerNavbarBackground,
    composerWorkspacePadding,
    dockedComposer,
    activeAiStreamRunId,
    outboundHoldActive,
    acceptTreePathDrop,
    treeDropAbsoluteRoot,
    rootClass,
    messagesClass,
    messagesContentClass,
    enableMessageMultiSelect,
    focusComposerNonce,
    replyPreview,
    messagesHasOlder,
    messagesLoadingOlder,
    onLoadOlder,
    stickerPacks,
    touchLongPressMenuEnabled,
    messagesBackgroundLayerStyle,
    peerSenderHeaderClickMode,
    messageCollapsed,
  })

  useImperativeHandle(
    ref,
    () => ({
      messageListRef,
      messageComposerRef,
      messageComposerAreaRef:
        messageComposerAreaRef as unknown as RefObject<CwChatMessageComposerAreaHandle | null>,
      scheduleScrollToBottom,
      pinToBottom,
      messageSelectionActive,
      selectedMessageIds,
      enterMessageSelectionWithSeed,
      exitMessageSelection,
    }),
    [
      messageListRef,
      messageComposerRef,
      messageComposerAreaRef,
      scheduleScrollToBottom,
      pinToBottom,
      messageSelectionActive,
      selectedMessageIds,
      enterMessageSelectionWithSeed,
      exitMessageSelection,
    ],
  )

  function handleScroll() {
    syncAtBottomFromUserScroll()
    onScroll?.()
  }

  const listAreaProps: CwChatMessageListAreaProps = {
    messages,
    loading,
    messageListRemountKey,
    showPeerSender,
    mentionLabelResolver,
    mentionProfileResolver,
    transferProfileResolver,
    mediaBubbleMaxSide,
    narrowLayoutBreakpointPx,
    alwaysFullWidthBubbles: listAlwaysFullWidthBubbles,
    messageSelectionActive,
    enableMessageMultiSelect,
    selectedMessageIds,
    messagesClass,
    messagesContentClass,
    peerBubbleAppearance: listPeerBubbleAppearance,
    layoutVariant: listLayoutVariant as 'default' | 'workspace',
    mentionItems,
    aiReplyActive: listAiReplyActive,
    hasOlder: messagesHasOlder,
    loadingOlder: messagesLoadingOlder,
    onLoadOlder,
    touchLongPressMenuEnabled,
    messagesBackgroundLayerStyle,
    peerSenderHeaderClickMode,
    messageCollapsed,
    onScroll: handleScroll,
    onListContextMenu: (e) => onListContextMenu?.(e),
    onListLongPress: (payload) => onListLongPress?.(payload),
    onPeerAvatarClick: (message) => onPeerAvatarClick?.(message),
    onMentionProfileClick: (payload) => onMentionProfileClick?.(payload),
    onRetryAgentProxy: (message) => onRetryAgentProxy?.(message),
    onRetryOutbound: (message) => onRetryOutbound?.(message),
    onChoicePick: (payload) => onChoicePick?.(payload),
    onAttachmentPreviewOpen: (payload) => onAttachmentPreviewOpen?.(payload),
    onOpenPath: (path) => onOpenPath?.(path),
    onInlineAttachmentsOpen: (message) => onInlineAttachmentsOpen?.(message),
    onForwardBundleOpen: (message) => onForwardBundleOpen?.(message),
    onKnowledgeSourceClick: (source) => onKnowledgeSourceClick?.(source),
    onMessageClick: (message) => onMessageClick?.(message),
    onOwnMessageEditSubmit: (payload) => onOwnMessageEditSubmit?.(payload),
    onStopAiReply: () => onStopAiReply?.(),
    onMarkdownCodeBlockCopy: (payload) => onMarkdownCodeBlockCopy?.(payload),
    onMarkdownImageContextMenu: (payload) =>
      onMarkdownImageContextMenu?.(payload),
    onDragEnterSelection: (message) => onDragEnterMessageSelection(message),
    onSelectedMessageIdsChange: (ids) => onMessageListSelectedIdsUpdate(ids),
    appendSlot: messageListAppendSlot,
  }

  const composerAreaProps: CwChatMessageComposerAreaProps = {
    disabled: effectiveComposerDisabled,
    mentionItems,
    showToolbar,
    showVoiceCall: effectiveShowVoiceCall,
    showRemoteAssist: effectiveShowRemoteAssist,
    enableAttachments,
    attachmentMultiple,
    composerVariant,
    workspacePadding: composerWorkspacePadding,
    acceptTreePathDrop,
    treeDropAbsoluteRoot,
    activeAiStreamRunId,
    outboundHoldActive,
    placeholder: composerPlaceholder,
    replyPreview,
    stickerPacks,
    aboveWorkspaceShellSlot: aboveComposerSlot,
    attachmentsAboveSlot,
    onSubmit: (payload) => onSubmit?.(payload),
    onCancelReply: () => onCancelReply?.(),
    onToolbarTap: (payload) => onToolbarTap?.(payload),
    onToolbarFilesPicked: (toolKey, files) =>
      onToolbarFilesPicked?.(toolKey, files),
    onStickerPick: (payload) => onStickerPick?.(payload),
    onExpressionPanelOpen: () => onExpressionPanelOpen?.(),
    onStopAiReply: () => onStopAiReply?.(),
  }

  function renderComposer(split: boolean) {
    return (
      <CwChatMessageComposerArea
        key={messageListRemountKey}
        ref={messageComposerAreaRef as unknown as Ref<CwChatMessageComposerAreaHandle>}
        {...composerAreaProps}
        splitPaneComposer={split}
        fixedTextareaRows={split ? undefined : fixedTextareaRows}
        composerPinTop={split ? false : workspaceEmptyComposerTop}
      />
    )
  }

  return (
    <div className={['flex h-full min-h-0 min-w-0 flex-col', rootClass].filter(Boolean).join(' ')}>
      {showMessageColumnHeader ? (
        <CwChatMessageColumnHeader
          mode={headerMode}
          conversation={conversation}
          headerTitle={headerTitle}
          showHeaderBack={showHeaderBack}
          showConversationManage={showConversationManage}
          messageSelectionActive={messageSelectionActive}
          selectedMessageIds={selectedMessageIds}
          totalMessagesCount={messages.length}
          navbarBackground={headerNavbarBackground}
          onBack={() => onBack?.()}
          onConversationManage={() => onConversationManage?.()}
          onExitSelection={exitMessageSelection}
          onToggleSelectAll={toggleSelectAllVisibleMessages}
        />
      ) : null}

      {/* 会话模式且未选中：仅图标占位 */}
      {showPickConversationHint ? (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-[var(--chat-message-area-bg)] px-6 text-center">
          {loading ? (
            <CwLoading type="spinner" size="medium" />
          ) : (
            <CwIcon
              name="chat--session--chat-bubble-filled"
              prefix="icon"
              size={3}
              className="text-[var(--overlay-scrim-soft)]"
            />
          )}
        </div>
      ) : null}

      {showMessageBody ? (
        useSplitListComposer ? (
          // 可拖拽分隔条模式
          <CwSplit
            firstSize={listComposerSplitSize}
            onFirstSizeChange={(size) =>
              setListComposerSplitSize(
                typeof size === 'string' ? Number.parseFloat(size) || 0 : size,
              )
            }
            className="min-h-0 w-full min-w-0 flex-1"
            direction="vertical"
            firstMinSize="7.5rem"
            secondMinSize="7.5rem"
            dividerHitPx={5}
            firstSlot={
              <CwChatMessageListArea
                ref={messageListAreaRef as unknown as Ref<CwChatMessageListAreaHandle>}
                {...listAreaProps}
              />
            }
            secondSlot={
              <div className="flex min-h-0 min-w-0 flex-col">{renderComposer(true)}</div>
            }
          />
        ) : (
          // 固定输入框高度模式（无分隔条）；workspace 空会话把 composer 置顶
          <div
            className={[
              'flex min-h-0 w-full min-w-0 flex-1 flex-col',
              workspaceEmptyComposerTop ? 'flex-col-reverse' : '',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <CwChatMessageListArea
              ref={messageListAreaRef as unknown as Ref<CwChatMessageListAreaHandle>}
              {...listAreaProps}
            />
            {renderComposer(false)}
          </div>
        )
      ) : null}
    </div>
  )
})

export default CwChatMessageColumn