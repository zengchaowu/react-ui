import { forwardRef, useImperativeHandle, useRef } from 'react'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { resolveDroppedFilePathForChat } from '@zengchaowu/shared/functions/chat/lib/resolveDroppedFilePathForChat'
import { IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX } from '@zengchaowu/shared/functions/im/imMessageViewLayout'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'
import { imMessageAllowsSocialActions } from '@zengchaowu/shared/functions/im/imMessageSocialActions'
import { chatNavBarActionIconStyles } from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
import { chatMessageColumnTitleClassMobileCenter } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import {
  CHAT_WALLET_RED_ENVELOPE_TEXTS,
  CHAT_WALLET_TRANSFER_TEXTS,
} from '@zengchaowu/shared/constants/chatWalletMessageTexts'
import CwChatMessageComposer from '../CwChatMessageComposer/CwChatMessageComposer'
import CwChatMessageMultiSelectActionBar from '../CwChatMessageMultiSelectActionBar/CwChatMessageMultiSelectActionBar'
import CwIcon from '../CwIcon/CwIcon'
import CwNavBar from '../CwNavBar/CwNavBar'
import { CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS } from '../CwNavBar'
import CwChatViewMobileMessagesShell from '../CwChatViewMobileMessagesShell/CwChatViewMobileMessagesShell'
import type { CwChatViewMobileMessagesShellHandle } from '../CwChatViewMobileMessagesShell/types'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { CHAT_WALLET_RED_ENVELOPE_ICON_SRC } from '../../chatKit/constants/chatWalletAssets'
import { CHAT_FORWARD_BUNDLE_TEXTS } from '../../chatKit/constants/chatForwardBundleTexts'
import { CHAT_COMPOSER_TOOLBAR_TEXTS } from '../../chatKit/constants/chatImComposerTexts'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import { useChatViewMobileMessageColumnModel } from './useChatViewMobileMessageColumnModel'
import type {
  CwChatViewMobileMessageColumnHandle,
  CwChatViewMobileMessageColumnProps,
} from './types'

/** 当前查看者 userId（等价 Vue 模块级常量） */
const viewerUserId = getAuthSub() ?? undefined

/** 移动端消息列：顶栏（返回/多选）+ 消息列表 + 底部输入区，整列按会话 id 重建 */
const CwChatViewMobileMessageColumn = forwardRef<
  CwChatViewMobileMessageColumnHandle,
  CwChatViewMobileMessageColumnProps
