import { useCallback, useEffect, useRef, useState } from 'react'
import { showCwToast } from '../../components/CwToast/showCwToast'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import type {
  AiChatAvailableModel,
  AiChatSession,
  AiChatSuggestionsPayload,
} from '@zengchaowu/shared/functions/chat/api/aiChat'
import type { createAiChatApi } from '@zengchaowu/shared/functions/chat/api/aiChat'
import {
  fetchKnowledgeCollections,
  type KnowledgeCollection,
} from '@zengchaowu/shared/functions/knowledge/knowledgeApi'
import { getAuthToken } from '@zengchaowu/shared/functions/auth/browserAuthSingleton'

type AiChatApi = ReturnType<typeof createAiChatApi>

export interface UseAiChatPageLoadersOptions {
  api: AiChatApi
  setModels: (models: AiChatAvailableModel[]) => void
  getSelectedModelId: () => string | null
  applyModelSelection: (
    modelId: string | null,
    opts?: { syncTemperature?: boolean },
  ) => void
  setSessions: (sessions: AiChatSession[]) => void
  setListLoading: (loading: boolean) => void
  sessionListActions: { onLoadSessionsComplete: () => void }
  setKnowledgeCollections: (collections: KnowledgeCollection[]) => void
  getSelectedCollectionIds: () => string[]
  setSelectedCollectionIds: (ids: string[]) => void
  promptPhoneLogin: () => Promise<boolean>
  refreshPointsBalance: () => void | Promise<unknown>
}

/** AI 对话页的数据装载：推荐词、模型、知识库、会话列表与登录后的统一刷新 */
export interface AiChatPageLoaders {
  suggestions: AiChatSuggestionsPayload
  suggestionsLoading: boolean
  loadSuggestions: () => Promise<void>
  loadModels: () => Promise<void>
  loadKnowledgeCollections: () => Promise<void>
  loadSessions: () => Promise<void>
  ensureLoggedIn: () => Promise<boolean>
}

/**
 * 对应 Vue `createUseAiChatPageLoaders`：
 * Vue 的 `Ref` 入参改为 getter / setter，其余加载流程逐行保持一致。
 */
export function createUseAiChatPageLoaders() {
  return function useAiChatPageLoaders(
    options: UseAiChatPageLoadersOptions,
  ): AiChatPageLoaders {
    const optionsRef = useRef(options)
    optionsRef.current = options

    const [suggestions, setSuggestions] = useState<AiChatSuggestionsPayload>({
      title: '',
      items: [],
    })
    const [suggestionsLoading, setSuggestionsLoading] = useState(false)

    const mountedRef = useRef(true)
    useEffect(
      () => () => {
        mountedRef.current = false
      },
      [],
    )

    const loadSuggestions = useCallback(async () => {
      // 接口快时不闪转圈（Cap 暖启动常秒回；uni 冷启动 WebView+网络更慢）
      let showTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => {
        if (mountedRef.current) setSuggestionsLoading(true)
        showTimer = null
      }, 280)
      try {
        // 公开接口：未登录也拉 slogan / 热门推荐（勿走鉴权 doFetch）
        const data = await optionsRef.current.api.listSuggestions()
        if (!mountedRef.current) return
        setSuggestions({
          title: data.title?.trim() ?? '',
          items: Array.isArray(data.items) ? data.items : [],
        })
      } catch (e) {
        if (!mountedRef.current) return
        setSuggestions({ title: '', items: [] })
        const msg = apiErrorMessageFrom(e)
        if (msg) showCwToast({ message: msg, type: 'text' })
      } finally {
        if (showTimer) clearTimeout(showTimer)
        if (mountedRef.current) setSuggestionsLoading(false)
      }
    }, [])

    const loadModels = useCallback(async () => {
      if (!getAuthToken()) {
        optionsRef.current.setModels([])
        return
      }
      try {
        const models = await optionsRef.current.api.listModels()
        if (!mountedRef.current) return
        optionsRef.current.setModels(models)
        if (!optionsRef.current.getSelectedModelId() && models[0]) {
          optionsRef.current.applyModelSelection(models[0].id)
        }
      } catch (e) {
        const msg = apiErrorMessageFrom(e)
        if (msg) showCwToast({ message: msg, type: 'text' })
      }
    }, [])

    const loadKnowledgeCollections = useCallback(async () => {
      if (!getAuthToken()) {
        optionsRef.current.setKnowledgeCollections([])
        return
      }
      try {
        const collections = await fetchKnowledgeCollections()
        if (!mountedRef.current) return
        optionsRef.current.setKnowledgeCollections(collections)
        optionsRef.current.setSelectedCollectionIds(
          optionsRef.current
            .getSelectedCollectionIds()
            .filter((id) => collections.some((c) => c.id === id)),
        )
      } catch {
        optionsRef.current.setKnowledgeCollections([])
      }
    }, [])

    const loadSessions = useCallback(async () => {
      if (!getAuthToken()) {
        optionsRef.current.setSessions([])
        optionsRef.current.setListLoading(false)
        return
      }
      optionsRef.current.setListLoading(true)
      try {
        const sessions = await optionsRef.current.api.listSessions()
        if (!mountedRef.current) return
        optionsRef.current.setSessions(sessions)
        optionsRef.current.sessionListActions.onLoadSessionsComplete()
      } catch (e) {
        const msg = apiErrorMessageFrom(e)
        if (msg) showCwToast({ message: msg, type: 'text' })
      } finally {
        optionsRef.current.setListLoading(false)
      }
    }, [])

    const ensureLoggedIn = useCallback(async (): Promise<boolean> => {
      if (getAuthToken()) return true
      const ok = await optionsRef.current.promptPhoneLogin()
      if (!ok) return false
      await Promise.all([
        loadModels(),
        loadKnowledgeCollections(),
        loadSessions(),
        loadSuggestions(),
        optionsRef.current.refreshPointsBalance(),
      ])
      return true
    }, [loadModels, loadKnowledgeCollections, loadSessions, loadSuggestions])

    return {
      suggestions,
      suggestionsLoading,
      loadSuggestions,
      loadModels,
      loadKnowledgeCollections,
      loadSessions,
      ensureLoggedIn,
    }
  }
}