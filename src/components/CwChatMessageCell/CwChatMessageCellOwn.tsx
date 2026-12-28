import type { ComponentProps, ReactNode } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatMessageCellTexts } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageCellBubblesProps } from './CwChatMessageCellBubbles'
import CwChatMessageCellBubbles from './CwChatMessageCellBubbles'
import CwChatMessageOwnEdit from './CwChatMessageOwnEdit'
import CwChatMessageQuote from '../CwChatMessageQuote/CwChatMessageQuote'
import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import CwTooltip from '../CwTooltip/CwTooltip'
import {
  CHAT_CARD_BUBBLE_BODY_INNER_CLASS,
  CHAT_CARD_BUBBLE_WRAPPER_CLASS,
  chatCardBubbleWrapperMaxWidthStyle,
} from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleLayout'
import { messageCellBase } from './styles'
import {
  OWN_MESSAGE_RETRY_ICON_SIZE,
  OWN_MESSAGE_STOP_ICON_SIZE,
  ownBubbleRetryActionClass,
  ownBubbleRetryUrgentClass,
  ownBubbleStopActionClass,
  ownOutboundStatusIconButtonClass,
  workspaceOwnActionRailClass,
  workspaceOwnChromeBodyClass,
  workspaceOwnChromeClass,
} from './chatMessageCellOwnChrome'

const ownQuoteBubbleWrapperMaxWidthStyle = chatCardBubbleWrapperMaxWidthStyle()

/** 己方消息分支的展示态（父级计算后整体传入） */
export interface CwChatMessageCellOwnState {
  message: ChatMessage
  texts: CwChatMessageCellTexts
  isWorkspaceLayout: boolean
  ownMessageEditing: boolean
  canStopOwnMessage: boolean
  showSideSendingSpinner: boolean
  ownOutboundSendFailed: boolean
  ownOutboundFailedReadonly: boolean
  workspaceOwnRetryUrgent: boolean
  workspaceOwnRetryAriaLabel: string
  statusRole: 'status' | undefined
  ownOutboundAriaLabel: string | undefined
  ownHugStackWidth: boolean
  ownOutboundRowClass: string
  ownBubbleColumnClass: string
  ownEditMentionAvatarFallbackSrc: string
  mentionItems: ComponentProps<typeof CwChatMessageOwnEdit>['mentionItems']
  /** 左侧状态槽是否占位（失败图标 / 重试图标 / 发送中菊花） */
  showOwnOutboundStatus: boolean
  /** 气泡公共 props（下载 / 提及 / 钱包含等，父级聚合） */
  bubblesCommonProps: Omit<CwChatMessageCellBubblesProps, 'hugStackWidth' | 'hideQuotePreview' | 'onClick' | 'ownSideActionSlot' | 'embedInOwnChrome'>
  /** 时间 / 内联附件计数行 */
  metaNode: ReactNode
  /** 「从这里继续」侧边动作插槽 */
  ownSideActionSlot: ((payload: { message: ChatMessage }) => ReactNode) | undefined
  suppressOwnSideAction: boolean
}

/** 己方消息分支的回调 */
export interface CwChatMessageCellOwnActions {
  onQuoteNavigate: () => void
  onBubblesClick: () => void
  onEditSubmit: (payload: { html: string; files: File[] }) => void
  onEditCancel: () => void
  onStopReply: () => void
  onWorkspaceRetry: () => void
  onRetryOutbound: () => void
  onRetryAgentProxy: () => void
  onAttachmentPreviewOpen: CwChatMessageCellBubblesProps['onAttachmentPreviewOpen']
  onKeyAction: (
    action: () => void,
  ) => (event: ReactKeyboardEvent<HTMLElement>) => void
}

/**
 * 消息单元格的「己方消息」分支：气泡、发送态、编辑态与 workspace 操作轨。
 *
 * 状态 / 动作整体以两个对象传入，父级只负责计算与编排。
 */
