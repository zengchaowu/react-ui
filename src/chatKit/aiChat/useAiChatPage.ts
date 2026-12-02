import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { showCwToast } from '../../components/CwToast/showCwToast'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import type {
  AiChatMessage,
  AiChatSession,
  AiChatSuggestionsPayload,
} from '@zengchaowu/shared/functions/chat/api/aiChat'
import type { createAiChatApi } from '@zengchaowu/shared/functions/chat/api/aiChat'
import type { AiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import type { KnowledgeCollection } from '@zengchaowu/shared/functions/knowledge/knowledgeApi'
import {
  firstAiChatUserMessageTitle,
  isPlaceholderAiChatSessionTitle,
} from '@zengchaowu/shared/functions/ai/aiChatSessionOps'
import {
  getAuthToken,
  onAuthTokensChanged,
} from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import type { AiChatSessionListActionsDeps } from '../../hooks/useAiChatSessionListActions'
import { useAiChatModelSelection } from '../hooks/aiChat/useAiChatModelSelection'
import { useAiChatVoicePreview } from '../hooks/aiChat/useAiChatVoicePreview'
import {
  createUseAiChatStreamBridge,
  type AiChatStreamBridge,
} from './useAiChatStreamBridge'
import {
  createUseAiChatSessionController,
  type AiChatSessionController,
} from './useAiChatSessionController'
import { createUseAiChatSendPipeline } from './useAiChatSendPipeline'
import { createUseAiChatPageLoaders } from './useAiChatPageLoaders'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'

type AiChatApi = ReturnType<typeof createAiChatApi>

/** 会话路由（宿主注入）：`react-router` / 自研路由都按此结构适配 */
export interface AiChatSessionRoute {
  sessionsReady: boolean
  isAiChatRoute: boolean
  sessionIdFromRoute: string | null
  syncSessionRoute: (sessionId: string | null) => void
  setSessionsReady: (ready: boolean) => void
}

/** 消息历史（宿主注入）：分页加载由站点实现，页面只消费 */
export interface AiChatMessageHistory {
  messages: AiChatMessage[]
  messagesLoading: boolean
  loadingOlder: boolean
  hasOlder: boolean
  loadInitial: (sessionId: string, opts?: { silent?: boolean }) => Promise<void>
  loadOlder: (sessionId: string) => Promise<void>
  resetMessages: () => void
  setMessages: (next: AiChatMessage[]) => void
}

export interface CreateUseAiChatPageDeps {
  api: AiChatApi
  useSessionRoute: () => AiChatSessionRoute
  useMessageHistory: (options: {
    getViewport: () => HTMLElement | null
  }) => AiChatMessageHistory
  sessionListActions: AiChatSessionListActionsDeps<AiChatSession>
  promptPhoneLogin: () => Promise<boolean>
  refreshPointsBalance: () => void | Promise<unknown>
  openPointsRecharge: () => void | Promise<unknown>
  uploadVoiceFile: (
    blob: Blob,
    opts: { durationMs: number },
  ) => Promise<AiChatVoice | null | undefined>
}

export interface AiChatPage {
  isBelowMd: boolean
  showDesktopKeyboardShortcuts: boolean
  models: ReturnType<typeof useAiChatModelSelection>['models']
  sessions: AiChatSession[]
  sessionListActions: AiChatSessionController['sessionListActions']
  displayMessages: AiChatMessage[]
  activeSessionId: string | null
  isDraftSession: boolean
  activeSession: AiChatSession | null
  displaySessionTitle: string
  selectedModelId: string | null
  selectedModel: ReturnType<typeof useAiChatModelSelection>['selectedModel']
  applyModelSelection: ReturnType<
    typeof useAiChatModelSelection
  >['applyModelSelection']
  knowledgeCollections: KnowledgeCollection[]
  selectedCollectionIds: string[]
  setSelectedCollectionIds: (ids: string[]) => void
  temperature: number
  showTemperature: boolean
  modelTools: ReturnType<typeof useAiChatModelSelection>['modelTools']
  enabledTools: string[]
  toggleModelTool: (key: string) => void
  draft: string
  setDraft: (text: string) => void
  listLoading: boolean
  messagesLoading: boolean
  messagesLoadingOlder: boolean
  messagesHasOlder: boolean
  bindMessageListViewport: (getter: () => HTMLElement | null) => void
  onLoadOlderMessages: () => Promise<void>
  sending: boolean
  suggestions: AiChatSuggestionsPayload
  suggestionsLoading: boolean
  showEmptyWelcome: boolean
  composerFocusNonce: number
  selectSession: (id: string) => Promise<void>
  createSession: () => void
  ensureSessionForVoiceCall: () => Promise<string | null>
  sendMessage: ReturnType<
    ReturnType<typeof createUseAiChatSendPipeline>
  >['sendMessage']
  refreshMessages: () => Promise<void>
  voiceCommitting: boolean
  sendRecordedVoice: ReturnType<
    ReturnType<typeof createUseAiChatSendPipeline>
  >['sendRecordedVoice']
  stopGenerating: () => void
  forkFromMessage: (messageId: string) => void
  forkEditActive: boolean
  forkEditPrefill: { nonce: number; text: string }
  cancelForkEdit: () => void
  retryFailedMessage: (messageId: string) => void
  applyAssistantFeedback: (
    messageId: string,
    vote: AiChatMessage['feedback_vote'] | null | undefined,
  ) => void
}

/**
 * AI 对话页编排层（React 版）：
 * 组合模型选择、会话/路由、流式桥、语音预览与发送链路，
 * 并持有页面级 UI 状态（推荐词、知识库、加载态、标题与欢迎页）。
 * 对应 Vue `createUseAiChatPage`：路由与消息分页作为 hook 注入，Vue 的 `Ref` 改为 getter / setState。
 */
export function createUseAiChatPage(deps: CreateUseAiChatPageDeps) {
  const useSessionController = createUseAiChatSessionController({
    sessionListActions: deps.sessionListActions,
  })
  const useStreamBridge = createUseAiChatStreamBridge()
  const usePageLoaders = createUseAiChatPageLoaders()
  const useSendPipeline = createUseAiChatSendPipeline()

  return function useAiChatPage(): AiChatPage {
    const t = useCommonChatKitText()
    const { isBelowMd, showDesktopKeyboardShortcuts } = useAppLayoutViewport()

    const route = deps.useSessionRoute()
    const routeRef = useRef(route)
    routeRef.current = route

    const messageListViewportGetterRef = useRef<
      (() => HTMLElement | null) | null
    >(null)
    const history = deps.useMessageHistory({
      getViewport: () => messageListViewportGetterRef.current?.() ?? null,
    })
    const historyRef = useRef(history)
    historyRef.current = history

    const modelSelection = useAiChatModelSelection()
    const modelSelectionRef = useRef(modelSelection)
    modelSelectionRef.current = modelSelection

    const stream = useStreamBridge({
      applyModelSelection: modelSelection.applyModelSelection,
    })

    const [composerFocusNonce, setComposerFocusNonce] = useState(0)
    const [knowledgeCollections, setKnowledgeCollections] = useState<
      KnowledgeCollection[]
    >([])
    const [selectedCollectionIds, setSelectedCollectionIds] = useState<
      string[]
    >([])
    const [draft, setDraft] = useState('')
    const [listLoading, setListLoading] = useState(false)

    const selectedCollectionIdsRef = useRef(selectedCollectionIds)
    selectedCollectionIdsRef.current = selectedCollectionIds

    const loadMessages = useCallback(
      async (sessionId: string, opts?: { silent?: boolean }) => {
        try {
          await historyRef.current.loadInitial(sessionId, opts)
        } catch (e) {
          const msg = apiErrorMessageFrom(e)
          if (msg) showCwToast({ message: msg, type: 'text' })
        }
      },
      [],
    )

    const session = useSessionController({
      api: deps.api,
      getMessages: () => historyRef.current.messages,
      setMessages: (next) => historyRef.current.setMessages(next),
      resetMessages: () => historyRef.current.resetMessages(),
      loadMessages,
      bumpComposerFocusNonce: () => setComposerFocusNonce((v) => v + 1),
      getSelectedModelId: () => modelSelectionRef.current.selectedModelId,
      applyModelSelection: (modelId, opts) =>
        modelSelectionRef.current.applyModelSelection(modelId, opts),
      syncSessionRoute: (sessionId) => routeRef.current.syncSessionRoute(sessionId),
      stream,
    })
    const sessionRef = useRef(session)
    sessionRef.current = session

    const voice = useAiChatVoicePreview(
      {
        getMessages: () => historyRef.current.messages,
        setMessages: (updater) =>
          historyRef.current.setMessages(updater(historyRef.current.messages)),
        getSessionId: () => sessionRef.current.activeSessionId,
        getModelId: () => modelSelectionRef.current.selectedModelId,
      },
      { revokeObjectUrl: (url) => URL.revokeObjectURL(url) },
    )

    const loaders = usePageLoaders({
      api: deps.api,
      setModels: modelSelection.setModels,
      getSelectedModelId: () => modelSelectionRef.current.selectedModelId,
      applyModelSelection: (modelId, opts) =>
        modelSelectionRef.current.applyModelSelection(modelId, opts),
      setSessions: (sessions) => sessionRef.current.setSessions(sessions),
      setListLoading,
      sessionListActions: session.sessionListActions,
      setKnowledgeCollections,
      getSelectedCollectionIds: () => selectedCollectionIdsRef.current,
      setSelectedCollectionIds,
      promptPhoneLogin: deps.promptPhoneLogin,
      refreshPointsBalance: deps.refreshPointsBalance,
    })
    const loadersRef = useRef(loaders)
    loadersRef.current = loaders

    const setMessagesFromHistory = useCallback(
      (updater: (prev: AiChatMessage[]) => AiChatMessage[]) => {
        const next = updater(historyRef.current.messages)
        historyRef.current.setMessages(next)
      },
      [],
    )

    const draftRef = useRef(draft)
    draftRef.current = draft

    const send = useSendPipeline({
      api: deps.api,
      getMessages: () => historyRef.current.messages,
      setMessages: setMessagesFromHistory,
      getDraft: () => draftRef.current,
      setDraft,
      getSelectedCollectionIds: () => selectedCollectionIdsRef.current,
      getSelectedModelId: () => modelSelectionRef.current.selectedModelId,
      getShowTemperature: () => modelSelectionRef.current.showTemperature,
      getTemperature: () => modelSelectionRef.current.temperature,
      getEnabledTools: () => modelSelectionRef.current.enabledTools,
      session,
      stream,
      voice,
      ensureLoggedIn: () => loadersRef.current.ensureLoggedIn(),
      loadMessages,
      refreshPointsBalance: deps.refreshPointsBalance,
      openPointsRecharge: deps.openPointsRecharge,
      uploadVoiceFile: deps.uploadVoiceFile,
    })

    /** 「编辑后继续」预填：nonce 变化时输入框写入 text */
    const [forkEditPrefill, setForkEditPrefill] = useState<{
      nonce: number
      text: string
    }>({ nonce: 0, text: '' })
    const forkEditActive = send.pendingForkEdit != null

    function forkFromMessage(messageId: string) {
      const content = send.beginForkEdit(messageId)
      if (content == null) return
      setForkEditPrefill((prev) => ({ nonce: prev.nonce + 1, text: content }))
      setComposerFocusNonce((v) => v + 1)
    }

    /**
     * 深链 ?session= 首屏：会话列表未就绪 / 尚未选中目标会话时，
     * 主区显示加载中，避免先闪空态 slogan / 热门推荐。
     */
    const sessionRouteBootstrapLoading = useMemo(() => {
      const routeSid = route.sessionIdFromRoute
      if (!routeSid) return false
      if (!route.sessionsReady) return true
      if (session.activeSessionId !== routeSid) return true
      return false
    }, [route.sessionIdFromRoute, route.sessionsReady, session.activeSessionId])

    const mainPanelLoading =
      history.messagesLoading || sessionRouteBootstrapLoading

    /**
     * 顶栏/主区标题：占位「新对话」时用首句摘要，避免 摘要→新对话→最终标题 闪烁。
     * 深链 ?session= 首屏：优先按 URL 会话取列表标题；未就绪时返回空，避免先闪「新对话」。
     */
    const displaySessionTitle = useMemo(() => {
      const routeSid = route.sessionIdFromRoute
      const sid = session.activeSessionId ?? routeSid
      const matched = sid
        ? session.sessions.find((s) => s.id === sid) ?? null
        : session.activeSession
      const sessionTitle = matched?.title?.trim()
      const derived = firstAiChatUserMessageTitle(history.messages)
      if (sessionTitle && !isPlaceholderAiChatSessionTitle(sessionTitle)) {
        return sessionTitle
      }
      if (derived) return derived
      // 正在打开具体会话：先留空，勿用草稿占位标题
      if (
        sessionRouteBootstrapLoading ||
        (Boolean(session.activeSessionId) &&
          !session.isDraftSession &&
          history.messagesLoading)
      ) {
        return ''
      }
      return t('commonChatKit.session.newChat')
    }, [
      route.sessionIdFromRoute,
      session.activeSessionId,
      session.sessions,
      session.activeSession,
      session.isDraftSession,
      history.messages,
      history.messagesLoading,
      sessionRouteBootstrapLoading,
      t,
    ])

    const displayMessages = useMemo<AiChatMessage[]>(() => {
      if (!stream.sending && !stream.streamingAssistant) return history.messages
      const withoutPlaceholder = history.messages.filter(
        (m) => m.id !== '__streaming__',
      )
      return [
        ...withoutPlaceholder,
        {
          id: '__streaming__',
          session_id: session.activeSessionId ?? '',
          role: 'assistant' as const,
          content: stream.streamingAssistant,
          model_id: modelSelection.selectedModelId,
          created_at: new Date().toISOString(),
        },
      ] as AiChatMessage[]
    }, [
      stream.sending,
      stream.streamingAssistant,
      history.messages,
      session.activeSessionId,
      modelSelection.selectedModelId,
    ])

    const showEmptyWelcome = useMemo(() => {
      if (mainPanelLoading || stream.sending) return false
      if (displayMessages.length > 0) return false
      // 仅真正的草稿空对话展示欢迎页（勿在「正在打开 URL 会话」时展示）
      return session.isDraftSession
    }, [mainPanelLoading, stream.sending, displayMessages, session.isDraftSession])

    function bindMessageListViewport(getter: () => HTMLElement | null) {
      messageListViewportGetterRef.current = getter
    }

    async function onLoadOlderMessages() {
      const sid = sessionRef.current.activeSessionId
      if (!sid) return
      try {
        await historyRef.current.loadOlder(sid)
      } catch (e) {
        const msg = apiErrorMessageFrom(e)
        if (msg) showCwToast({ message: msg, type: 'text' })
      }
    }

    function applyAssistantFeedback(
      messageId: string,
      vote: AiChatMessage['feedback_vote'] | null | undefined,
    ) {
      const id = messageId.trim()
      if (!id) return
      setMessagesFromHistory((prev) =>
        prev.map((m) => (m.id === id ? { ...m, feedback_vote: vote ?? null } : m)),
      )
    }

    // 选中模型变化时同步 PATCH 会话（切换会话期间暂停，避免误触发）
    const prevModelIdRef = useRef(modelSelection.selectedModelId)
    useEffect(() => {
      const id = modelSelection.selectedModelId
      const prev = prevModelIdRef.current
      prevModelIdRef.current = id
      if (
        session.modelSyncPaused ||
        session.isDraftSession ||
        !id ||
        id === prev ||
        !session.activeSessionId
      ) {
        return
      }
      const sessionId = session.activeSessionId
      void (async () => {
        try {
          await deps.api.updateSession(sessionId, { modelId: id })
          sessionRef.current.setSessions(
            sessionRef.current.sessions.map((s) =>
              s.id === sessionId ? { ...s, model_id: id } : s,
            ),
          )
        } catch {
          /* 非关键 */
        }
      })()
    }, [
      modelSelection.selectedModelId,
      session.modelSyncPaused,
      session.isDraftSession,
      session.activeSessionId,
    ])

    // 路由 ?session= 与会话列表同步
    useEffect(() => {
      if (!route.isAiChatRoute || !route.sessionsReady) return
      const sid = route.sessionIdFromRoute
      if (sid) {
        const current = sessionRef.current
        if (current.activeSessionId === sid) return
        if (!current.sessions.some((s) => s.id === sid)) {
          routeRef.current.syncSessionRoute(current.activeSessionId ?? null)
          return
        }
        void current.selectSession(sid)
        return
      }
      const current = sessionRef.current
      if (!current.activeSessionId && current.isDraftSession) return
      current.startDraftSession()
    }, [route.isAiChatRoute, route.sessionsReady, route.sessionIdFromRoute])

    // 登录态切换：退出清空，登录后统一刷新
    useEffect(() => {
      let prevToken = getAuthToken()
      return onAuthTokensChanged(() => {
        const token = getAuthToken()
        if (token === prevToken) return
        prevToken = token
        const current = sessionRef.current
        if (!token) {
          current.setSessions([])
          modelSelectionRef.current.setModels([])
          setKnowledgeCollections([])
          setSelectedCollectionIds([])
          current.startDraftSession()
          void deps.refreshPointsBalance()
          // 热门推荐为公开接口，退出登录后仍保留/刷新
          void loadersRef.current.loadSuggestions()
          return
        }
        void Promise.all([
          loadersRef.current.loadModels(),
          loadersRef.current.loadKnowledgeCollections(),
          loadersRef.current.loadSessions(),
          loadersRef.current.loadSuggestions(),
          deps.refreshPointsBalance(),
        ])
      })
    }, [deps.refreshPointsBalance])

    // 首次装载
    useEffect(() => {
      let alive = true
      void loadersRef.current.loadSuggestions()
      void (async () => {
        await Promise.all([
          loadersRef.current.loadModels(),
          loadersRef.current.loadKnowledgeCollections(),
          loadersRef.current.loadSessions(),
          deps.refreshPointsBalance(),
        ])
        if (!alive) return
        routeRef.current.setSessionsReady(true)
        const fromRoute = routeRef.current.sessionIdFromRoute
        const current = sessionRef.current
        if (fromRoute && current.sessions.some((s) => s.id === fromRoute)) {
          await current.selectSession(fromRoute)
          return
        }
        if (fromRoute) {
          routeRef.current.syncSessionRoute(null)
        }
      })()
      return () => {
        alive = false
      }
      // 仅首次装载
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return {
      isBelowMd,
      showDesktopKeyboardShortcuts,
      models: modelSelection.models,
      sessions: session.sessionListActions.sortedSessions,
      sessionListActions: session.sessionListActions,
      displayMessages,
      activeSessionId: session.activeSessionId,
      isDraftSession: session.isDraftSession,
      activeSession: session.activeSession,
      displaySessionTitle,
      selectedModelId: modelSelection.selectedModelId,
      selectedModel: modelSelection.selectedModel,
      applyModelSelection: modelSelection.applyModelSelection,
      knowledgeCollections,
      selectedCollectionIds,
      setSelectedCollectionIds,
      temperature: modelSelection.temperature,
      showTemperature: modelSelection.showTemperature,
      modelTools: modelSelection.modelTools,
      enabledTools: modelSelection.enabledTools,
      toggleModelTool: modelSelection.toggleModelTool,
      draft,
      setDraft,
      listLoading,
      messagesLoading: mainPanelLoading,
      messagesLoadingOlder: history.loadingOlder,
      messagesHasOlder: history.hasOlder,
      bindMessageListViewport,
      onLoadOlderMessages,
      sending: stream.sending,
      suggestions: loaders.suggestions,
      suggestionsLoading: loaders.suggestionsLoading,
      showEmptyWelcome,
      composerFocusNonce,
      selectSession: session.selectSession,
      createSession: session.createSession,
      ensureSessionForVoiceCall: session.ensureSessionForVoiceCall,
      sendMessage: send.sendMessage,
      /** 重新拉取当前会话消息（语音通话记录落库后刷新，静默不打断列表） */
      refreshMessages: () => {
        const sid = sessionRef.current.activeSessionId
        return sid ? loadMessages(sid, { silent: true }) : Promise.resolve()
      },
      voiceCommitting: voice.voiceCommitting,
      sendRecordedVoice: send.sendRecordedVoice,
      stopGenerating: send.stopGenerating,
      forkFromMessage,
      forkEditActive,
      forkEditPrefill,
      cancelForkEdit: send.cancelForkEdit,
      retryFailedMessage: send.retryFailedMessage,
      applyAssistantFeedback,
    }
  }
}