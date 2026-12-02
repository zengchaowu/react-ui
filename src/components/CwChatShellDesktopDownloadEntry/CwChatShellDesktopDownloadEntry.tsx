import CwIcon from '../CwIcon/CwIcon'
import CwLoading from '../CwLoading/CwLoading'
import CwTooltip from '../CwTooltip/CwTooltip'
import { useCommonChatShellText as useCwText } from '../../i18n/domains/commonChatShell'
import type { CwChatShellDesktopDownloadEntryProps } from './types'

/** 壳层侧栏底部「下载桌面客户端」入口 */
export default function CwChatShellDesktopDownloadEntry({
  platformLabel = '',
  busy = false,
  onClick,
}: CwChatShellDesktopDownloadEntryProps) {
  const t = useCwText()

  const tooltipContent = t('commonChatShell.shell.downloadClient', {
    platform: platformLabel || t('commonChatShell.shell.desktopLabel'),
  })

  function handleClick() {
    if (busy) return
    onClick?.()
  }

  return (
    <CwTooltip
      content={tooltipContent}
      placement="right"
      showDelay={400}
      offset={12}
      flip={false}
      appearance="inline"
      triggerSlot={
        <button
          type="button"
          className="relative inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--cw-chat-shell-chrome-fg)] transition-colors duration-150 ease-out hover:text-[var(--cw-chat-shell-chrome-fg-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--cw-chat-shell-chrome-focus-ring)] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
          aria-label={tooltipContent}
          disabled={busy}
          onClick={handleClick}
        >
          {busy ? (
            <CwLoading type="spinner" size="small" />
          ) : (
            <CwIcon
              name="common--action--download-line"
              prefix="icon"
              size={1.375}
              className="inline-flex items-center justify-center"
              aria-hidden="true"
            />
          )}
        </button>
      }
    />
  )
}