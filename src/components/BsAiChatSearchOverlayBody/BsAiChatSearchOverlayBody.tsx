import { useEffect, useRef } from 'react'
import { CwIcon } from '../CwIcon'
import { CwInput } from '../CwInput'
import type { CwInputHandle } from '../CwInput'
import type { ConversationListSummaryHtmlEnv } from '@zengchaowu/shared/functions/im/imMessageListSummaryBody'
import type { AiChatSearchPayload } from '@zengchaowu/shared/types/ai-chat'
import { BsAiChatSearchResults } from '../BsAiChatSearchResults'
import { useAiChatSearchState } from '../aiChat/useAiChatSearchState'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatSearchOverlayBodyProps {
  /** 搜索请求实现（由宿主注入） */
  search: (query: string) => Promise<AiChatSearchPayload>
  initialQuery?: string
  /** overlay：宽屏弹层；page：窄屏整页（更紧凑 padding） */
  variant?: 'overlay' | 'page'
  titleHtmlEnv?: ConversationListSummaryHtmlEnv
  /** 关闭（对应 Vue `@close`） */
  onClose?: () => void
  /** 选中一节会话 / 一条消息（对应 Vue `@select`） */
  onSelect?: (payload: { sessionId: string; messageId?: string }) => void
}

/** 搜索弹层内容（宽屏浮层 / 窄屏整页共用同一套输入 + 结果） */
export function BsAiChatSearchOverlayBody({
  search,
  initialQuery,
  variant = 'overlay',
  titleHtmlEnv = {},
  onClose,
  onSelect,
}: BsAiChatSearchOverlayBodyProps) {
  const t = useAiChatListText()
  const {
    query,
    setQuery,
    loading,
    errorText,
    results,
    normalizedQuery,
    hasResults,
    showEmpty,
    runSearchNow,
  } = useAiChatSearchState({ search, initialQuery })

  const inputRef = useRef<CwInputHandle | null>(null)
  const normalizedQueryRef = useRef(normalizedQuery)
  normalizedQueryRef.current = normalizedQuery
  const runSearchNowRef = useRef(runSearchNow)
  runSearchNowRef.current = runSearchNow

  useEffect(() => {
    inputRef.current?.focus()
    if (normalizedQueryRef.current) {
      runSearchNowRef.current(normalizedQueryRef.current)
    }
  }, [])

  const searchIconStyles = {
    size: 1,
    class: 'text-[var(--text-color-secondary)]',
  }

  function handleSelect(payload: { sessionId: string; messageId?: string }) {
    onSelect?.(payload)
    onClose?.()
  }

  return (
    <div
      className={[
        'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden',
        variant === 'page' ? 'px-3 py-2' : 'px-4 pt-4 pb-3',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={t('aiChatList.search.ariaLabel')}
    >
      <CwInput
        ref={inputRef}
        value={query}
        onChange={setQuery}
        type="search"
        clearable
        placeholder={t('aiChatList.search.placeholder')}
        showLabel={false}
        appearance="search"
        className="w-full"
        iconSlot={
          <CwIcon
            name="common--action--search-line"
            prefix="icon"
            size={searchIconStyles.size}
            className={searchIconStyles.class}
          />
        }
      />

      <BsAiChatSearchResults
        hasQuery={normalizedQuery.length > 0}
        loading={loading}
        errorText={errorText}
        showEmpty={showEmpty}
        hasResults={hasResults}
        results={results}
        titleHtmlEnv={titleHtmlEnv}
        onSelect={handleSelect}
      />
    </div>
  )
}

export default BsAiChatSearchOverlayBody