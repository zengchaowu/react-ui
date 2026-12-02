import { useMemo } from 'react'
import { CW_CHAT_AVATAR_PROPS } from '@zengchaowu/ui-shared/components/CwAvatar/cwAvatarPresets'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import {
  contactsInviteMembersRowSelectedBgClass,
  contactsInviteMembersRowTitleClass,
  contactsInviteMembersRowTitleSelectedClass,
  contactsWeChatRowDividerClass,
  contactsWeChatRowLayoutClass,
  contactsWeChatRowTitleClass,
} from '@zengchaowu/ui-shared/constants/chat/contactsViewWeChatStyles'
import CwAvatar from '../CwAvatar/CwAvatar'
import CwIcon from '../CwIcon/CwIcon'
import type { BsContactsViewContactRowProps } from './types'

/** 通讯录联系人行：头像 + 名称，compact 密度用于会话设置「添加成员」 */
export default function BsContactsViewContactRow({
  label,
  avatarUrl,
  selected = false,
  showSelectIndicator = false,
  density = 'default',
  onClick,
}: BsContactsViewContactRowProps) {
  const isCompact = density === 'compact'

  const rowClass = useMemo(() => {
    const rowBgClass = !selected
      ? 'bg-[var(--chat-ding-sidebar-bg)]'
      : isCompact
        ? contactsInviteMembersRowSelectedBgClass
        : 'bg-[var(--chat-ding-row-selected-bg)]'
    return [
      contactsWeChatRowLayoutClass,
      isCompact ? 'min-h-[2.625rem] gap-2 px-3' : '',
      contactsWeChatRowDividerClass,
      rowBgClass,
    ].join(' ')
  }, [isCompact, selected])

  const avatarStyles = useMemo(
    () => ({
      ...CW_CHAT_AVATAR_PROPS,
      size: isCompact ? 2 : 2.75,
      className: 'shrink-0',
    }),
    [isCompact],
  )

  const titleClass = isCompact
    ? selected
      ? contactsInviteMembersRowTitleSelectedClass
      : contactsInviteMembersRowTitleClass
    : contactsWeChatRowTitleClass

  return (
    <button type="button" className={rowClass} onClick={() => onClick?.()}>
      <CwAvatar
        src={avatarUrl}
        fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
        text={label}
        {...avatarStyles}
      />
      <span className={[titleClass, 'text-left'].filter(Boolean).join(' ')}>
        {label}
      </span>
      {showSelectIndicator && selected ? (
        <CwIcon
          name="common--status--select-line"
          prefix="icon"
          className="shrink-0 text-[var(--brand-color-6)]"
          size={isCompact ? 1 : 1.125}
        />
      ) : null}
    </button>
  )
}