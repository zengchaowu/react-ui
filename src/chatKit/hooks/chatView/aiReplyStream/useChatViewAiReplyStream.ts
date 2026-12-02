import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { createAiReplyStreamDisplayState } from '@zengchaowu/shared/functions/ai/aiReplyStreamDisplay'
import { patchChatMessagesAiStreamSenders } from '@zengchaowu/shared/functions/im/imAiStreamUi'
import {
  createConversationAgentRunState,
  type ConversationAgentStatePayload,
} from '@zengchaowu/shared/functions/im/imConversationAgentRunState'
import type { AiStreamSideBuffer } from '@zengchaowu/shared/functions/im/imAiStreamSideBuffer'
import { readImCallSocket } from '../../imCall/imCallRuntimeConfig'
import type {
  AiReplyStreamSocket,
  UseChatViewAiReplyStreamOptions,
} from '../chatViewAiReplyStreamTypes'
import { useChatViewAiReplyStreamQueue } from './useChatViewAiReplyStreamQueue'
import { useChatViewAiReplyStreamRendering } from './useChatViewAiReplyStreamRendering'
import { useChatViewAiReplyStreamAbortControl } from './useChatViewAiReplyStreamAbortControl'
import { useChatViewAiReplyStreamTransport } from './useChatViewAiReplyStreamTransport'
import { useChatViewAiReplyStreamToolCalls } from './useChatViewAiReplyStreamToolCalls'

/** 对外保留原导出：事件负载与 options 类型 */
export type {
  AiReplyStreamPayload,
  UseChatViewAiReplyStreamOptions,
} from '../chatViewAiReplyStreamTypes'

/**
 * AI 回复流总入口（对应 Vue `useChatViewAiReplyStream`）：持有流式 side buffer / display 状态 / agent 运行态，
 * 具体事件处理拆分到 queue（出站队列）、rendering（气泡渲染）、toolCalls（工具调用）、
 * transport（流式增量）、abortControl（中断）子模块。
 *
 * React 侧没有 `Ref`，所有「最新值」通过 getter 读取；`agentRunStateEpoch` 用 state 承载
 * （Vue 用 `ref`），保证 `activeAiStreamRunId` / `aiReplyingByConversationId` 会触发重渲染。
 */
