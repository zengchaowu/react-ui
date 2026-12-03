import { useEffect, useMemo, useRef, useState } from 'react'
import { materializeImRichHtmlToPlainText } from '@zengchaowu/shared/functions/im/imRichContentHtml'
import { defaultCwWorkbenchAiPanelTexts } from '@zengchaowu/ui-shared/components/CwWorkbenchAiPanel/texts'
import type { CwWorkbenchAiMessage } from '@zengchaowu/ui-shared/components/CwWorkbenchAiPanel/types'
import { newWorkbenchAiMessageId } from '@zengchaowu/ui-shared/components/CwWorkbenchAiPanel/functions/workbenchAiChatHistory'
import { workbenchAiMessagesToChatList } from '@zengchaowu/ui-shared/components/CwWorkbenchAiPanel/functions/workbenchAiMessagesToChatList'
import { translateCwText } from '../../i18n'
// 副作用：注册 workAi 域文案（本 hook 不在组件内渲染文案，用 translateCwText 读取）
import '../../i18n/domains/workAi'

/**
 * 宿主流实现用该哨兵表示「用户主动停止」（协议值，不翻译）：
 * 命中时不展示错误，只把消息标记为 stopped。
 */
const STOPPED_ERROR_SENTINEL = '已停止' // i18n-ignore: 宿主 stream 哨兵值

export type AgentAssistAiConfig = {
  configured: boolean
  agent: {
    displayName?: string | null
    enabled?: boolean
  } | null
}

export type AgentAssistAiStreamParams = {
  prompt: string
  selectionContext: string
  phase?: 'plan' | 'execute' | 'oneshot'
  /** 续聊会话 id；缺省时服务端自动建会话并通过 onSession 回传 */
  sessionId?: string
  /** 随用户消息上传的附件（服务端持久化，用于历史回放） */
  attachments?: unknown[]
  onDelta: (text: string) => void
  onProposal?: (proposal: unknown) => void
  onDomain?: (type: string, payload: unknown) => void
  onSession?: (sessionId: string) => void
  signal?: AbortSignal
}

export type AgentAssistAiStreamResult =
  | { ok: true }
  | { ok: false; error: string }

export type UseAgentAssistWorkbenchAiOptions = {
  getAuthToken: () => string | null | undefined
  fetchConfig: () => Promise<AgentAssistAiConfig>
  streamChat: (
    params: AgentAssistAiStreamParams,
  ) => Promise<AgentAssistAiStreamResult>
  /** Selection / document context JSON at send time */
  buildSelectionContext: () => string | Promise<string>
  /** 随用户消息展示的上下文缩略图（不参与请求，仅用于气泡展示） */
  buildContextAttachments?: () =>
    | CwWorkbenchAiMessage['contextAttachments']
    | Promise<CwWorkbenchAiMessage['contextAttachments']>
  hasSelectionContext?: boolean
  selectedCount?: number
  materializePromptHtml?: (html: string) => string
  notConfiguredError?: string
  assistantFallbackName?: string
  streamPhase?: 'plan' | 'execute' | 'oneshot'
  /** 领域提案回调；`ctx.messageId` 为产生该提案的助手消息 id */
  onProposal?: (proposal: unknown, ctx: { messageId: string }) => void
}

/**
 * L2 Agent Assist workbench panel state machine (config, stream, history, panel open).
 * Apps inject auth/config/stream and domain `buildSelectionContext`.
 * （React hook 版，等价 vue-ui 同名 composable）
 */
