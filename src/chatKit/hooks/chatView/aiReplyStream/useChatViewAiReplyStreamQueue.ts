import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import {
  imConversationIdsEqual,
  normalizeImConversationId,
} from '@zengchaowu/shared/functions/im/imConversationId'
import type { createConversationAgentRunState } from '@zengchaowu/shared/functions/im/imConversationAgentRunState'
import {
  canFlushPendingOutboundQueue,
  shouldHoldOutboundForActiveAiStream,
  shouldHoldOutboundOnAiBusySurface,
  shiftPendingOutboundQueueHead,
  type AiStreamOutboundHoldSurface,
} from '@zengchaowu/shared/functions/im/imAiStreamOutboundQueue'
import type { PendingOutboundQueueItem } from '../useChatViewMessageComposerSubmit'

/**
 * AI 回复流「出站队列调度」子模块：AI 回合忙时的出站 hold、待发队列与逐条放行。
 * 对应 Vue `useChatViewAiReplyStreamQueue`；Vue 的 `Ref` / `computed` 改为 getter + state。
 */
export interface UseChatViewAiReplyStreamQueueOptions {
  getActiveId: () => string | null
  getConversations: () => ChatConversation[]
  getCurrentConversation: () => ChatConversation | null
  agentRunState: ReturnType<typeof createConversationAgentRunState>
  activeAiStreamRunId: string | null
  dispatchOutboundSend: (
    conversationId: string,
    clientMessageId: string,
    content: string,
    clientSentAt: string,
    myUserId: string,
    sendRetryCount: number,
    messageType?: string,
    extraDataFallback?: Record<string, unknown>,
  ) => Promise<void>
  outboundHoldSurface: AiStreamOutboundHoldSurface
}