export function useChatViewAiReplyStream(options: UseChatViewAiReplyStreamOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const streamDisplayRef = useRef<ReturnType<typeof createAiReplyStreamDisplayState> | null>(null)
  if (!streamDisplayRef.current) streamDisplayRef.current = createAiReplyStreamDisplayState()
  const streamDisplay = streamDisplayRef.current

  const agentRunStateRef = useRef<ReturnType<typeof createConversationAgentRunState> | null>(null)
  if (!agentRunStateRef.current) agentRunStateRef.current = createConversationAgentRunState()
  const agentRunState = agentRunStateRef.current

  const aiStreamSideRef = useRef<Map<string, AiStreamSideBuffer> | null>(null)
  if (!aiStreamSideRef.current) aiStreamSideRef.current = new Map()
  const aiStreamSideByConversation = aiStreamSideRef.current

  const [agentRunStateEpoch, setAgentRunStateEpoch] = useState(0)
  const bumpAgentRunStateEpoch = useCallback(() => setAgentRunStateEpoch((v) => v + 1), [])

  const activeId = options.getActiveId()

  const getSocket = useCallback(
    (): AiReplyStreamSocket | null | undefined =>
      optionsRef.current.getSocket?.() ?? readImCallSocket(),
    [],
  )

  const boundSocketsRef = useRef(new WeakSet<AiReplyStreamSocket>())

  const applyConversationAgentState = useCallback(
    (raw: unknown) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
      agentRunState.applyConversationAgentState(raw as ConversationAgentStatePayload)
      setAgentRunStateEpoch((v) => v + 1)
    },
    [agentRunState],
  )

  const bindConversationAgentStateListener = useCallback(() => {
    const s = getSocket()
    if (!s || boundSocketsRef.current.has(s)) return
    boundSocketsRef.current.add(s)
    s.on('conversation_agent_state', (raw: unknown) => {
      applyConversationAgentState(raw)
    })
    s.on('connect', () => {
      optionsRef.current.emitJoinConversation?.(optionsRef.current.getActiveId())
    })
  }, [applyConversationAgentState, getSocket])

  /**
   * 每次渲染后尝试绑定（WeakSet 去重，重复调用安全）。
   * 对应 Vue `watch(socketRef, bind, { immediate: true })`：React 侧 socket 可能在登录后
   * 才由宿主注入，故不在固定依赖上只绑定一次。
   */
  useEffect(() => {
    bindConversationAgentStateListener()
  })

  const lastJoinedIdRef = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (lastJoinedIdRef.current === activeId) return
    lastJoinedIdRef.current = activeId
    optionsRef.current.emitJoinConversation?.(activeId)
  }, [activeId])

  const patchAiStreamSendersFromCache = useCallback(() => {
    const cid = optionsRef.current.getActiveId()
    if (!cid) return
    optionsRef.current.setMessages((prev) => {
      const patched = patchChatMessagesAiStreamSenders({
        messages: prev,
        conversationId: cid,
        resolveProfile: optionsRef.current.resolveStreamSender,
        shortId: imMessageShortId,
      })
      return patched.changed ? patched.messages : prev
    })
  }, [])

  const streamSenderProfileEpoch = options.getStreamSenderProfileEpoch?.()
  useEffect(() => {
    if (streamSenderProfileEpoch === undefined) return
    patchAiStreamSendersFromCache()
  }, [streamSenderProfileEpoch, patchAiStreamSendersFromCache])

  const activeAiStreamRunId = useMemo<string | null>(() => {
    void agentRunStateEpoch
    return agentRunState.resolveActiveRunId(activeId)
  }, [agentRunState, agentRunStateEpoch, activeId])

  const activeAiStreamRunIdRef = useRef(activeAiStreamRunId)
  activeAiStreamRunIdRef.current = activeAiStreamRunId

  // 出站队列：AI 回合忙时 hold / 逐条放行
  const {
    setAwaitingAiReply,
    awaitingAiReplyByConversation,
    outboundHoldActive,
    isMessageInputDisabled,
    pendingOutboundQueue,
    removePendingOutbound,
    enqueueOrDispatchOutbound,
    flushPendingOutboundQueue,
  } = useChatViewAiReplyStreamQueue({
    getActiveId: () => optionsRef.current.getActiveId(),
    getConversations: () => optionsRef.current.getConversations(),
    getCurrentConversation: () => optionsRef.current.getCurrentConversation(),
    agentRunState,
    activeAiStreamRunId,
    dispatchOutboundSend: (...args) => optionsRef.current.dispatchOutboundSend(...args),
    outboundHoldSurface: options.outboundHoldSurface,
  })

  /** 各会话是否处于 AI 响应中（含 awaiting + 进行中的 run），供会话 tab 图标等使用 */
  const aiReplyingByConversationId = useMemo<Record<string, true>>(() => {
    void agentRunStateEpoch
    const next: Record<string, true> = { ...awaitingAiReplyByConversation }
    for (const [key, run] of Object.entries(agentRunState.snapshot())) {
      if (run?.runId) next[key] = true
    }
    return next
  }, [agentRunState, agentRunStateEpoch, awaitingAiReplyByConversation])

  const aiReplyingRef = useRef(aiReplyingByConversationId)
  aiReplyingRef.current = aiReplyingByConversationId

  const isConversationAiReplying = useCallback(
    (conversationId: string | null | undefined): boolean => {
      const key = normalizeImConversationId(conversationId)
      return !!(key && aiReplyingRef.current[key])
    },
    [],
  )

  // 增量缓冲与气泡渲染
  const {
    buildStreamSender,
    appendAiStreamBubbleDraft,
    appendAiStreamBubbleFromSideBufferIfNeeded,
    removeAiStreamBubble,
    finalizeStoppedAiStreamBubble,
    patchMessageAgentProxyState,
    syncStreamDisplayToBubble,
    ensureAiStreamBubbleForToolSync,
    onRetryAgentProxy,
  } = useChatViewAiReplyStreamRendering({
    setMessages: options.setMessages,
    getActiveId: () => optionsRef.current.getActiveId(),
    streamDisplay,
    aiStreamSideByConversation,
    resolveStreamSender: options.resolveStreamSender,
    getSocket,
  })

  // 中断控制（本地停止标记 + stop_agent_reply）
  const { isAiRunStopped, clearAiRunStoppedLocal, onStopActiveAiReply } =
    useChatViewAiReplyStreamAbortControl({
      getActiveId: () => optionsRef.current.getActiveId(),
      getActiveAiStreamRunId: () => activeAiStreamRunIdRef.current,
      flushPendingOutboundQueue,
      getSocket,
    })

  // 流式增量事件
  const { onAiReplyStart, onAiReplyDelta, onAiReplyThoughtDelta, onAiReplyDone } =
    useChatViewAiReplyStreamTransport({
      getMessages: () => optionsRef.current.getMessages(),
      setMessages: options.setMessages,
      getActiveId: () => optionsRef.current.getActiveId(),
      streamDisplay,
      aiStreamSideByConversation,
      agentRunState,
      bumpAgentRunStateEpoch,
      setAwaitingAiReply,
      isAiRunStopped,
      clearAiRunStoppedLocal,
      removeAiStreamBubble,
      finalizeStoppedAiStreamBubble,
      patchMessageAgentProxyState,
      syncStreamDisplayToBubble,
      appendAiStreamBubbleDraft,
      buildStreamSender,
    })

  // 工具调用（含 task note）
  const { onAiReplyToolStart, onAiReplyToolDone, onAiReplyTaskNote } =
    useChatViewAiReplyStreamToolCalls({
      setMessages: options.setMessages,
      getActiveId: () => optionsRef.current.getActiveId(),
      streamDisplay,
      aiStreamSideByConversation,
      ensureAiStreamBubbleForToolSync,
      syncStreamDisplayToBubble,
    })

  return {
    appendAiStreamBubbleFromSideBufferIfNeeded,
    activeAiStreamRunId,
    aiReplyingByConversationId,
    isConversationAiReplying,
    outboundHoldActive,
    pendingOutboundQueue,
    removePendingOutbound,
    isMessageInputDisabled,
    enqueueOrDispatchOutbound,
    flushPendingOutboundQueue,
    onStopActiveAiReply,
    onAiReplyStart,
    onAiReplyDelta,
    onAiReplyThoughtDelta,
    onAiReplyTaskNote,
    onAiReplyDone,
    onAiReplyToolStart,
    onAiReplyToolDone,
    onRetryAgentProxy,
    onConversationAgentState: applyConversationAgentState,
  }
}