>(function CwChatViewMobileMessageColumn(
  {
    currentConversation,
    displayMessages,
    loading,
    iconChevronLeft,
    chatHeaderClass,
    chatMessagesClass,
    chatMessagesContentClass,
    chatAreaClass,
    mentionLabelResolver,
    mentionProfileResolver,
    transferProfileResolver,
    mediaBubbleMaxSide,
    isMessageInputDisabled,
    messageInputMentionItems,
    activeAiStreamRunId,
    outboundHoldActive = false,
    replyPreview,
    enableMessageMultiSelect = true,
    focusComposerNonce,
    messagesHasOlder,
    messagesLoadingOlder,
    onLoadOlder,
    stickerPacks,
    messagesBackgroundLayerStyle,
    onSendVoiceMessage,
    onMobileBack,
    onScroll,
    onListContextmenu,
    onListLongpress,
    onPeerAvatarClick,
    onMentionProfileClick,
    onRetryAgentProxy,
    onRetryOutbound,
    onChoicePick,
    onAttachmentPreviewOpen,
    onInlineAttachmentsOpen,
    onForwardBundleOpen,
    onKnowledgeSourceClick,
    onMessageClick,
    onMarkdownCodeBlockCopy,
    onMarkdownImageContextMenu,
    onSubmit,
    onToolbarTap,
    onToolbarFilesPicked,
    onConversationManage,
    onStopAiReply,
    onCancelReply,
    onStickerPick,
    onExpressionPanelOpen,
    onMultiSelectBatchAction,
  },
  ref,
) {
  const t = useCwText()

  const shellRef = useRef<CwChatViewMobileMessagesShellHandle | null>(null)

  const {
    displayMessagesForList,
    mobileMessagesShellKey,
    messageListRef,
    messageComposerRef,
    messageSelectionActive,
    selectedMessageIds,
    enterMessageSelectionWithSeed,
    exitMessageSelection,
    toggleSelectAllVisibleMessages,
    onMessageListSelectedIdsUpdate,
    messageListContentClass,
    chatPublicAssetOrigin,
    effectiveComposerDisabled,
    showMultiSelectActionBar,
    selectedMessagesOrdered,
    composerToolbarItems,
    mobileMorePanelItems,
    mobileNavBarClass,
    mobileNavBarTextButtonSecondary,
    mobileNavBarTextButtonBrand,
    onMobileHeaderBackClick,
    onListScroll,
    focusComposer,
    scheduleScrollToBottom,
    pinToBottom,
    onVoiceRecordStart,
    onVoiceRecordEnd,
    onVoiceModeChange,
    voiceWaveformLevels,
  } = useChatViewMobileMessageColumnModel(
    {
      currentConversation,
      displayMessages,
      loading,
      iconChevronLeft,
      chatHeaderClass,
      chatMessagesClass,
      chatMessagesContentClass,
      chatAreaClass,
      mentionLabelResolver,
      mentionProfileResolver,
      transferProfileResolver,
      mediaBubbleMaxSide,
      isMessageInputDisabled,
      messageInputMentionItems,
      activeAiStreamRunId,
      outboundHoldActive,
      replyPreview,
      enableMessageMultiSelect,
      focusComposerNonce,
      messagesHasOlder,
      messagesLoadingOlder,
      onLoadOlder,
      stickerPacks,
      messagesBackgroundLayerStyle,
      onSendVoiceMessage,
    },
    {
      onMobileBack: () => onMobileBack?.(),
      onScroll: () => onScroll?.(),
    },
    shellRef,
  )

  useImperativeHandle(
    ref,
    () => ({
      messageListRef,
      messageComposerRef,
      focusComposer,
      scheduleScrollToBottom,
      pinToBottom,
      get messageSelectionActive() {
        return messageSelectionActive
      },
      get selectedMessageIds() {
        return selectedMessageIds
      },
      enterMessageSelectionWithSeed,
      exitMessageSelection,
    }),
    [
      messageListRef,
      focusComposer,
      scheduleScrollToBottom,
      pinToBottom,
      messageSelectionActive,
      selectedMessageIds,
      enterMessageSelectionWithSeed,
      exitMessageSelection,
    ],
  )

  return (
    <CwChatViewMobileMessagesShell
      ref={shellRef}
      key={mobileMessagesShellKey}
      messages={displayMessagesForList}
      loading={loading}
      peerAvatarFallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
      showPeerSenderInMultiParty={chatConversationIsMultiParty(currentConversation)}
      mentionLabelResolver={mentionLabelResolver}
      mentionProfileResolver={mentionProfileResolver}
      walletTransferProfileResolver={transferProfileResolver}
      mentionAvatarFallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
      walletRedEnvelopeIconSrc={CHAT_WALLET_RED_ENVELOPE_ICON_SRC}
      walletRedEnvelopeTexts={CHAT_WALLET_RED_ENVELOPE_TEXTS}
      walletTransferTexts={CHAT_WALLET_TRANSFER_TEXTS}
      forwardBundleTexts={CHAT_FORWARD_BUNDLE_TEXTS}
      publicAssetBaseUrl={chatPublicAssetOrigin}
      viewerUserId={viewerUserId}
      mediaBubbleMaxSide={mediaBubbleMaxSide}
      narrowLayoutBreakpointPx={IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX}
      selectionEnabled={enableMessageMultiSelect && messageSelectionActive}
      dragToEnterSelectionEnabled={false}
      selectedIds={selectedMessageIds}
      messageSelectable={imMessageAllowsSocialActions}
      onSelectedIdsChange={onMessageListSelectedIdsUpdate}
      rootClass={chatMessagesClass}
      contentClass={messageListContentClass}
      shellRootClass={chatAreaClass}
      hasOlder={messagesHasOlder}
      onLoadOlder={onLoadOlder}
      touchLongPressMenuEnabled
      messagesBackgroundLayerStyle={messagesBackgroundLayerStyle}
      onScroll={onListScroll}
      onContextMenu={(event) => onListContextmenu?.(event)}
      onLongPress={(payload) => onListLongpress?.(payload)}
      onPeerAvatarClick={(message) => onPeerAvatarClick?.(message)}
      onMentionProfileClick={(payload) => onMentionProfileClick?.(payload)}
      onRetryAgentProxy={(message) => onRetryAgentProxy?.(message)}
      onRetryOutbound={(message) => onRetryOutbound?.(message)}
      onChoicePick={(payload) => onChoicePick?.(payload)}
      onAttachmentPreviewOpen={(payload) => onAttachmentPreviewOpen?.(payload)}
      onInlineAttachmentsOpen={(message) => onInlineAttachmentsOpen?.(message)}
      onForwardBundleOpen={(message) => onForwardBundleOpen?.(message)}
      onKnowledgeSourceClick={(source) => onKnowledgeSourceClick?.(source)}
      onMessageClick={(message) => onMessageClick?.(message)}
      onMarkdownCodeBlockCopy={(payload) => onMarkdownCodeBlockCopy?.(payload)}
      onMarkdownImageContextMenu={(payload) => onMarkdownImageContextMenu?.(payload)}
      headerSlot={
        currentConversation ? (
          <CwNavBar
            appearance="emphasized"
            titleAlign="flow"
            bordered={false}
            className={mobileNavBarClass}
            texts={{
              ariaLabel: messageSelectionActive
                ? t('commonChatShell.messageColumn.multiSelect')
                : t('commonChatShell.messageColumn.conversation'),
            }}
            leftSlot={
              messageSelectionActive ? (
                <button
                  type="button"
                  className={mobileNavBarTextButtonSecondary}
                  onClick={() => exitMessageSelection()}
                >
                  {t('commonChatShell.common.cancel')}
                </button>
              ) : (
                <button
                  type="button"
                  className={CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS}
                  aria-label={t('commonChatShell.common.back')}
                  onClick={onMobileHeaderBackClick}
                >
                  <CwIcon
                    name={iconChevronLeft}
                    prefix="icon"
                    size={chatNavBarActionIconStyles.size}
                    className={chatNavBarActionIconStyles.class}
                  />
                </button>
              )
            }
            titleSlot={
              <h3 className={['m-0', chatMessageColumnTitleClassMobileCenter].join(' ')}>
                {messageSelectionActive
                  ? t('commonChatShell.messageColumn.selectedCount', {
                      count: selectedMessageIds.length,
                    })
                  : currentConversation.name}
              </h3>
            }
            rightSlot={
              messageSelectionActive ? (
                <button
                  type="button"
                  className={mobileNavBarTextButtonBrand}
                  onClick={() => toggleSelectAllVisibleMessages()}
                >
                  {selectedMessageIds.length === displayMessages.length &&
                  displayMessages.length > 0
                    ? t('commonChatShell.messageColumn.deselectAll')
                    : t('commonChatShell.messageColumn.selectAll')}
                </button>
              ) : (
                <button
                  type="button"
                  className={CW_NAV_BAR_CHAT_ICON_BUTTON_CLASS}
                  aria-label={t('commonChatShell.messageColumn.more')}
                  onClick={() => onConversationManage?.()}
                >
                  <CwIcon
                    name="common--action--more-line"
                    prefix="icon"
                    size={chatNavBarActionIconStyles.size}
                    className={chatNavBarActionIconStyles.class}
                  />
                </button>
              )
            }
          />
        ) : null
      }
      footerSlot={
        currentConversation ? (
          <div className="relative shrink-0">
            <CwChatMessageComposer
              key={mobileMessagesShellKey}
              ref={messageComposerRef}
              className={
                showMultiSelectActionBar ? 'pointer-events-none invisible' : undefined
              }
              publicAssetBaseUrl={chatPublicAssetOrigin}
              mobileCompactLayout
              mobileMinRows={1}
              mobileMaxRows={4}
              mobileShowVoice
              mobileShowEmoji
              mobileShowMore
              stopReplyActive={Boolean(activeAiStreamRunId)}
              outboundHoldActive={Boolean(outboundHoldActive)}
              disabled={effectiveComposerDisabled}
              mentionItems={messageInputMentionItems}
              mentionAvatarFallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
              toolbarItems={composerToolbarItems}
              enableAttachments
              attachmentMultiple
              droppedFilePathResolver={resolveDroppedFilePathForChat}
              replyPreview={replyPreview}
              stickerPacks={stickerPacks}
              chatToolbarTexts={CHAT_COMPOSER_TOOLBAR_TEXTS}
              voiceWaveformLevels={voiceWaveformLevels}
              mobileMorePanelItems={mobileMorePanelItems}
              onSubmit={(payload) => onSubmit?.(payload)}
              onCancelReply={() => onCancelReply?.()}
              onToolbarTap={(payload) => onToolbarTap?.(payload)}
              onToolbarFilesPicked={(toolKey, files) =>
                onToolbarFilesPicked?.(toolKey, files)
              }
              onStickerPick={(payload) => onStickerPick?.(payload)}
              onExpressionPanelOpen={() => onExpressionPanelOpen?.()}
              onVoiceRecordStart={onVoiceRecordStart}
              onVoiceRecordEnd={onVoiceRecordEnd}
              onVoiceModeChange={onVoiceModeChange}
              onStopAiReply={() => onStopAiReply?.()}
            />
            {showMultiSelectActionBar ? (
              <div className="absolute inset-0 z-[var(--z-index-above)] flex bg-[var(--chat-message-area-bg)]">
                <div className="flex min-w-0 flex-1">
                  <CwChatMessageMultiSelectActionBar
                    messages={selectedMessagesOrdered}
                    count={selectedMessageIds.length}
                    onAction={(key) => onMultiSelectBatchAction?.(key)}
                  />
                </div>
              </div>
            ) : null}
          </div>
        ) : null
      }
    />
  )
})

export default CwChatViewMobileMessageColumn