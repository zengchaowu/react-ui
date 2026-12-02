import CwAvatar from '../CwAvatar/CwAvatar'
import CwIcon from '../CwIcon/CwIcon'
import { CW_CHAT_AVATAR_PROPS } from '@zengchaowu/ui-shared/components/CwAvatar/cwAvatarPresets'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import type { CwMemberGridCellProps } from './types'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'

/** 会话设置 compact：添加格与成员名同色，避免加号/虚线过重 */
const compactAddAccentClass = 'text-[var(--text-color-placeholder)]'

/** 成员网格格：方形头像 + 名称，支持添加格 / 负责人角标 / hover 设负责人 */
export default function CwMemberGridCell({
  label,
  avatarUrl,
  selected = false,
  variant = 'member',
  disabled = false,
  density = 'comfortable',
  ariaLabel,
  lead = false,
  showLeadHoverAction = false,
  onClick,
  onContextMenu,
  onLeadAction,
}: CwMemberGridCellProps) {
  const t = useCwText()

  const isCompact = density === 'compact'

  const hasLeadBottomAction = showLeadHoverAction && variant === 'member'

  const cellPaddingClass = hasLeadBottomAction
    ? isCompact
      ? 'gap-1 rounded-md px-0 py-1'
      : 'gap-1.5 rounded-xl px-0 py-2.5'
    : isCompact
      ? 'gap-1 rounded-md px-1 py-1'
      : 'gap-1.5 rounded-xl px-1.5 py-2.5'

  const cellContentPaddingClass = hasLeadBottomAction
    ? isCompact
      ? 'px-1'
      : 'px-1.5'
    : ''

  const cellStateClass = selected
    ? 'bg-[var(--button-brand-tint-active-bg)]'
    : variant === 'member'
      ? isCompact
        ? 'bg-transparent'
        : 'bg-transparent hover:bg-[var(--button-brand-tint-hover-bg)]'
      : 'bg-transparent'

  const labelBase = isCompact
    ? 'w-full truncate text-center [font-size:var(--font-size-xs)] leading-tight'
    : 'w-full truncate text-xs font-medium'

  const labelClass =
    variant === 'add'
      ? `${labelBase} text-[var(--text-color-secondary)] transition-colors group-hover:text-[var(--brand-color-6)]`
      : selected
        ? `${labelBase} text-[var(--brand-color-6)]`
        : isCompact
          ? `${labelBase} text-[var(--text-color-placeholder)]`
          : `${labelBase} text-[var(--text-color-primary)]`

  const avatarStyles = {
    ...CW_CHAT_AVATAR_PROPS,
    size: isCompact ? 2.5 : 3,
    className: 'shrink-0',
  }

  const contentStackClass = isCompact
    ? 'flex w-10 min-w-0 flex-col items-center gap-1'
    : 'mx-auto flex w-12 min-w-0 flex-col items-center gap-1.5'

  const resolvedAriaLabel = (() => {
    if (ariaLabel?.trim()) return ariaLabel.trim()
    if (variant === 'add') return t('commonChatShell.member.addMember')
    if (lead && label?.trim()) {
      return t('commonChatShell.member.lead', { name: label.trim() })
    }
    return label?.trim()
      ? t('commonChatShell.member.view', { name: label.trim() })
      : t('commonChatShell.member.member')
  })()

  const avatarWrapClass = isCompact
    ? 'relative shrink-0 h-10 w-10'
    : 'relative shrink-0 h-12 w-12'

  const leadHoverLabel = lead
    ? t('commonChatShell.member.cancelLead')
    : t('commonChatShell.member.setLead')

  const leadBottomActionClass = isCompact
    ? 'border-0 py-1 text-[0.5625rem] font-medium leading-tight'
    : 'border-0 py-1.5 text-[0.625rem] font-medium leading-tight'

  const leadBadgeClass = isCompact
    ? 'pointer-events-none absolute -right-1 -top-1 z-[var(--z-index-above-top)] rounded-sm bg-[var(--brand-color-6)] px-0.5 py-px text-[0.5625rem] font-semibold leading-none text-[var(--text-color-anti)]'
    : 'pointer-events-none absolute -right-1 -top-1 z-[var(--z-index-above-top)] rounded bg-[var(--brand-color-6)] px-1 py-0.5 text-[0.625rem] font-semibold leading-none text-[var(--text-color-anti)]'

  function onMemberClick() {
    if (disabled) return
    onClick?.()
  }

  function onLeadActionClick(event: React.MouseEvent) {
    event.stopPropagation()
    if (disabled) return
    onLeadAction?.()
  }

  if (variant === 'add') {
    return (
      <button
        type="button"
        className={[
          'member-grid-cell group flex min-w-0 w-full flex-col items-center border-0 text-center transition-colors disabled:opacity-50',
          cellPaddingClass,
          cellStateClass,
        ]
          .filter(Boolean)
          .join(' ')}
        disabled={disabled}
        aria-label={t('commonChatShell.member.addMember')}
        onClick={() => onClick?.()}
      >
        <div className={contentStackClass}>
          {isCompact ? (
            <span
              className={[
                'relative box-border flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-default)] bg-transparent transition-colors group-hover:text-[var(--brand-color-6)] group-hover:bg-[var(--button-brand-tint-hover-bg)]',
                compactAddAccentClass,
              ].join(' ')}
            >
              <svg
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-hidden="true"
                viewBox="0 0 48 48"
                fill="none"
              >
                <rect
                  x="1"
                  y="1"
                  width="46"
                  height="46"
                  rx="4"
                  ry="4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeDasharray="8 5"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <CwIcon name="common--status--plus-line" prefix="icon" size={1.25} />
            </span>
          ) : (
            <>
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[var(--radius-default)] bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-placeholder)] transition-colors group-hover:bg-[var(--button-brand-tint-hover-bg)] group-hover:text-[var(--brand-color-6)]">
                <CwIcon name="common--status--plus-line" prefix="icon" size={1.375} />
              </span>
              <span
                className={labelClass}
                title={t('commonChatShell.member.add')}
              >
                {t('commonChatShell.member.add')}
              </span>
            </>
          )}
        </div>
      </button>
    )
  }

  return (
    <div
      className={[
        'member-grid-cell group relative flex min-w-0 w-full flex-col items-center overflow-hidden border-0 bg-transparent text-center transition-colors',
        cellPaddingClass,
        cellStateClass,
        disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer',
      ]
        .filter(Boolean)
        .join(' ')}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-label={resolvedAriaLabel}
      aria-disabled={disabled || undefined}
      onClick={onMemberClick}
      onContextMenu={(event) => onContextMenu?.(event)}
      onKeyDown={(event) => {
        if (event.key !== 'Enter' && event.key !== ' ') return
        event.preventDefault()
        onMemberClick()
      }}
    >
      <div
        className={[contentStackClass, cellContentPaddingClass]
          .filter(Boolean)
          .join(' ')}
      >
        <div className={avatarWrapClass}>
          <CwAvatar
            src={avatarUrl?.trim() || undefined}
            fallbackSrc={CHAT_DEFAULT_AVATAR_SRC}
            text={label ?? ''}
            {...avatarStyles}
          />
          {lead ? (
            <span className={leadBadgeClass} aria-hidden="true">
              {t('commonChatShell.member.leadBadge')}
            </span>
          ) : null}
        </div>
        <span className={labelClass} title={label ?? undefined}>
          {label ?? ''}
        </span>
      </div>
      {hasLeadBottomAction && !disabled ? (
        <button
          type="button"
          className={[
            leadBottomActionClass,
            'pointer-events-none absolute inset-x-0 bottom-0 z-[var(--z-index-above-high)] w-full bg-[var(--brand-color-6)] text-[var(--text-color-anti)] opacity-0 transition-opacity [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:opacity-100',
          ].join(' ')}
          onClick={onLeadActionClick}
        >
          {leadHoverLabel}
        </button>
      ) : null}
    </div>
  )
}