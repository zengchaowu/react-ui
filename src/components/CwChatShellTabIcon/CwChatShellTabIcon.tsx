import { useMemo } from 'react'
import CwIcon from '../CwIcon/CwIcon'
import CwAvatar from '../CwAvatar/CwAvatar'
import { CW_CHAT_SHELL_MINE_AVATAR_SIZE } from '@zengchaowu/ui-shared/components/CwChatShell/constants'
import { CW_CHAT_AVATAR_PROPS } from '@zengchaowu/ui-shared/components/CwAvatar/cwAvatarPresets'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import type { CwChatShellTabIconProps } from './types'

/** 壳层 Tab 图标：`useMineAvatar` 时渲染「我的」头像，否则渲染 iconfont */
export default function CwChatShellTabIcon({
  item,
  active,
  iconStyles,
  mineAvatarSrc = '',
  mineAvatarText = '',
  mineAvatarFallbackSrc = '',
  mineAvatarSize = CW_CHAT_SHELL_MINE_AVATAR_SIZE,
  minePlaceholderText = '',
  minePlaceholderClass = '',
  avatarBadgeSlot,
  avatarOverlaySlot,
}: CwChatShellTabIconProps) {
  const t = useCwText()
  const meText = t('commonChatShell.shell.me')

  const resolvedIconName = useMemo(() => {
    if (active && item.iconActiveName) return item.iconActiveName
    return item.iconName || ''
  }, [active, item.iconActiveName, item.iconName])

  if (item.useMineAvatar) {
    return (
      <span
        className={[
          'relative inline-flex shrink-0 overflow-visible rounded-[var(--radius-default)] align-middle leading-none',
          active && 'ring-2 ring-[var(--brand-color-6)]',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {mineAvatarSrc || mineAvatarFallbackSrc || !minePlaceholderText ? (
          <CwAvatar
            {...CW_CHAT_AVATAR_PROPS}
            size={mineAvatarSize}
            className="shrink-0"
            src={mineAvatarSrc}
            fallbackSrc={mineAvatarFallbackSrc}
            text={mineAvatarText || meText}
            texts={{ defaultAlt: meText }}
            badge={avatarBadgeSlot}
          />
        ) : (
          <span
            className={[
              'flex h-8 w-8 items-center justify-center rounded-[var(--radius-default)] bg-gradient-to-br from-[var(--brand-color-special)] to-[var(--brand-color-6)] text-xs font-semibold text-[var(--text-color-anti)]',
              minePlaceholderClass,
            ]
              .filter(Boolean)
              .join(' ')}
          >
            {minePlaceholderText || meText}
          </span>
        )}
        {avatarOverlaySlot != null ? (
          <span
            className="pointer-events-none absolute left-1/2 top-1/2 z-[var(--z-index-above)] flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            aria-hidden="true"
          >
            {avatarOverlaySlot}
          </span>
        ) : null}
      </span>
    )
  }

  if (!resolvedIconName) return null

  return (
    <CwIcon
      name={resolvedIconName}
      prefix="icon"
      mode={item.iconMode}
      size={iconStyles.size ?? 1}
      className={iconStyles.class}
    />
  )
}