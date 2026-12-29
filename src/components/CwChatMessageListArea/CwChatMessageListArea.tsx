import { forwardRef, useImperativeHandle, useMemo, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import CwChatMessageList, {
  type CwChatMessageListHandle,
} from '../CwChatMessageList/CwChatMessageList'
import type { CwChatDownloadByUrlFn } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import { BS_AI_CHAT_DEFAULT_AVATAR_SRC } from '../aiChat/constants'
import { resolveChatPublicAssetOrigin } from '@zengchaowu/shared/functions/chat/lib/resolveChatStaticAssetBaseUrl'
import { attachQuotePreviewsToMessages } from '@zengchaowu/shared/functions/im/imQuotePreview'
import { imMessageAllowsSocialActions } from '@zengchaowu/shared/functions/im/imMessageSocialActions'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { chatMessagesContentClassForSelection } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { downloadInBrowser } from '@zengchaowu/shared/functions/download/downloadInBrowser'
import { createBrowserDownloadDepsFromGlobalThis } from '@zengchaowu/shared/functions/download/createBrowserDownloadDepsFromGlobalThis'
import type {
  CwChatMessageListAreaHandle,
  CwChatMessageListAreaProps,
} from './types'

/** 当前查看者 userId（等价 Vue 模块级常量） */
const viewerUserId = getAuthSub() ?? undefined

/**
 * 文件气泡下载兜底：浏览器 `a[download]` / 新窗口。
 * React 侧暂无 Electron / Capacitor 壳下载链路，宿主可用 `downloadByUrl` 覆盖。
 */
const browserDownloadByUrl: CwChatDownloadByUrlFn = (url, suggestedFileName) => {
  if (typeof document === 'undefined') return
  let deps: ReturnType<typeof createBrowserDownloadDepsFromGlobalThis>
  try {
    deps = createBrowserDownloadDepsFromGlobalThis()
  } catch {
    return
  }
  downloadInBrowser({ url, filename: suggestedFileName }, deps)
}

/**
 * 消息列表区：透传 `CwChatMessageList` 并把内部实例暴露给父组件（自动滚动 / 视口读取）。
 */
const CwChatMessageListArea = forwardRef<
  CwChatMessageListAreaHandle,
  CwChatMessageListAreaProps
>(function CwChatMessageListArea(
  {
    messages,
    loading = false,
    messageListRemountKey,
    showPeerSender,
    mentionLabelResolver,
    mentionProfileResolver,
    transferProfileResolver,
    mediaBubbleMaxSide,
    narrowLayoutBreakpointPx,
    alwaysFullWidthBubbles,
    messageSelectionActive,
    enableMessageMultiSelect,
    selectedMessageIds,
    messagesClass,
    messagesContentClass,
    peerBubbleAppearance,
    showAssistantActions,
    assistantActionsDisabled,
    assistantActionsRevealOnHover,
    assistantFeedbackVote,
    assistantSpeechPlaying,
    hasOlder = false,
    loadingOlder = false,
    onLoadOlder,
    touchLongPressMenuEnabled,
    messagesBackgroundLayerStyle,
    peerSenderHeaderClickMode,
    messageCollapsed,
    layoutVariant = 'default',
    mentionItems,
    aiReplyActive = false,
    markdownCodeBlockPreviewLanguages,
    downloadByUrl,
    fileDownloadProgressResolver,
    revealLocalFile,
    onScroll,
    onListContextMenu,
    onListLongPress,
    onPeerAvatarClick,
    onMentionProfileClick,
    onRetryAgentProxy,
    onRetryOutbound,
    onAttachmentPreviewOpen,
    onOpenPath,
    onChoicePick,
    onInlineAttachmentsOpen,
    onForwardBundleOpen,
    onKnowledgeSourceClick,
    onMessageClick,
    onOwnMessageEditSubmit,
    onStopAiReply,
    onMarkdownCodeBlockCopy,
    onMarkdownCodeBlockPreview,
    onMarkdownImageContextMenu,
    onAssistantActionSpeech,
    onAssistantActionCopy,
    onAssistantActionFeedback,
    onDragEnterSelection,
    onSelectedMessageIdsChange,
    appendSlot,
    ownSideActionSlot,
    assistantMessageShareSlot,
  },
  ref,
) {
  const messageListRef = useRef<CwChatMessageListHandle | null>(null)

  const chatPublicAssetOrigin = useMemo(() => resolveChatPublicAssetOrigin(), [])

  const messagesForList = useMemo(
    () => attachQuotePreviewsToMessages(messages, mentionLabelResolver),
    [messages, mentionLabelResolver],
  )

  const messageListRootClass = useMemo(() => {
    if (messagesBackgroundLayerStyle) {
      return `${messagesClass} !bg-transparent`.trim()
    }
    return messagesClass
  }, [messagesBackgroundLayerStyle, messagesClass])

  const messageListContentClass = useMemo(
    () =>
      chatMessagesContentClassForSelection(
        messagesContentClass,
        messageSelectionActive,
        enableMessageMultiSelect,
      ),
    [messagesContentClass, messageSelectionActive, enableMessageMultiSelect],
  )

  /** workspace / Cursor：新会话不展示「暂无消息」 */
  const messageListTexts = useMemo(
    () => (layoutVariant === 'workspace' ? { empty: '' } : undefined),
    [layoutVariant],
  )

  useImperativeHandle(
    ref,
    () => ({
      messageListRef,
      getViewport: () => messageListRef.current?.getViewport() ?? null,
    }),
    [],
  )

  return (
    <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
      {messagesBackgroundLayerStyle ? (
        <div
          className="pointer-events-none absolute inset-0 z-[var(--z-index-base)]"
          style={messagesBackgroundLayerStyle}
        />
      ) : null}
      <CwChatMessageList
        ref={messageListRef}
        key={messageListRemountKey}
        messages={messagesForList}
        loading={loading}
        peerAvatarFallbackSrc={BS_AI_CHAT_DEFAULT_AVATAR_SRC}
        downloadByUrl={downloadByUrl ?? browserDownloadByUrl}
        fileDownloadProgressResolver={fileDownloadProgressResolver}
        revealLocalFile={revealLocalFile}
        showPeerSenderInMultiParty={showPeerSender}
        mentionLabelResolver={mentionLabelResolver}
        mentionProfileResolver={mentionProfileResolver}
        mentionAvatarFallbackSrc={BS_AI_CHAT_DEFAULT_AVATAR_SRC}
        publicAssetBaseUrl={chatPublicAssetOrigin}
        viewerUserId={viewerUserId}
        walletTransferProfileResolver={transferProfileResolver}
        mediaBubbleMaxSide={mediaBubbleMaxSide}
        narrowLayoutBreakpointPx={narrowLayoutBreakpointPx}
        alwaysFullWidthBubbles={alwaysFullWidthBubbles}
        selectionEnabled={enableMessageMultiSelect && messageSelectionActive}
        dragToEnterSelectionEnabled={enableMessageMultiSelect}
        selectedIds={selectedMessageIds}
        messageSelectable={imMessageAllowsSocialActions}
        rootClass={messageListRootClass}
        contentClass={messageListContentClass}
        texts={messageListTexts}
        peerBubbleAppearance={peerBubbleAppearance}
        layoutVariant={layoutVariant}
        mentionItems={mentionItems}
        aiReplyActive={aiReplyActive}
        showAssistantActions={showAssistantActions}
        assistantActionsDisabled={assistantActionsDisabled}
        assistantActionsRevealOnHover={assistantActionsRevealOnHover}
        assistantFeedbackVote={assistantFeedbackVote}
        assistantSpeechPlaying={assistantSpeechPlaying}
        hasOlder={hasOlder}
        onLoadOlder={onLoadOlder}
        touchLongPressMenuEnabled={touchLongPressMenuEnabled}
        peerSenderHeaderClickMode={peerSenderHeaderClickMode}
        messageCollapsed={messageCollapsed}
        markdownCodeBlockPreviewLanguages={markdownCodeBlockPreviewLanguages}
        onScroll={onScroll}
        onContextMenu={(event) => onListContextMenu?.(event)}
        onLongPress={(payload) => onListLongPress?.(payload)}
        onPeerAvatarClick={(message: ChatMessage) => onPeerAvatarClick?.(message)}
        onMentionProfileClick={(payload) => onMentionProfileClick?.(payload)}
        onRetryAgentProxy={(message) => onRetryAgentProxy?.(message)}
        onRetryOutbound={(message) => onRetryOutbound?.(message)}
        onAttachmentPreviewOpen={(payload) => onAttachmentPreviewOpen?.(payload)}
        onOpenPath={(path) => onOpenPath?.(path)}
        onChoicePick={(payload) => onChoicePick?.(payload)}
        onInlineAttachmentsOpen={(message) => onInlineAttachmentsOpen?.(message)}
        onForwardBundleOpen={(message) => onForwardBundleOpen?.(message)}
        onKnowledgeSourceClick={(source) => onKnowledgeSourceClick?.(source)}
        onMessageClick={(message) => onMessageClick?.(message)}
        onOwnMessageEditSubmit={(payload) => onOwnMessageEditSubmit?.(payload)}
        onStopAiReply={() => onStopAiReply?.()}
        onMarkdownCodeBlockCopy={(payload) => onMarkdownCodeBlockCopy?.(payload)}
        onMarkdownCodeBlockPreview={(payload) => onMarkdownCodeBlockPreview?.(payload)}
        onMarkdownImageContextMenu={(payload) => onMarkdownImageContextMenu?.(payload)}
        onAssistantActionSpeech={(message) => onAssistantActionSpeech?.(message)}
        onAssistantActionCopy={(message) => onAssistantActionCopy?.(message)}
        onAssistantActionFeedback={(message, vote) =>
          onAssistantActionFeedback?.(message, vote)
        }
        onDragEnterSelection={(message) => onDragEnterSelection?.(message)}
        onSelectedIdsChange={(ids) => onSelectedMessageIdsChange?.(ids)}
        appendSlot={appendSlot}
        ownSideActionSlot={ownSideActionSlot}
        assistantMessageShareSlot={assistantMessageShareSlot}
      />
    </div>
  )
})

export default CwChatMessageListArea