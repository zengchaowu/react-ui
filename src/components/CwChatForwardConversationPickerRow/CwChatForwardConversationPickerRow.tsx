import { CwAvatar } from '../CwAvatar'
import {
  CwSwipeRow,
  CW_SWIPE_ROW_CHAT_FORWARD_DIVIDER_INSET_CLASS,
} from '../CwSwipeRow'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import type { CwChatForwardConversationPickerRowProps } from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

const avatarSize = 2.25

/** 转发目标会话行：方形环头像 + 名称 + 时间，选中态高亮 */
export default function CwChatForwardConversationPickerRow({
  name,
  time,
  avatar,
  selected = false,
  showBodyInsetDivider = false,
  onClick,
}: CwChatForwardConversationPickerRowProps) {
  const t = useCwText()

  const avatarSrc = (() => {
    const s = avatar?.trim()
    return s && s.length > 0 ? s : undefined
  })()

  const avatarFallbackText =
    name?.trim() || t('commonChatShell.conversation.avatarFallback')

  const rowRootClass = [
    'conversation-cell relative flex min-h-[2.75rem] w-full min-w-0 cursor-pointer items-center gap-2.5 px-3 py-2 transition-colors duration-100 max-md:select-none',
    selected
      ? 'bg-[var(--chat-ding-row-selected-bg)]'
      : 'bg-[var(--chat-ding-sidebar-bg)] hover:bg-[var(--chat-ding-row-hover-bg)]',
  ].join(' ')

  return (
    <CwSwipeRow
      contentClass={rowRootClass}
      showBodyInsetDivider={showBodyInsetDivider}
      bodyInsetDividerClass={CW_SWIPE_ROW_CHAT_FORWARD_DIVIDER_INSET_CLASS}
      onClick={() => onClick?.()}
    >
      <div className="relative shrink-0 flex items-center">
        <CwAvatar
          src={avatarSrc}
          fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
          text={avatarFallbackText}
          shape="square"
          appearance="ring-bordered"
          size={avatarSize}
        />
      </div>
      <div className="min-w-0 flex flex-1 items-center justify-between gap-2 overflow-hidden">
        <span className="min-w-0 truncate [font-size:var(--chat-conversation-title-font-size)] leading-snug text-[var(--text-color-primary)]">
          {name}
        </span>
        <span className="shrink-0 [font-size:var(--chat-conversation-list-secondary-font-size)] tabular-nums leading-none text-[var(--text-color-placeholder)]">
          {time}
        </span>
      </div>
    </CwSwipeRow>
  )
}