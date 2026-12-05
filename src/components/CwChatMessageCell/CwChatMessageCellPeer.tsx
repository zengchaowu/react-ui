import type { ReactNode } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import CwAvatar from '../CwAvatar/CwAvatar'
import { CW_CHAT_AVATAR_PROPS } from '@zengchaowu/ui-shared/components/CwAvatar/cwAvatarPresets'
import CwChatMessageCellBubbles from './CwChatMessageCellBubbles'
import CwIcon from '../CwIcon/CwIcon'
import type { CwChatMessageCellBubblesProps } from './CwChatMessageCellBubbles'
import { chatMessageMetaTextClass } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageTypography'

const peerSenderNameClass = `${chatMessageMetaTextClass} leading-none text-[var(--text-color-placeholder)]`

/** 对端消息分支（多人会话头部 + 气泡 + 用量行 + 助手操作栏 + 时间行）的展示态 */
export interface CwChatMessageCellPeerState {
  message: ChatMessage
  peerAvatarFallbackSrc: string
  collapsed: boolean
  hidePeerAvatarColumn: boolean
  peerSenderHeaderCollapseMode: boolean
  peerSenderNameClickable: boolean
  peerAvatarOpensProfile: boolean
  peerSenderProfileAriaLabel: string
  peerSenderNameAriaLabel: string
  llmContextMetaLabel: string
  llmContextRowClasses: string
  metaPeerClasses: string
  bubblesCommonProps: Omit<CwChatMessageCellBubblesProps, 'onClick'>
  /** 时间 / 内联附件计数行 */
  metaNode: ReactNode
  /** 助手操作栏（点赞 / 复制 / 朗读 / 分享） */
  assistantActionsNode: ReactNode
}

/** 对端消息分支的回调 */
export interface CwChatMessageCellPeerActions {
  onSenderHeaderClick: () => void
  onBubblesClick: () => void
}

/**
 * 消息单元格的「对端消息」分支：头像列 + 发送者名 + 气泡栈。
 * 折叠态只渲染头部，不渲染气泡。
 */
export default function CwChatMessageCellPeer({
  state,
  actions,
}: {
  state: CwChatMessageCellPeerState
  actions: CwChatMessageCellPeerActions
}) {
  const {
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
    metaNode,
    assistantActionsNode,
  } = state
  const { onSenderHeaderClick, onBubblesClick } = actions

  return (
    <div className="flex w-full max-w-full flex-row items-start gap-2">
      {!hidePeerAvatarColumn ? (
        <div
          role={peerAvatarOpensProfile ? 'button' : undefined}
          tabIndex={peerAvatarOpensProfile ? 0 : undefined}
          data-cw-peer-avatar=""
          className={[
            'mt-0.5 shrink-0 rounded-[var(--radius-default)] border-0 bg-transparent p-0 outline-none',
            peerAvatarOpensProfile
              ? 'cursor-pointer focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-0'
              : '',
          ]
            .filter(Boolean)
            .join(' ')}
          aria-label={peerAvatarOpensProfile ? peerSenderProfileAriaLabel : undefined}
          onClick={(event) => {
            event.stopPropagation()
            if (peerAvatarOpensProfile) onSenderHeaderClick()
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return
            event.preventDefault()
            event.stopPropagation()
            if (peerAvatarOpensProfile) onSenderHeaderClick()
          }}
        >
          <CwAvatar
            src={message.sender.avatar}
            {...CW_CHAT_AVATAR_PROPS}
            fallbackSrc={peerAvatarFallbackSrc}
            text={message.sender.name}
            size={2.25}
          />
        </div>
      ) : null}
      <div
        className={[
          'flex min-w-0 max-w-full flex-col gap-1 overflow-hidden',
          hidePeerAvatarColumn ? 'w-full min-w-0' : 'min-w-0 flex-1',
        ].join(' ')}
      >
        {peerSenderNameClickable ? (
          <button
            type="button"
            data-cw-peer-avatar=""
            className={[
              'inline-flex max-w-full items-center gap-0.5 truncate border-0 bg-transparent p-0 text-left outline-none hover:text-[var(--text-color-primary)] focus-visible:ring-1 focus-visible:ring-[var(--focus-ring)] focus-visible:ring-offset-0',
              peerSenderNameClass,
            ].join(' ')}
            aria-expanded={peerSenderHeaderCollapseMode ? !collapsed : undefined}
            aria-label={peerSenderNameAriaLabel}
            onClick={(event) => {
              event.stopPropagation()
              onSenderHeaderClick()
            }}
          >
            <span className="truncate">{message.sender.name}</span>
            {peerSenderHeaderCollapseMode ? (
              <CwIcon
                name={
                  collapsed
                    ? 'common--dir--arrow-right-line'
                    : 'common--dir--arrow-down-line'
                }
                prefix="icon"
                size={0.875}
                className="inline-flex shrink-0 text-[var(--text-color-placeholder)]"
              />
            ) : null}
          </button>
        ) : (
          <span className={['max-w-full truncate text-left', peerSenderNameClass].join(' ')}>
            {message.sender.name}
          </span>
        )}
        {!collapsed ? (
          <>
            <CwChatMessageCellBubbles {...bubblesCommonProps} onClick={onBubblesClick} />
            {llmContextMetaLabel ? (
              <div className={llmContextRowClasses}>{llmContextMetaLabel}</div>
            ) : null}
            {assistantActionsNode}
            {metaNode}
          </>
        ) : null}
      </div>
    </div>
  )
}