export function useChatViewAiReplyStreamQueue(
  options: UseChatViewAiReplyStreamQueueOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const { agentRunState, activeAiStreamRunId, outboundHoldSurface } = options

  /**
   * 出站已发出、等待 `ai_reply_start`（按会话）。
   * 与 active run 一起构成「AI 回合忙」，避免依赖后端前的空窗连发。
   */
  const [awaitingAiReplyByConversation, setAwaitingAiReplyState] = useState<
    Record<string, true>
  >({})
  const awaitingRef = useRef(awaitingAiReplyByConversation)
  awaitingRef.current = awaitingAiReplyByConversation

  const setAwaitingAiReply = useCallback(
    (conversationId: string | null | undefined, on: boolean) => {
      const key = normalizeImConversationId(conversationId)
      if (!key) return
      setAwaitingAiReplyState((prev) => {
        if (on) return prev[key] ? prev : { ...prev, [key]: true }
        if (!prev[key]) return prev
        const next = { ...prev }
        delete next[key]
        return next
      })
    },
    [],
  )

  const isAwaitingAiReply = useCallback(
    (conversationId: string | null | undefined) => {
      const key = normalizeImConversationId(conversationId)
      return !!(key && awaitingRef.current[key])
    },
    [],
  )

  const activeId = options.getActiveId()
  const currentConversation = options.getCurrentConversation()
  const activeKey = normalizeImConversationId(activeId)
  const awaitingAiReplyForActive = !!(activeKey && awaitingAiReplyByConversation[activeKey])

  const outboundHoldActive = useMemo(
    () =>
      shouldHoldOutboundForActiveAiStream({
        activeAiStreamRunId,
        awaitingAiReply: awaitingAiReplyForActive,
        surface: outboundHoldSurface,
        memberCount: currentConversation?.memberCount,
      }),
    [
      activeAiStreamRunId,
      awaitingAiReplyForActive,
      outboundHoldSurface,
      currentConversation?.memberCount,
    ],
  )

  const isMessageInputDisabled = !currentConversation

  const [pendingOutboundQueue, setPendingOutboundQueue] = useState<
    PendingOutboundQueueItem[]
  >([])
  const pendingQueueRef = useRef(pendingOutboundQueue)
  pendingQueueRef.current = pendingOutboundQueue
  const pendingOutboundQueueFlushingRef = useRef(false)

  const shouldArmAwaitingAfterOutbound = useCallback((conversationId: string) => {
    const current = optionsRef.current
    const conv = current
      .getConversations()
      .find((c) => imConversationIdsEqual(c.id, conversationId))
    return shouldHoldOutboundOnAiBusySurface({
      surface: current.outboundHoldSurface,
      memberCount: conv?.memberCount ?? current.getCurrentConversation()?.memberCount,
    })
  }, [])

  const enqueueOrDispatchOutbound = useCallback(
    async (item: PendingOutboundQueueItem): Promise<void> => {
      const current = optionsRef.current
      const itemRunId = current.agentRunState.resolveActiveRunId(item.conversationId)
      const hold = shouldHoldOutboundForActiveAiStream({
        activeAiStreamRunId: itemRunId,
        awaitingAiReply: isAwaitingAiReply(item.conversationId),
        surface: current.outboundHoldSurface,
        memberCount:
          current
            .getConversations()
            .find((c) => imConversationIdsEqual(c.id, item.conversationId))?.memberCount ??
          current.getCurrentConversation()?.memberCount,
      })
      if (hold) {
        setPendingOutboundQueue((prev) => [...prev, item])
        return
      }
      if (shouldArmAwaitingAfterOutbound(item.conversationId)) {
        setAwaitingAiReply(item.conversationId, true)
      }
      try {
        await current.dispatchOutboundSend(
          item.conversationId,
          item.clientMessageId,
          item.content,
          item.clientSentAt,
          item.myUserId,
          item.sendRetryCount,
          item.messageType,
          item.extraData,
        )
      } catch (err) {
        setAwaitingAiReply(item.conversationId, false)
        throw err
      }
    },
    [isAwaitingAiReply, setAwaitingAiReply, shouldArmAwaitingAfterOutbound],
  )

  const removePendingOutbound = useCallback(
    (clientMessageId: string): PendingOutboundQueueItem | undefined => {
      const id = String(clientMessageId ?? '').trim()
      if (!id) return undefined
      const hit = pendingQueueRef.current.find((i) => i.clientMessageId === id)
      if (!hit) return undefined
      const rest = pendingQueueRef.current.filter((i) => i.clientMessageId !== id)
      pendingQueueRef.current = rest
      setPendingOutboundQueue(rest)
      return hit
    },
    [],
  )

  /** 每回合只放出一条；发出后重新 awaiting，等本轮 AI 结束后再冲下一条 */
  const flushPendingOutboundQueue = useCallback(async (): Promise<void> => {
    const current = optionsRef.current
    if (
      !canFlushPendingOutboundQueue({
        flushing: pendingOutboundQueueFlushingRef.current,
        activeAiStreamRunId: current.activeAiStreamRunId,
        awaitingAiReply: isAwaitingAiReply(current.getActiveId()),
        queueLength: pendingQueueRef.current.length,
      })
    ) {
      return
    }
    pendingOutboundQueueFlushingRef.current = true
    try {
      const { head, rest } = shiftPendingOutboundQueueHead(pendingQueueRef.current)
      if (head === undefined) return
      pendingQueueRef.current = rest
      setPendingOutboundQueue(rest)
      if (shouldArmAwaitingAfterOutbound(head.conversationId)) {
        setAwaitingAiReply(head.conversationId, true)
      }
      try {
        await current.dispatchOutboundSend(
          head.conversationId,
          head.clientMessageId,
          head.content,
          head.clientSentAt,
          head.myUserId,
          head.sendRetryCount,
          head.messageType,
          head.extraData,
        )
      } catch (err) {
        setAwaitingAiReply(head.conversationId, false)
        throw err
      }
    } finally {
      pendingOutboundQueueFlushingRef.current = false
    }
  }, [isAwaitingAiReply, setAwaitingAiReply, shouldArmAwaitingAfterOutbound])

  /** 对应 Vue `watch([activeAiStreamRunId, awaitingAiReplyForActive])`：两者都空闲才放行下一条 */
  useEffect(() => {
    if (!activeAiStreamRunId && !awaitingAiReplyForActive) {
      void flushPendingOutboundQueue()
    }
  }, [activeAiStreamRunId, awaitingAiReplyForActive, flushPendingOutboundQueue])

  return {
    setAwaitingAiReply,
    awaitingAiReplyByConversation,
    awaitingAiReplyForActive,
    outboundHoldActive,
    isMessageInputDisabled,
    pendingOutboundQueue,
    removePendingOutbound,
    enqueueOrDispatchOutbound,
    flushPendingOutboundQueue,
  }
}