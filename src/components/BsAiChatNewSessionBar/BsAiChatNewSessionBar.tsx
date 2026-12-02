import { CwIcon } from '../CwIcon'
import { getShortcutModKeyHint } from '@zengchaowu/shared/functions/browser/shortcutModKeyHint'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatNewSessionBarProps {
  /** 点击新建会话 */
  onClick?: () => void
}

/** 侧栏「开启新对话」按钮（桌面端带快捷键提示） */
export default function BsAiChatNewSessionBar({ onClick }: BsAiChatNewSessionBarProps) {
  const t = useAiChatMainText()
  const { showDesktopKeyboardShortcuts } = useAppLayoutViewport()

  const modKeyHint =
    typeof navigator === 'undefined'
      ? getShortcutModKeyHint(undefined)
      : getShortcutModKeyHint(navigator.userAgent)

  return (
    <button
      type="button"
      className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-color-container)] px-3 py-2.5 text-sm leading-tight text-[var(--text-color-primary)] transition-[background-color,border-color] duration-150 hover:bg-[var(--bg-color-component-hover)] active:bg-[var(--bg-color-container)]"
      aria-keyshortcuts={
        showDesktopKeyboardShortcuts ? modKeyHint.ariaKeyshortcuts : undefined
      }
      title={
        showDesktopKeyboardShortcuts
          ? t('aiChatMain.newSession.titleWithShortcut', {
              shortcut: modKeyHint.title,
            })
          : t('aiChatMain.newSession.title')
      }
      onClick={onClick}
    >
      <CwIcon
        name="chat--new-line"
        prefix="icon"
        size={1.25}
        className="shrink-0 text-current"
      />
      <span className="font-medium">{t('aiChatMain.newSession.title')}</span>
    </button>
  )
}