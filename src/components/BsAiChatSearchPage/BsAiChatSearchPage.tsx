import { useEffect, useRef } from 'react'
import { CwIcon } from '../CwIcon'
import { CwSearchBar } from '../CwSearchBar'
import { CW_NAV_BAR_ICON_BUTTON_CLASS } from '../CwNavBar'
import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import type { ConversationListSummaryHtmlEnv } from '@zengchaowu/shared/functions/im/imMessageListSummaryBody'
import type { AiChatSearchPayload } from '@zengchaowu/shared/types/ai-chat'
import { BsAiChatSearchResults } from '../BsAiChatSearchResults'
import { useAiChatSearchState } from '../aiChat/useAiChatSearchState'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatSearchPageProps {
  close: () => void
  /** 搜索请求实现（由宿主注入） */
  search: (query: string) => Promise<AiChatSearchPayload>
  initialQuery?: string
  /** 选中一节会话 / 一条消息（对应 Vue `@select`） */
  onSelect: (payload: { sessionId: string; messageId?: string }) => void
  titleHtmlEnv?: ConversationListSummaryHtmlEnv
}

/** 窄屏会话 / 消息搜索整页（CwNarrowStackHost push） */
export function BsAiChatSearchPage({
  close,
  search,
  initialQuery,
  onSelect,
  titleHtmlEnv,
}: BsAiChatSearchPageProps) {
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

  const headerRef = useRef<HTMLDivElement | null>(null)
  const normalizedQueryRef = useRef(normalizedQuery)
  normalizedQueryRef.current = normalizedQuery
  const runSearchNowRef = useRef(runSearchNow)
  runSearchNowRef.current = runSearchNow

  useEffect(() => {
    headerRef.current?.querySelector('input')?.focus()
    if (normalizedQueryRef.current) {
      runSearchNowRef.current(normalizedQueryRef.current)
    }
  }, [])

  function handleSelect(payload: { sessionId: string; messageId?: string }) {
    onSelect(payload)
    close()
  }

  return (
    <div
      className={[
        'flex h-full min-h-0 w-full flex-col overflow-hidden bg-[var(--bg-color-container)]',
        APP_OVERLAY_SAFE_TOP_CLASS,
        APP_OVERLAY_SAFE_BOTTOM_CLASS,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        ref={headerRef}
        className="flex shrink-0 items-center gap-1 px-1.5 py-1.5"
      >
        <button
          type="button"
          className={CW_NAV_BAR_ICON_BUTTON_CLASS}
          aria-label={t('aiChatList.common.back')}
          onClick={close}
        >
          <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
        </button>
        <CwSearchBar
          value={query}
          onChange={setQuery}
          className="min-w-0 flex-1"
          size="medium"
          showButton={false}
          placeholder={t('aiChatList.search.placeholder')}
        />
      </div>
      <BsAiChatSearchResults
        className="px-2"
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

export default BsAiChatSearchPage