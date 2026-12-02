import { CwLoading } from '../CwLoading'
import type { AiChatSuggestion } from '@zengchaowu/shared/types/ai-chat'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatEmptyWelcomeProps {
  title: string
  items: AiChatSuggestion[]
  loading?: boolean
  /** 选中推荐词（已 trim，空文本不会触发） */
  onPick?: (text: string) => void
}

/** 空态欢迎区：标题 + 推荐词气泡 */
export default function BsAiChatEmptyWelcome({
  title,
  items,
  loading = false,
  onPick,
}: BsAiChatEmptyWelcomeProps) {
  const t = useAiChatMainText()
  const { isBelowMd } = useAppLayoutViewport()

  function handlePick(item: AiChatSuggestion) {
    const text = item.text.trim()
    if (!text) return
    onPick?.(text)
  }

  return (
    <div
      className={[
        'box-border mx-auto flex min-h-full w-full max-w-[48rem] flex-col',
        isBelowMd
          ? 'items-stretch justify-start px-4 pt-6 pb-6'
          : 'items-center justify-center px-6 pt-8 pb-6',
      ]
        .filter(Boolean)
        .join(' ')}
      role="region"
      aria-label={title}
    >
      {title ? (
        <h2
          className={[
            'm-0 max-w-full font-semibold leading-[1.35] tracking-[-0.02em] text-[var(--text-color-primary)]',
            isBelowMd ? 'mb-5 text-left text-xl' : 'mb-7 text-center text-[1.75rem]',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {title}
        </h2>
      ) : null}
      {loading && items.length === 0 ? (
        <div className="flex items-center justify-center pt-4" aria-busy="true">
          <CwLoading type="spinner" size="small" />
          <span className="sr-only">{t('aiChatMain.emptyWelcome.loading')}</span>
        </div>
      ) : items.length > 0 ? (
        <ul
          className={[
            'm-0 flex w-full max-w-full list-none p-0',
            isBelowMd
              ? 'flex-col flex-nowrap items-start gap-2'
              : 'flex-wrap items-center justify-center gap-x-2.5 gap-y-2',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {items.map((item) => (
            <li key={item.id} className="m-0 max-w-full">
              <button
                type="button"
                className="inline-block max-w-full cursor-pointer rounded-[0.625rem] border-0 bg-[var(--bg-color-secondarycontainer)] px-3.5 py-2 text-left text-sm leading-[1.375] text-[var(--text-color-primary)] transition-colors duration-150 hover:bg-[var(--bg-color-component-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-color-6)]"
                onClick={() => handlePick(item)}
              >
                {item.text}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}