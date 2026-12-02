import { useMemo } from 'react'
import { CwAvatar } from '../CwAvatar'
import { CwIcon } from '../CwIcon'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'
import {
  chatMessageColumnTitleClass,
  imChatClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import {
  chatNavBarActionIconStyles,
  chatNavBarIconButtonClass,
} from '@zengchaowu/ui-shared/constants/chat/chatNavBarStyles'
import type { CwChatMessageColumnHeaderProps } from './types'
import { useCommonChatCellText as useCwText } from '../../i18n/domains/commonChatCell'

/** 消息列顶栏头像（略小于会话列表行 44px，与会话设置成员格 40px 接近） */
const chatConversationHeaderAvatarSize = 2.25

/** 消息列顶栏：多选态 / 会话信息 / 自定义标题三态 */
export default function CwChatMessageColumnHeader({
  mode,
  conversation = null,
  headerTitle = '',
  showHeaderBack = true,
  showConversationManage = false,
  messageSelectionActive = false,
  selectedMessageIds = [],
  totalMessagesCount = 0,
  navbarBackground = true,
  onBack,
  onConversationManage,
  onExitSelection,
  onToggleSelectAll,
}: CwChatMessageColumnHeaderProps) {
  const t = useCwText()

  const conversationHeaderAvatarSrc = useMemo(() => {
    if (!conversation) return undefined
    const s = conversation.avatar?.trim()
    return s && s.length > 0 ? s : undefined
  }, [conversation])

  const isSelectAll =
    selectedMessageIds.length === totalMessagesCount && totalMessagesCount > 0

  if (mode === 'none') return null

  return (
    <div
      className={[
        'box-border flex h-14 min-w-0 shrink-0 items-center justify-between gap-2 overflow-hidden px-4',
        navbarBackground ? 'bg-[var(--chat-navbar-bg)]' : '',
        imChatClass.chatMessageColumnHeader,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {messageSelectionActive ? (
        <>
          <button
            type="button"
            className="shrink-0 rounded-md px-2 py-1.5 text-sm text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)]"
            onClick={() => onExitSelection?.()}
          >
            {t('commonChatCell.columnHeader.cancel')}
          </button>
          <p className="m-0 min-w-0 flex-1 truncate text-center text-sm text-[var(--text-color-primary)]">
            {t('commonChatCell.columnHeader.selectedCount', {
              count: selectedMessageIds.length,
            })}
          </p>
          <button
            type="button"
            className="shrink-0 rounded-md px-2 py-1.5 text-sm text-[var(--brand-color-6)] hover:bg-[var(--bg-color-component-hover)]"
            onClick={() => onToggleSelectAll?.()}
          >
            {isSelectAll
              ? t('commonChatCell.columnHeader.unselectAll')
              : t('commonChatCell.columnHeader.selectAll')}
          </button>
        </>
      ) : mode === 'conversation' && conversation ? (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <CwAvatar
              className="shrink-0"
              src={conversationHeaderAvatarSrc}
              fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
              text={conversation.name}
              shape="square"
              appearance="ring-bordered"
              size={chatConversationHeaderAvatarSize}
            />
            <div className="flex min-w-0 flex-col gap-0.5">
              <h3 className={['m-0', chatMessageColumnTitleClass].join(' ')}>
                {conversation.name}
              </h3>
              <p className="m-0 text-xs leading-none text-[var(--text-color-secondary)]">
                {chatConversationIsMultiParty(conversation)
                  ? t('commonChatCell.columnHeader.memberCount', {
                      count: conversation.memberCount,
                    })
                  : conversation.isOnline
                    ? t('commonChatCell.columnHeader.online')
                    : t('commonChatCell.columnHeader.offline')}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {showConversationManage ? (
              <button
                type="button"
                className={chatNavBarIconButtonClass}
                aria-label={t('commonChatCell.columnHeader.conversationSettings')}
                onClick={() => onConversationManage?.()}
              >
                <CwIcon
                  name="common--action--more-line"
                  prefix="icon"
                  size={chatNavBarActionIconStyles.size ?? 1}
                  className={chatNavBarActionIconStyles.class}
                />
              </button>
            ) : null}
          </div>
        </>
      ) : mode === 'custom' ? (
        <>
          <div className="flex min-w-0 flex-1 items-center gap-2">
            {showHeaderBack ? (
              <button
                type="button"
                className={chatNavBarIconButtonClass}
                onClick={() => onBack?.()}
              >
                <CwIcon
                  name="common--dir--arrow-left-line"
                  prefix="icon"
                  size={chatNavBarActionIconStyles.size ?? 1}
                  className={chatNavBarActionIconStyles.class}
                />
              </button>
            ) : null}
            <h3
              className={['m-0 min-w-0 flex-1', chatMessageColumnTitleClass].join(
                ' ',
              )}
            >
              {headerTitle}
            </h3>
          </div>
          <div className="flex shrink-0 items-center gap-0.5">
            {showConversationManage ? (
              <button
                type="button"
                className={chatNavBarIconButtonClass}
                aria-label={t('commonChatCell.columnHeader.conversationSettings')}
                onClick={() => onConversationManage?.()}
              >
                <CwIcon
                  name="common--action--more-line"
                  prefix="icon"
                  size={chatNavBarActionIconStyles.size ?? 1}
                  className={chatNavBarActionIconStyles.class}
                />
              </button>
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}