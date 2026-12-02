import { CwAvatar } from '../CwAvatar'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { BS_AI_CHAT_DEFAULT_AVATAR_SRC } from '../aiChat/constants'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatSessionListFooterProps {
  displayName: string
  loggedIn: boolean
  userLoading: boolean
  avatar?: string
  showDesktopClientDownload: boolean
  desktopClientDownloadBusy: boolean
  desktopClientDownloadAriaLabel: string
  iconBtnClass: string
  /** 用户区点击（未登录时去登录，已登录时开设置） */
  onUserClick?: () => void
  /** 下载桌面客户端 */
  onDownload?: () => void
  /** 打开系统设置 */
  onSettings?: () => void
}

/** 会话列表底部：用户区 + 下载客户端 + 系统设置 */
export default function BsAiChatSessionListFooter({
  displayName,
  loggedIn,
  userLoading,
  avatar,
  showDesktopClientDownload,
  desktopClientDownloadBusy,
  desktopClientDownloadAriaLabel,
  iconBtnClass,
  onUserClick,
  onDownload,
  onSettings,
}: BsAiChatSessionListFooterProps) {
  const t = useAiChatListText()

  return (
    <footer className="flex shrink-0 items-center gap-2 px-3 py-2.5">
      <button
        type="button"
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 overflow-hidden rounded-lg border-0 bg-transparent p-0 text-left hover:opacity-90"
        aria-label={
          loggedIn ? t('aiChatList.footer.openSettings') : t('aiChatList.footer.login')
        }
        onClick={onUserClick}
      >
        {userLoading ? (
          <CwLoading type="spinner" size="small" />
        ) : (
          <CwAvatar
            src={avatar}
            fallbackSrc={BS_AI_CHAT_DEFAULT_AVATAR_SRC}
            text={displayName}
            shape="circle"
            size={1.75}
            className="shrink-0"
          />
        )}
        <span className="min-w-[3em] flex-1 truncate text-sm text-[var(--text-color-primary)]">
          {displayName}
        </span>
      </button>
      {showDesktopClientDownload ? (
        <button
          type="button"
          className={iconBtnClass}
          aria-label={desktopClientDownloadAriaLabel}
          disabled={desktopClientDownloadBusy}
          onClick={onDownload}
        >
          {desktopClientDownloadBusy ? (
            <CwLoading type="spinner" size="small" />
          ) : (
            <CwIcon name="common--action--download-line" prefix="icon" size={1.125} />
          )}
        </button>
      ) : null}
      <button
        type="button"
        className={iconBtnClass}
        aria-label={t('aiChatList.footer.settings')}
        onClick={onSettings}
      >
        <CwIcon name="common--action--more-line" prefix="icon" size={1.125} />
      </button>
    </footer>
  )
}