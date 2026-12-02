import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import type { AiChatSearchPayload } from '@zengchaowu/shared/types/ai-chat'
import { useAiChatSearchText } from '../../i18n/domains/aiChatSearch'

export interface UseAiChatSearchStateOptions {
  /** 搜索请求实现（由宿主注入） */
  search: (query: string) => Promise<AiChatSearchPayload>
  initialQuery?: string
}

/** AI Chat 会话/消息搜索状态：query 输入 + 防抖请求 + 结果管理（宽屏弹层与窄屏整页共用） */
export function useAiChatSearchState(options: UseAiChatSearchStateOptions) {
  const t = useAiChatSearchText()
  const [query, setQuery] = useState(options.initialQuery?.trim() ?? '')
  const [loading, setLoading] = useState(false)
  const [errorText, setErrorText] = useState('')
  const [results, setResults] = useState<AiChatSearchPayload>({
    sessions: [],
    messages: [],
  })

  const searchRef = useRef(options.search)
  searchRef.current = options.search
  const textRef = useRef(t)
  textRef.current = t

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const searchSeqRef = useRef(0)

  const normalizedQuery = useMemo(() => query.trim(), [query])
  const hasResults =
    results.sessions.length > 0 || results.messages.length > 0
  const showEmpty =
    normalizedQuery.length > 0 && !loading && !errorText && !hasResults

  const clearDebounce = useCallback(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
  }, [])

  const runSearch = useCallback(async (q: string) => {
    const seq = ++searchSeqRef.current
    if (!q) {
      setResults({ sessions: [], messages: [] })
      setErrorText('')
      setLoading(false)
      return
    }
    setLoading(true)
    setErrorText('')
    try {
      const data = await searchRef.current(q)
      if (seq !== searchSeqRef.current) return
      setResults(data)
    } catch (e) {
      if (seq !== searchSeqRef.current) return
      setResults({ sessions: [], messages: [] })
      setErrorText(
        apiErrorMessageFrom(e) || textRef.current('aiChatSearch.failed'),
      )
    } finally {
      if (seq === searchSeqRef.current) setLoading(false)
    }
  }, [])

  const scheduleSearch = useCallback(
    (q: string) => {
      clearDebounce()
      // 防抖窗口内先置加载态，避免请求未发出时闪过「未找到相关结果」
      if (q) {
        setLoading(true)
        setErrorText('')
      }
      debounceTimerRef.current = setTimeout(() => {
        debounceTimerRef.current = null
        void runSearch(q)
      }, 220)
    },
    [clearDebounce, runSearch],
  )

  /** 跳过防抖立即搜索（用于挂载时带 initialQuery 的首次搜索） */
  const runSearchNow = useCallback(
    (q: string) => {
      clearDebounce()
      void runSearch(q)
    },
    [clearDebounce, runSearch],
  )

  /** 与 Vue `watch(normalizedQuery)` 对齐：挂载时不触发，仅值变化后搜索 */
  const mountedRef = useRef(false)
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }
    scheduleSearch(normalizedQuery)
  }, [normalizedQuery, scheduleSearch])

  useEffect(
    () => () => {
      clearDebounce()
      searchSeqRef.current += 1
    },
    [clearDebounce],
  )

  return {
    query,
    setQuery,
    loading,
    errorText,
    results,
    normalizedQuery,
    hasResults,
    showEmpty,
    runSearchNow,
  }
}