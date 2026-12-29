import { useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { formatChatMessageLlmContextLabel } from '@zengchaowu/shared/functions/im/imLlmContextLabel'
import { chatMessageHidesFooterTime } from '@zengchaowu/shared/functions/im/imChatMessageFooterMeta'
import { resolveChatMessageOutboundFlags } from '@zengchaowu/shared/functions/im/imChatMessageOutboundFlags'
import CwChatMessageCellBubbles from './CwChatMessageCellBubbles'
import CwChatMessageCellAssistantActions from './CwChatMessageCellAssistantActions'
import CwChatMessageCellOwn from './CwChatMessageCellOwn'
import CwChatMessageCellPeer from './CwChatMessageCellPeer'
import CwIcon from '../CwIcon/CwIcon'
import {
  ASSISTANT_ACTIONS_BOTTOM_HOVER_PX,
  withKeyAction,
} from './chatMessageCellOwnChrome'
import type { CwChatMessageCellProps, CwChatMessageMarkdownCodeBlockCopyPayload, CwChatMessageMarkdownCodeBlockPreviewPayload, CwChatMessageMarkdownImageContextMenuPayload } from './types'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import { messageCellBase } from './styles'
import { defaultCwChatMessageCellTexts } from '@zengchaowu/ui-shared/components/CwChatMessageCell/texts'
import {
  CHAT_BUBBLE_MAX_WIDTH_CLASS,
} from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleLayout'
import {
  chatMessageFooterMetaTextClass,
} from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageTypography'
import { hasNonCollapsedTextSelection, isWorkspaceOwnMessageEditable } from '@zengchaowu/ui-shared/components/CwChatMessageCell/ownMessageEdit'
import { useCommonChatCellText } from '../../i18n/domains/commonChatCell'
import { useOwnOutboundSendingIndicator } from './useOwnOutboundSendingIndicator'

const inlineAttachmentCountClass = `${chatMessageFooterMetaTextClass} leading-none`

/**
 * 聊天消息单元格（React 版）。
 *
 * 父级只做「分支判定 + 状态聚合 + 回调编排」，三个分支各自成组件：
 * - `CwChatMessageCellPeer`：多人会话的对端消息（头像列 + 发送者名 + 气泡栈）；
 * - `CwChatMessageCellOwn`：己方消息（气泡 + 发送态 + 编辑态 + workspace 操作轨）；
 * - 单聊对端：直接渲染气泡 + 用量行 + 助手操作栏 + 时间行。
 *
 * 出站发送态（延迟菊花 / 可重试 / 只读失败）的判定下沉到 `@zengchaowu/shared` 的
 * `resolveChatMessageOutboundFlags`，延迟菊花由 `useOwnOutboundSendingIndicator` 负责。
 */
export function CwChatMessageCell({
  message,
  peerAvatarFallbackSrc,
  texts: textsProp,
  mediaBubbleMaxSide,
  showPeerSenderInMultiParty,
  mentionLabelResolver,
  mentionProfileResolver,
  mentionAvatarFallbackSrc,
  outboundSendingIndicatorDelayMs = 1000,
  hidePeerAvatarColumn = false,
  peerSenderProfileNavigable = true,
  peerSenderHeaderClickMode = 'profile',
  collapsed = false,
  bubblesFullWidth = false,
  markdownCodeBlockPreviewLanguages,
  interactionsDisabled = false,
  downloadByUrl,
  fileDownloadProgressResolver,
  revealLocalFile,
  peerBubbleAppearance,
  layoutVariant = 'default',
  ownMessageEditing = false,
  showOwnMessageStop = false,
  mentionItems,
  showAssistantActions,
  assistantActionsDisabled,
  assistantActionsRevealOnHover,
  assistantFeedbackVote,
  assistantSpeechPlaying,
  walletRedEnvelopeIconSrc,
  walletRedEnvelopeTexts,
  walletTransferTexts,
  forwardBundleTexts,
  viewerUserId,
  walletTransferProfileResolver,
  className,
  onClick,
  onQuoteNavigate,
  onPeerAvatarClick,
  onMentionProfileClick,
  onRetryAgentProxy,
  onRetryOutbound,
  onAttachmentPreviewOpen,
  onOpenPath,
  onInlineAttachmentsOpen,
  onForwardBundleOpen,
  onKnowledgeSourceClick: _onKnowledgeSourceClick,
  onMarkdownCodeBlockCopy,
  onMarkdownCodeBlockPreview,
  onMarkdownImageContextMenu,
  onAssistantActionSpeech,
  onAssistantActionCopy,
  onAssistantActionFeedback,
  onOwnMessageEditStart: onOwnMessageEditStartProp,
  onOwnMessageEditSubmit,
  onOwnMessageEditCancel,
  onStopAiReply,
  onChoicePick,
  assistantShareSlot,
  ownSideActionSlot,
  onPointerMove,
  onPointerLeave,
  onPointerCancel,
  ...rest
}: CwChatMessageCellProps) {
  const t = useCommonChatCellText()
  const texts = { ...defaultCwChatMessageCellTexts, ...(textsProp ?? {}) }

  const isWorkspaceLayout = layoutVariant === 'workspace'

  const canEditOwnMessage =
    isWorkspaceLayout &&
    !interactionsDisabled &&
    !ownMessageEditing &&
    !showOwnMessageStop &&
    isWorkspaceOwnMessageEditable(message)

  const canStopOwnMessage =
    isWorkspaceLayout &&
    !!message.isOwn &&
    !interactionsDisabled &&
    !ownMessageEditing &&
    !!showOwnMessageStop

  const ownEditMentionAvatarFallbackSrc =
    mentionAvatarFallbackSrc?.trim() || peerAvatarFallbackSrc

  const showPeerHeader =
    !isWorkspaceLayout &&
    !!(showPeerSenderInMultiParty && message && !message.isOwn)

  const peerSenderHeaderCollapseMode = peerSenderHeaderClickMode === 'collapse'

  const peerSenderNameClickable = peerSenderHeaderCollapseMode
    ? true
    : hidePeerAvatarColumn && peerSenderProfileNavigable

  const peerAvatarOpensProfile =
    !peerSenderHeaderCollapseMode && !hidePeerAvatarColumn

  const peerSenderProfileAriaLabel = t('commonChatCell.cell.peerProfileAria', {
    name: message.sender.name,
  })

  const peerSenderNameAriaLabel = peerSenderHeaderCollapseMode
    ? collapsed
      ? t('commonChatCell.cell.peerExpandAria', { name: message.sender.name })
      : t('commonChatCell.cell.peerCollapseAria', { name: message.sender.name })
    : peerSenderProfileAriaLabel

  function onPeerSenderHeaderClick() {
    onPeerAvatarClick?.(message)
  }

  function resolveMessageBoolProp(
    value: boolean | ((m: ChatMessage) => boolean) | undefined,
    m: ChatMessage,
  ): boolean {
    if (typeof value === 'function') return value(m)
    return !!value
  }

  const showAssistantActionsForMessage =
    !message.isOwn &&
    message.status !== 'sending' &&
    resolveMessageBoolProp(showAssistantActions, message)

  const [assistantFooterHot, setAssistantFooterHot] = useState(false)

  function onAssistantFooterPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (assistantActionsRevealOnHover !== true) return
    if (!showAssistantActionsForMessage) return
    const el = e.currentTarget
    const rect = el.getBoundingClientRect()
    setAssistantFooterHot(
      rect.bottom - e.clientY <= ASSISTANT_ACTIONS_BOTTOM_HOVER_PX,
    )
  }

  function onAssistantFooterPointerLeave() {
    setAssistantFooterHot(false)
  }

  const assistantActionsDisabledForMessage = resolveMessageBoolProp(
    assistantActionsDisabled,
    message,
  )

  const assistantFeedbackVoteForMessage =
    assistantFeedbackVote?.(String(message.id)) ?? null

  const assistantSpeechPlayingForMessage =
    assistantSpeechPlaying?.(String(message.id)) ?? false

  const ownOutboundRowClass = [
    messageCellBase.ownOutboundRow,
    isWorkspaceLayout ? '!w-full justify-start' : '',
  ]
    .filter(Boolean)
    .join(' ')

  /** 己方气泡栈是否按内容收缩：默认布局始终 hug；workspace 仅在非全宽时 hug */
  const ownHugStackWidth = !isWorkspaceLayout || !bubblesFullWidth

  const ownBubbleColumnClass = (() => {
    const maxWidth = bubblesFullWidth ? 'max-w-full' : CHAT_BUBBLE_MAX_WIDTH_CLASS
    const width = isWorkspaceLayout && bubblesFullWidth ? 'w-full' : 'w-fit'
    return `min-w-0 ${width} ${maxWidth}`
  })()

  const metaOwnClasses = [
    messageCellBase.meta,
    isWorkspaceLayout ? messageCellBase.metaPeer : messageCellBase.metaOwn,
    isWorkspaceLayout ? '' : 'px-1',
    ...(bubblesFullWidth ? ['!max-w-full'] : []),
  ]
    .filter(Boolean)
    .join(' ')

  const metaPeerClasses = [
    messageCellBase.meta,
    messageCellBase.metaPeer,
    isWorkspaceLayout ? 'mt-1 px-0' : 'px-1',
    ...(bubblesFullWidth ? ['!max-w-full'] : []),
  ]
    .filter(Boolean)
    .join(' ')

  /** 用量行在复制/点赞工具栏上方，与工具栏左缘对齐 */
  const llmContextRowClasses = [
    chatMessageFooterMetaTextClass,
    'w-full min-w-0',
    isWorkspaceLayout ? 'mt-1 px-0' : 'mt-1 px-1',
    ...(bubblesFullWidth ? ['!max-w-full'] : []),
  ]
    .filter(Boolean)
    .join(' ')

  const llmContextMetaLabel = message.isOwn
    ? ''
    : formatChatMessageLlmContextLabel(message.llmContext)

  const hideFooterTime =
    (isWorkspaceLayout && !!message.isOwn) || chatMessageHidesFooterTime(message)

  const hasTime =
    !hideFooterTime &&
    ((!!message.timeLabel && message.timeLabel.length > 0) ||
      (!!message.clientTimeLabel && message.clientTimeLabel.length > 0))

  const showMeta = hasTime || (message.inlineAttachmentCount ?? 0) > 0

  const outboundFlags = resolveChatMessageOutboundFlags(message)

  const showSideSendingSpinner = useOwnOutboundSendingIndicator(
    message,
    outboundFlags.sending,
    outboundSendingIndicatorDelayMs,
  )

  /** 仅在有可见状态（失败图标 / 重试图标 / 延迟后的 sending 菊花）时占位，避免 delay 期间空槽 + gap 挤窄气泡 */
  const showOwnOutboundStatus = (() => {
    if (!message.isOwn) return false
    // workspace：重试进气泡右侧轨；左侧只保留发送中菊花 / 只读失败提示
    if (isWorkspaceLayout) {
      if (outboundFlags.failedReadonly) return true
      return showSideSendingSpinner
    }
    if (outboundFlags.retryableSendFailed || outboundFlags.failedReadonly) return true
    if (message.agentProxyRetryable) return true
    return showSideSendingSpinner
  })()

  /**
   * 发送失败 / 代理重试 / 发送中时，不要再挂「从这里继续」：
   * 它绝对定位在气泡左侧，会盖住红色失败感叹号（同为 retry-line 时更像图标被换掉）。
   */
  const suppressOwnSideAction =
    outboundFlags.retryableSendFailed ||
    outboundFlags.failedReadonly ||
    !!message.agentProxyRetryable ||
    showSideSendingSpinner

  /** 状态区域 aria-role；可重试时为 button，其余为 status */
  const statusRole =
    message.agentProxyRetryable || outboundFlags.retryableSendFailed ? undefined : 'status'

  const ownOutboundAriaLabel = (() => {
    if (!message.isOwn) return undefined
    if (outboundFlags.retryableSendFailed) return texts.retryOutboundLabel
    if (message.agentProxyRetryable) return texts.retryAgentProxyLabel
    if (showSideSendingSpinner) return texts.sendingLabel
    return undefined
  })()

  function emitClick() {
    onClick?.(message)
  }

  function onOwnMessageEditStart() {
    if (!canEditOwnMessage) return
    onOwnMessageEditStartProp?.(message)
  }

  function onOwnMessageStop() {
    if (!canStopOwnMessage) return
    onStopAiReply?.(message)
  }

  function onWorkspaceOwnRetry() {
    if (canStopOwnMessage || interactionsDisabled) return
    if (outboundFlags.retryableSendFailed) {
      onRetryOutbound?.(message)
      return
    }
    onRetryAgentProxy?.(message)
  }

  function onOwnBubblesClick() {
    if (canEditOwnMessage && !hasNonCollapsedTextSelection()) {
      onOwnMessageEditStart()
      return
    }
    emitClick()
  }

  function handleOwnMessageEditSubmit(payload: { html: string; files: File[] }) {
    onOwnMessageEditSubmit?.({ message, ...payload })
  }

  function handleOwnMessageEditCancel() {
    onOwnMessageEditCancel?.(message)
  }

  function emitAttachmentPreviewOpen(payload: CwChatAttachmentPreviewOpenPayload) {
    onAttachmentPreviewOpen?.(payload)
  }

  function emitMarkdownCodeBlockCopy(
    payload: CwChatMessageMarkdownCodeBlockCopyPayload,
  ) {
    onMarkdownCodeBlockCopy?.(payload)
  }

  function emitMarkdownCodeBlockPreview(
    payload: CwChatMessageMarkdownCodeBlockPreviewPayload,
  ) {
    onMarkdownCodeBlockPreview?.(payload)
  }

  function emitMarkdownImageContextMenu(
    payload: CwChatMessageMarkdownImageContextMenuPayload,
  ) {
    onMarkdownImageContextMenu?.(payload)
  }

  function onInlineAttachmentsMetaClick() {
    if ((message.inlineAttachmentCount ?? 0) > 0) {
      onInlineAttachmentsOpen?.(message)
    }
  }

  function onForwardBundleOpenHandler(m: ChatMessage) {
    onForwardBundleOpen?.(m)
  }

  function handleKeyAction(
    action: () => void,
  ): (event: ReactKeyboardEvent<HTMLElement>) => void {
    return withKeyAction<ReactKeyboardEvent<HTMLElement>>(action)
  }

  const bubblesHandlers = {
    onQuoteNavigate,
    onForwardBundleOpen: onForwardBundleOpenHandler,
    onAttachmentPreviewOpen: emitAttachmentPreviewOpen,
    onOpenPath,
    onMarkdownCodeBlockCopy: emitMarkdownCodeBlockCopy,
    onMarkdownCodeBlockPreview: emitMarkdownCodeBlockPreview,
    onMarkdownImageContextMenu: emitMarkdownImageContextMenu,
    onMentionProfileClick,
    onChoicePick,
  } as const

  const bubblesCommonProps = {
    message,
    downloadByUrl,
    fileDownloadProgressResolver,
    revealLocalFile,
    mediaBubbleMaxSide,
    bubblesFullWidth,
    markdownCodeBlockPreviewLanguages,
    peerBubbleAppearance,
    layoutVariant,
    mentionLabelResolver,
    mentionProfileResolver,
    mentionAvatarFallbackSrc,
    mentionProfileClickable: !interactionsDisabled,
    walletRedEnvelopeIconSrc,
    walletRedEnvelopeTexts,
    walletTransferTexts,
    forwardBundleTexts,
    viewerUserId,
    walletTransferProfileResolver,
    conversationIsMultiParty: showPeerSenderInMultiParty,
    ...bubblesHandlers,
  }

  const metaNode = (nodeClassName: string): ReactNode => (
    <div className={nodeClassName}>
      {(message.inlineAttachmentCount ?? 0) > 0 ? (
        <div
          role="button"
          tabIndex={0}
          className={messageCellBase.inlineAttachmentMetaBtn}
          title={t('commonChatCell.cell.inlineAttachmentsTitle', {
            count: message.inlineAttachmentCount,
          })}
          aria-label={t('commonChatCell.cell.inlineAttachmentsAria')}
          onClick={(event) => {
            event.stopPropagation()
            onInlineAttachmentsMetaClick()
          }}
          onKeyDown={handleKeyAction(onInlineAttachmentsMetaClick)}
        >
          <CwIcon
            aria-hidden="true"
            name="common--action--link-line"
            prefix="icon"
            size={0.875}
            className="inline-flex shrink-0 text-current"
          />
          <span className={inlineAttachmentCountClass}>
            {message.inlineAttachmentCount}
          </span>
        </div>
      ) : null}
      {!hideFooterTime && message.timeLabel ? (
        <span>{message.timeLabel}</span>
      ) : null}
      {!hideFooterTime &&
      message.clientTimeLabel &&
      message.clientTimeLabel.length > 0 ? (
        <span className="ml-1 opacity-70">
          {texts.clientTimeLocalPrefix}
          {message.clientTimeLabel}
          {texts.clientTimeLocalSuffix}
        </span>
      ) : null}
    </div>
  )

  const assistantActionsNode = showAssistantActionsForMessage ? (
    <CwChatMessageCellAssistantActions
      className={llmContextMetaLabel ? '!pt-1' : undefined}
      message={message}
      disabled={assistantActionsDisabledForMessage}
      revealOnHover={assistantActionsRevealOnHover === true}
      feedbackVote={assistantFeedbackVoteForMessage}
      speechPlaying={assistantSpeechPlayingForMessage}
      shareSlot={assistantShareSlot?.({ message })}
      onSpeech={onAssistantActionSpeech}
      onCopy={onAssistantActionCopy}
      onFeedback={onAssistantActionFeedback}
    />
  ) : null

  return (
    <div
      {...rest}
      className={[
        messageCellBase.row,
        message.isOwn && !isWorkspaceLayout ? 'items-end' : 'items-start',
        isWorkspaceLayout && !message.isOwn ? 'px-2' : '',
        'group/msg',
        assistantFooterHot ? 'is-asst-footer-hot' : '',
        interactionsDisabled
          ? 'pointer-events-none [&_*]:pointer-events-none'
          : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerMove={(event) => {
        onAssistantFooterPointerMove(event)
        onPointerMove?.(event)
      }}
      onPointerLeave={(event) => {
        onAssistantFooterPointerLeave()
        onPointerLeave?.(event)
      }}
      onPointerCancel={(event) => {
        onAssistantFooterPointerLeave()
        onPointerCancel?.(event)
      }}
    >
      {showPeerHeader ? (
        <CwChatMessageCellPeer
          state={{
            message,
            peerAvatarFallbackSrc,
            collapsed,
            hidePeerAvatarColumn,
            peerSenderHeaderCollapseMode,
            peerSenderNameClickable,
            peerAvatarOpensProfile,
            peerSenderProfileAriaLabel,
            peerSenderNameAriaLabel,
            llmContextMetaLabel,
            llmContextRowClasses,
            metaPeerClasses,
            bubblesCommonProps,
            metaNode: showMeta ? metaNode(metaPeerClasses) : null,
            assistantActionsNode,
          }}
          actions={{
            onSenderHeaderClick: onPeerSenderHeaderClick,
            onBubblesClick: emitClick,
          }}
        />
      ) : message.isOwn ? (
        <CwChatMessageCellOwn
          state={{
            message,
            texts,
            isWorkspaceLayout,
            ownMessageEditing,
            canStopOwnMessage,
            showSideSendingSpinner,
            ownOutboundSendFailed: outboundFlags.retryableSendFailed,
            ownOutboundFailedReadonly: outboundFlags.failedReadonly,
            workspaceOwnRetryUrgent: outboundFlags.retryUrgent,
            workspaceOwnRetryAriaLabel: outboundFlags.retryableSendFailed
              ? texts.retryOutboundLabel
              : texts.retryAgentProxyLabel,
            statusRole,
            ownOutboundAriaLabel,
            ownHugStackWidth,
            ownOutboundRowClass,
            ownBubbleColumnClass,
            ownEditMentionAvatarFallbackSrc,
            mentionItems,
            bubblesCommonProps,
            metaNode: showMeta ? metaNode(metaOwnClasses) : null,
            ownSideActionSlot,
            suppressOwnSideAction,
            showOwnOutboundStatus,
          }}
          actions={{
            onQuoteNavigate: () => {
              const id = message.replyToMessageId
              if (id) onQuoteNavigate?.(String(id))
            },
            onBubblesClick: onOwnBubblesClick,
            onEditSubmit: handleOwnMessageEditSubmit,
            onEditCancel: handleOwnMessageEditCancel,
            onStopReply: onOwnMessageStop,
            onWorkspaceRetry: onWorkspaceOwnRetry,
            onRetryOutbound: () => onRetryOutbound?.(message),
            onRetryAgentProxy: () => onRetryAgentProxy?.(message),
            onAttachmentPreviewOpen: emitAttachmentPreviewOpen,
            onKeyAction: handleKeyAction,
          }}
        />
      ) : (
        <>
          <CwChatMessageCellBubbles {...bubblesCommonProps} onClick={emitClick} />
          {llmContextMetaLabel ? (
            <div className={llmContextRowClasses}>{llmContextMetaLabel}</div>
          ) : null}
          {assistantActionsNode}
          {showMeta ? metaNode(metaPeerClasses) : null}
        </>
      )}
    </div>
  )
}

export default CwChatMessageCell