import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatMainPanelHeaderProps {
  sessionTitle?: string
}

/** 主区顶栏：会话标题（桌面端）+ AI 生成声明 */
export default function BsAiChatMainPanelHeader({
  sessionTitle,
}: BsAiChatMainPanelHeaderProps) {
  const t = useAiChatMainText()
  const { isBelowMd } = useAppLayoutViewport()

  return (
    <header
      className={[
        'box-border flex shrink-0 items-center justify-center bg-[var(--bg-color-container)]',
        isBelowMd ? 'px-4 py-[0.125rem]' : 'px-[5.5rem] py-1',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex min-w-0 max-w-full flex-col items-center justify-center gap-[0.0625rem] text-center">
        {sessionTitle && !isBelowMd ? (
          <h1 className="m-0 max-w-full truncate text-[0.9375rem] font-semibold leading-tight text-[var(--text-color-primary)]">
            {sessionTitle}
          </h1>
        ) : null}
        <p className="pointer-events-none m-0 max-w-full text-[0.6875rem] leading-[1.2] text-[var(--text-color-placeholder)]">
          {t('aiChatMain.header.aiDisclaimer')}
        </p>
      </div>
    </header>
  )
}