export default function CwChatMessageCellOwn({
  state,
  actions,
}: {
  state: CwChatMessageCellOwnState
  actions: CwChatMessageCellOwnActions
}) {
  const {
    message,
    texts,
    isWorkspaceLayout,
    ownMessageEditing,
    canStopOwnMessage,
    showSideSendingSpinner,
    ownOutboundSendFailed,
    ownOutboundFailedReadonly,
    workspaceOwnRetryUrgent,
    workspaceOwnRetryAriaLabel,
    statusRole,
    ownOutboundAriaLabel,
    ownHugStackWidth,
    ownOutboundRowClass,
    ownBubbleColumnClass,
    ownEditMentionAvatarFallbackSrc,
    mentionItems,
    showOwnOutboundStatus,
    bubblesCommonProps,
    metaNode,
    ownSideActionSlot,
    suppressOwnSideAction,
  } = state
  const {
    onQuoteNavigate,
    onBubblesClick,
    onEditSubmit,
    onEditCancel,
    onStopReply,
    onWorkspaceRetry,
    onRetryOutbound,
    onRetryAgentProxy,
    onAttachmentPreviewOpen,
    onKeyAction,
  } = actions

  function onContextAttachmentClick(
    ctxIndex: number,
  ): void {
    const attachments = message.contextAttachments ?? []
    if (!attachments.length) return
    onAttachmentPreviewOpen?.({
      items: attachments.map((item, index) => ({
        key: item.url || `ctx-${index}`,
        src: item.url,
        alt: item.name || '',
      })),
      initialIndex: ctxIndex,
      chatMessageId: String(message.id),
    })
  }

  return (
    <div
      className={[
        'flex w-full max-w-full flex-col gap-1',
        isWorkspaceLayout ? 'items-stretch' : 'items-end',
      ].join(' ')}
    >
      {/* 发送态/失败态/重试态在气泡左侧（文档流），与微信一致 */}
      <div
        className={[
          'flex w-full max-w-full min-w-0',
          isWorkspaceLayout ? 'justify-start' : 'justify-end',
        ].join(' ')}
      >
        <div
          className={[
            ownBubbleColumnClass,
            'flex min-w-0 max-w-full flex-col gap-1',
            isWorkspaceLayout ? 'items-stretch' : 'items-end',
          ].join(' ')}
        >
          {message.contextAttachments?.length ? (
            <div className="flex max-w-full flex-wrap items-center justify-end gap-1">
              {message.contextAttachments.map((ctxIcon, ctxIndex) => (
                <button
                  key={`ctx-${ctxIndex}`}
                  type="button"
                  className="h-6 w-6 shrink-0 cursor-zoom-in overflow-hidden rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] p-0.5"
                  title={ctxIcon.name || ''}
                  aria-label={ctxIcon.name || ''}
                  onClick={(event) => {
                    event.stopPropagation()
                    onContextAttachmentClick(ctxIndex)
                  }}
                >
                  <img
                    src={ctxIcon.url}
                    alt={ctxIcon.name || ''}
                    className="h-full w-full object-contain"
                  />
                </button>
              ))}
            </div>
          ) : null}
          {message.quotePreview ? (
            <div
              className={[
                CHAT_CARD_BUBBLE_WRAPPER_CLASS,
                isWorkspaceLayout ? 'justify-start' : 'ml-auto justify-end',
              ].join(' ')}
              style={ownQuoteBubbleWrapperMaxWidthStyle}
            >
              <CwChatMessageQuote
                preview={message.quotePreview}
                navigable={!!message.replyToMessageId && !message.quotePreview.missing}
                className={CHAT_CARD_BUBBLE_BODY_INNER_CLASS}
                onNavigate={onQuoteNavigate}
              />
            </div>
          ) : null}
          <div className={ownOutboundRowClass}>
            {showOwnOutboundStatus ? (
              <div
                className={[
                  messageCellBase.ownOutboundStatusSlot,
                  message.status === 'failed' ||
                  message.agentProxyRetryable ||
                  ownOutboundSendFailed ||
                  ownOutboundFailedReadonly
                    ? 'pointer-events-auto'
                    : 'pointer-events-none',
                ].join(' ')}
                role={statusRole}
                aria-label={ownOutboundAriaLabel}
              >
                {showSideSendingSpinner ? (
                  <div className="inline-flex h-7 w-7 shrink-0 items-center justify-center">
                    <CwLoading type="spinner" size="small" />
                  </div>
                ) : message.agentProxyRetryable ? (
                  <CwTooltip
                    content={message.agentProxyError || texts.agentProxyFailedHint}
                    placement="left"
                    showDelay={500}
                    appearance="inline"
                    className="inline-flex w-auto max-w-none shrink-0 items-center justify-center"
                    triggerSlot={
                      <div
                        role="button"
                        tabIndex={0}
                        className={ownOutboundStatusIconButtonClass}
                        aria-label={texts.retryAgentProxyLabel}
                        onClick={(event) => {
                          event.stopPropagation()
                          onRetryAgentProxy()
                        }}
                        onKeyDown={onKeyAction(onRetryAgentProxy)}
                      >
                        <CwIcon
                          name="chat--msg--retry-line"
                          prefix="icon"
                          size={1.125}
                          className="inline-flex items-center justify-center"
                        />
                      </div>
                    }
                  />
                ) : ownOutboundSendFailed ? (
                  <CwTooltip
                    content={message.outboundError || texts.outboundFailedHint}
                    placement="left"
                    showDelay={500}
                    appearance="inline"
                    className="inline-flex w-auto max-w-none shrink-0 items-center justify-center"
                    triggerSlot={
                      <div
                        role="button"
                        tabIndex={0}
                        className={ownOutboundStatusIconButtonClass}
                        aria-label={texts.retryOutboundLabel}
                        onClick={(event) => {
                          event.stopPropagation()
                          onRetryOutbound()
                        }}
                        onKeyDown={onKeyAction(onRetryOutbound)}
                      >
                        <CwIcon
                          name="common--status--info-filled"
                          prefix="icon"
                          size={1.125}
                          className="inline-flex items-center justify-center"
                        />
                      </div>
                    }
                  />
                ) : ownOutboundFailedReadonly ? (
                  <CwTooltip
                    content={message.outboundError || texts.sendFailedLabel}
                    placement="left"
                    showDelay={500}
                    appearance="inline"
                    className="inline-flex w-auto max-w-none shrink-0 items-center justify-center"
                    triggerSlot={
                      <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center text-[var(--error-color-6)]">
                        <CwIcon
                          name="common--status--info-filled"
                          prefix="icon"
                          size={1.125}
                          className="inline-flex items-center justify-center"
                          texts={{ label: texts.sendFailedLabel }}
                        />
                      </span>
                    }
                  />
                ) : null}
              </div>
            ) : null}
            <div
              className={[
                'relative min-w-0',
                !!message.isOwn &&
                  !ownMessageEditing &&
                  isWorkspaceLayout &&
                  'group/own-bubble',
                isWorkspaceLayout ? 'flex-1' : 'w-fit max-w-full shrink-0',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {ownMessageEditing ? (
                <CwChatMessageOwnEdit
                  initialHtml={message.content ?? ''}
                  mentionItems={mentionItems}
                  mentionAvatarFallbackSrc={ownEditMentionAvatarFallbackSrc}
                  onSubmit={onEditSubmit}
                  onCancel={onEditCancel}
                />
              ) : isWorkspaceLayout ? (
                <div className={workspaceOwnChromeClass}>
                  {/* 空白处 / 内边距也等同点正文：链接与按钮保持原行为 */}
                  <div
                    className={workspaceOwnChromeBodyClass}
                    onClick={(event) => {
                      const target = event.target
                      if (
                        target instanceof Element &&
                        target.closest('a, button, [role="button"]')
                      ) {
                        return
                      }
                      onBubblesClick()
                    }}
                  >
                    {message.contextAttachments?.length ? (
                      <div className="mb-1.5 flex flex-wrap items-center gap-1">
                        {message.contextAttachments.map((ctxIcon, ctxIndex) => (
                          <img
                            key={`ctx-${ctxIndex}`}
                            src={ctxIcon.url}
                            alt={ctxIcon.name || ''}
                            title={ctxIcon.name || ''}
                            className="h-6 w-6 shrink-0 rounded border border-[var(--border-color)] bg-[var(--bg-color-container)] object-contain p-0.5"
                          />
                        ))}
                      </div>
                    ) : null}
                    <CwChatMessageCellBubbles
                      {...bubblesCommonProps}
                      hugStackWidth={ownHugStackWidth}
                      hideQuotePreview={!!message.quotePreview}
                      embedInOwnChrome
                      onClick={onBubblesClick}
                    />
                  </div>
                  <div
                    className={[workspaceOwnActionRailClass, 'items-center'].join(' ')}
                  >
                    {canStopOwnMessage ? (
                      <button
                        type="button"
                        className={ownBubbleStopActionClass}
                        aria-label={texts.stopOwnMessageReplyLabel}
                        onClick={(event) => {
                          event.stopPropagation()
                          onStopReply()
                        }}
                      >
                        <CwIcon
                          name="common--status--stop-filled"
                          prefix="icon"
                          size={OWN_MESSAGE_STOP_ICON_SIZE}
                        />
                      </button>
                    ) : workspaceOwnRetryUrgent ? (
                      <div
                        role="button"
                        tabIndex={0}
                        className={[
                          ownBubbleRetryActionClass,
                          ownBubbleRetryUrgentClass,
                        ].join(' ')}
                        aria-label={workspaceOwnRetryAriaLabel}
                        onClick={(event) => {
                          event.stopPropagation()
                          onWorkspaceRetry()
                        }}
                        onKeyDown={onKeyAction(onWorkspaceRetry)}
                      >
                        <CwIcon
                          name="chat--msg--retry-line"
                          prefix="icon"
                          size={OWN_MESSAGE_RETRY_ICON_SIZE}
                        />
                      </div>
                    ) : ownSideActionSlot ? (
                      ownSideActionSlot({ message })
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        className={ownBubbleRetryActionClass}
                        aria-label={workspaceOwnRetryAriaLabel}
                        onClick={(event) => {
                          event.stopPropagation()
                          onWorkspaceRetry()
                        }}
                        onKeyDown={onKeyAction(onWorkspaceRetry)}
                      >
                        <CwIcon
                          name="chat--msg--retry-line"
                          prefix="icon"
                          size={OWN_MESSAGE_RETRY_ICON_SIZE}
                        />
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <CwChatMessageCellBubbles
                  {...bubblesCommonProps}
                  hugStackWidth={ownHugStackWidth}
                  hideQuotePreview={!!message.quotePreview}
                  ownSideActionSlot={
                    ownSideActionSlot && !suppressOwnSideAction
                      ? ownSideActionSlot
                      : undefined
                  }
                  onClick={onBubblesClick}
                />
              )}
            </div>
          </div>
        </div>
      </div>
      <div
        className={[
          'flex w-full min-w-0 flex-col gap-1',
          isWorkspaceLayout ? 'items-start' : 'items-end',
        ].join(' ')}
      >
        {metaNode}
      </div>
    </div>
  )
}