export function useAgentAssistWorkbenchAi(
  options: UseAgentAssistWorkbenchAiOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const notConfiguredError =
    options.notConfiguredError ??
    translateCwText('workAi.agentAssist.notConfigured')
  const streamPhase = options.streamPhase ?? 'oneshot'

  const [assistantConfig, setAssistantConfig] =
    useState<AgentAssistAiConfig | null>(null)
  const [aiPanelOpen, setAiPanelOpen] = useState(false)
  const [messages, setMessages] = useState<CwWorkbenchAiMessage[]>([])
  const [streaming, setStreaming] = useState(false)
  const [errMsg, setErrMsg] = useState('')
  const abortCtlRef = useRef<AbortController | null>(null)
  const activeAssistantIdRef = useRef<string | null>(null)
  const streamingRef = useRef(streaming)
  streamingRef.current = streaming
  const assistantConfigRef = useRef(assistantConfig)
  assistantConfigRef.current = assistantConfig

  async function refreshConfig() {
    if (!optionsRef.current.getAuthToken()) {
      setAssistantConfig(null)
      return
    }
    try {
      setAssistantConfig(await optionsRef.current.fetchConfig())
    } catch {
      setAssistantConfig({ configured: false, agent: null })
    }
  }

  const aiAssistantEnabled = Boolean(options.getAuthToken())

  const aiAssistantReady = (() => {
    const cfg = assistantConfig
    const agent = cfg?.agent
    return (
      Boolean(cfg?.configured) &&
      Boolean(agent) &&
      agent?.enabled !== false
    )
  })()

  const agentDisplayName = (() => {
    const name = assistantConfig?.agent?.displayName?.trim()
    return (
      name ||
      options.assistantFallbackName ||
      defaultCwWorkbenchAiPanelTexts.assistantFallbackName
    )
  })()

  const showAssistantPanel = aiAssistantEnabled && aiPanelOpen

  const hasSelectionContext = Boolean(options.hasSelectionContext ?? false)

  const selectedCount = Number(options.selectedCount ?? 0) || 0

  const chatListMessages = useMemo(
    () => workbenchAiMessagesToChatList(messages, agentDisplayName),
    [messages, agentDisplayName],
  )

  function abortStream() {
    abortCtlRef.current?.abort()
    abortCtlRef.current = null
  }

  function patchAssistant(
    id: string,
    patch: Partial<
      Pick<
        CwWorkbenchAiMessage,
        'text' | 'status' | 'error' | 'knowledgeSources'
      >
    >,
  ) {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.id === id)
      if (idx < 0) return prev
      const next = prev.slice()
      next[idx] = { ...next[idx]!, ...patch }
      return next
    })
  }

  function parseKnowledgeSourcesFromDomain(
    payload: unknown,
  ): CwWorkbenchAiMessage['knowledgeSources'] {
    if (!payload || typeof payload !== 'object') return undefined
    const raw = (payload as { sources?: unknown }).sources
    if (!Array.isArray(raw) || raw.length === 0) return undefined
    const out: NonNullable<CwWorkbenchAiMessage['knowledgeSources']> = []
    for (const item of raw) {
      if (!item || typeof item !== 'object') continue
      const row = item as Record<string, unknown>
      const documentId = String(row.documentId ?? '').trim()
      if (!documentId) continue
      const title = String(row.title ?? '').trim() || translateCwText('workAi.agentAssist.knowledgeSourceFallback')
      const score =
        typeof row.score === 'number' ? row.score : Number(row.score)
      const snippet = String(row.snippet ?? '').trim()
      const collectionId = String(row.collectionId ?? '').trim()
      out.push({
        documentId,
        title,
        score: Number.isFinite(score) ? score : 0,
        snippet,
        ...(collectionId ? { collectionId } : {}),
      })
    }
    return out.length > 0 ? out : undefined
  }

  function closeAiPanel() {
    abortStream()
    setStreaming(false)
    setAiPanelOpen(false)
  }

  function toggleAiPanel() {
    if (!aiAssistantEnabled) return
    if (aiPanelOpen) {
      closeAiPanel()
      return
    }
    setAiPanelOpen(true)
  }

  function clearChat() {
    abortStream()
    setStreaming(false)
    activeAssistantIdRef.current = null
    setMessages([])
    setErrMsg('')
  }

  function stopStream() {
    abortStream()
    if (activeAssistantIdRef.current) {
      patchAssistant(activeAssistantIdRef.current, { status: 'stopped' })
    }
    setStreaming(false)
    activeAssistantIdRef.current = null
  }

  async function sendPrompt(
    prompt: string,
    sendOptions?: { html?: string; attachments?: unknown[] },
  ) {
    const text = prompt.trim()
    if (!text || streamingRef.current) return

    const cfg = assistantConfigRef.current
    const agent = cfg?.agent
    const ready =
      Boolean(cfg?.configured) && Boolean(agent) && agent?.enabled !== false
    if (!ready) {
      setErrMsg(notConfiguredError)
      return
    }

    const contextAttachments = optionsRef.current.buildContextAttachments
      ? await optionsRef.current.buildContextAttachments()
      : undefined
    /** 随消息上传的附件与上下文缩略图合并后一起发；缩略图仍只用于气泡展示 */
    const attachments = [
      ...(contextAttachments ?? []),
      ...((sendOptions?.attachments as unknown[] | undefined) ?? []),
    ]

    const userMsg: CwWorkbenchAiMessage = {
      id: newWorkbenchAiMessageId('u'),
      role: 'user',
      text,
      ...(sendOptions?.html?.trim() ? { html: sendOptions.html.trim() } : {}),
      status: 'done',
      at: new Date(),
      ...(contextAttachments?.length ? { contextAttachments } : {}),
    }
    const assistantId = newWorkbenchAiMessageId('a')
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: 'assistant',
        text: '',
        status: 'streaming',
        at: new Date(),
      },
    ])

    const selectionContext = await optionsRef.current.buildSelectionContext()
    abortStream()
    abortCtlRef.current = new AbortController()
    activeAssistantIdRef.current = assistantId
    setStreaming(true)
    let acc = ''

    try {
      const result = await optionsRef.current.streamChat({
        prompt: text,
        selectionContext,
        phase: streamPhase,
        attachments: attachments.length ? attachments : undefined,
        signal: abortCtlRef.current.signal,
        onDelta: (t) => {
          acc += t
          patchAssistant(assistantId, { text: acc, status: 'streaming' })
        },
        onProposal: (p) =>
          optionsRef.current.onProposal?.(p, { messageId: assistantId }),
        onDomain: (type, payload) => {
          if (type !== 'knowledge_sources') return
          const sources = parseKnowledgeSourcesFromDomain(payload)
          if (sources?.length) {
            patchAssistant(assistantId, { knowledgeSources: sources })
          }
        },
      })
      if (!result.ok) {
        const stopped = result.error === STOPPED_ERROR_SENTINEL
        patchAssistant(assistantId, {
          text: acc,
          status: stopped ? 'stopped' : 'error',
          error: stopped
            ? undefined
            : result.error || translateCwText('workAi.agentAssist.requestFailed'),
        })
        if (!stopped) {
          setErrMsg(
            result.error || translateCwText('workAi.agentAssist.requestFailed'),
          )
        }
        return
      }
      patchAssistant(assistantId, { text: acc, status: 'done' })
      setErrMsg('')
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') {
        patchAssistant(assistantId, { text: acc, status: 'stopped' })
        return
      }
      const msg =
        (e as Error)?.message || translateCwText('workAi.agentAssist.requestFailed')
      patchAssistant(assistantId, { text: acc, status: 'error', error: msg })
      setErrMsg(msg)
    } finally {
      setStreaming(false)
      abortCtlRef.current = null
      if (activeAssistantIdRef.current === assistantId) {
        activeAssistantIdRef.current = null
      }
    }
  }

  function onComposerSubmit(payload: { html: string; files: File[] }) {
    const materialize =
      optionsRef.current.materializePromptHtml ??
      materializeImRichHtmlToPlainText
    void sendPrompt(materialize(payload.html))
  }

  useEffect(() => {
    void refreshConfig()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => {
      abortCtlRef.current?.abort()
      abortCtlRef.current = null
    }
  }, [])

  return {
    assistantConfig,
    messages,
    aiAssistantEnabled,
    aiAssistantReady,
    showAssistantPanel,
    agentDisplayName,
    hasSelectionContext,
    selectedCount,
    chatListMessages,
    busy: streaming,
    errMsg,
    refreshConfig,
    toggleAiPanel,
    closeAiPanel,
    clearChat,
    stopStream,
    sendPrompt,
    onComposerSubmit,
  }
}
