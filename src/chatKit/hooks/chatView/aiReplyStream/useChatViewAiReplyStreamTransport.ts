import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  imConversationIdsEqual,
  normalizeImConversationId,
} from '@zengchaowu/shared/functions/im/imConversationId'
import { formatImMessageDisplayTime } from '@zengchaowu/shared/functions/im/imMessageDisplayTime'
import type { createAiReplyStreamDisplayState } from '@zengchaowu/shared/functions/ai/aiReplyStreamDisplay'
import { buildAiStreamMarkdownBubbleDraft } from '@zengchaowu/shared/functions/im/imAiStreamUi'
import {
  clearConversationAgentRunFromAiReplyDone,
  registerConversationAgentRunFromAiReplyStart,
  type createConversationAgentRunState,
} from '@zengchaowu/shared/functions/im/imConversationAgentRunState'
import {
  resolveAiReplyDoneActiveConversationAction,
  type AiReplyDonePayload,
} from '@zengchaowu/shared/functions/im/imAiStreamReplyDone'
import {
  findChatMessageIndexByAiStreamRunId,
  type AiStreamSideBuffer,
} from '@zengchaowu/shared/functions/im/imAiStreamSideBuffer'
import { resolveStoppedAiStreamBubbleCleanupAction } from '@zengchaowu/shared/functions/im/imAiStreamStoppedRun'
import { showMessage } from '../../../../utils/appMessage'
import type { AiReplyStreamPayload } from '../chatViewAiReplyStreamTypes'

/**
 * AI 回复流「流式增量事件」子模块：start / delta / thought / done 的缓冲与落盘。
 * 对应 Vue `useChatViewAiReplyStreamTransport`；`agentRunStateEpoch.value += 1` 改为 `bumpAgentRunStateEpoch()`。
 */
export interface UseChatViewAiReplyStreamTransportOptions {
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  getActiveId: () => string | null
  streamDisplay: ReturnType<typeof createAiReplyStreamDisplayState>
  aiStreamSideByConversation: Map<string, AiStreamSideBuffer>
  agentRunState: ReturnType<typeof createConversationAgentRunState>
  bumpAgentRunStateEpoch: () => void
  setAwaitingAiReply: (conversationId: string | null | undefined, on: boolean) => void
  isAiRunStopped: (runId: string) => boolean
  clearAiRunStoppedLocal: (runId: string) => void
  removeAiStreamBubble: (runId: string) => void
  finalizeStoppedAiStreamBubble: (runId: string) => void
  patchMessageAgentProxyState: (
    replyToMessageId: string | number,
    retryable: boolean,
    errorText?: string,
  ) => void
  syncStreamDisplayToBubble: (runId: string) => void
  appendAiStreamBubbleDraft: (input: {
    runId: string
    conversationId: string
    assistantUserId: string
    content: string
  }) => void
  buildStreamSender: (
    conversationId: string,
    assistantUserId: string,
  ) => ChatMessage['sender']
}

export function useChatViewAiReplyStreamTransport(
  options: UseChatViewAiReplyStreamTransportOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const { streamDisplay, aiStreamSideByConversation, agentRunState } = options

  const onAiReplyStart = useCallback(
    (p: AiReplyStreamPayload) => {
      const current = optionsRef.current
      registerConversationAgentRunFromAiReplyStart(agentRunState, p)
      current.bumpAgentRunStateEpoch()
      current.setAwaitingAiReply(p.conversationId, false)
      current.clearAiRunStoppedLocal(p.runId)
      streamDisplay.clearRun(p.runId)
      const key = normalizeImConversationId(p.conversationId)
      if (key) {
        aiStreamSideByConversation.set(key, {
          runId: p.runId,
          assistantUserId: p.assistantUserId,
          replyToMessageId: p.replyToMessageId,
          content: '',
        })
      }
      if (!imConversationIdsEqual(p.conversationId, current.getActiveId())) return
      current.patchMessageAgentProxyState(p.replyToMessageId, false, undefined)
      const draft = buildAiStreamMarkdownBubbleDraft({
        runId: p.runId,
        conversationId: p.conversationId,
        assistantUserId: p.assistantUserId,
        content: '',
        viewerUserId: getAuthSub(),
        sender: current.buildStreamSender(p.conversationId, p.assistantUserId),
        timeLabel: formatImMessageDisplayTime(new Date().toISOString()),
      })
      current.removeAiStreamBubble(p.runId)
      current.setMessages((prev) => [...prev, draft])
    },
    [agentRunState, aiStreamSideByConversation, streamDisplay],
  )

  const onAiReplyDelta = useCallback(
    (p: AiReplyStreamPayload & { delta: string }) => {
      const current = optionsRef.current
      const key = normalizeImConversationId(p.conversationId)
      const buf = key ? aiStreamSideByConversation.get(key) : undefined
      if (!buf || buf.runId !== p.runId) return
      streamDisplay.appendDelta(p.runId, p.delta)
      buf.content = streamDisplay.getAggregateContent(p.runId)

      if (!imConversationIdsEqual(p.conversationId, current.getActiveId())) return

      const exists =
        findChatMessageIndexByAiStreamRunId(current.getMessages(), p.runId) !== -1
      if (!exists) {
        current.appendAiStreamBubbleDraft({
          runId: p.runId,
          conversationId: p.conversationId,
          assistantUserId: p.assistantUserId,
          content: buf.content,
        })
        return
      }
      current.syncStreamDisplayToBubble(p.runId)
    },
    [aiStreamSideByConversation, streamDisplay],
  )

  const onAiReplyThoughtDelta = useCallback(
    (p: AiReplyStreamPayload & { delta: string }) => {
      const current = optionsRef.current
      const key = normalizeImConversationId(p.conversationId)
      const buf = key ? aiStreamSideByConversation.get(key) : undefined
      if (!buf || buf.runId !== p.runId) return
      streamDisplay.appendThought(p.runId, p.delta)

      if (!imConversationIdsEqual(p.conversationId, current.getActiveId())) return

      const exists =
        findChatMessageIndexByAiStreamRunId(current.getMessages(), p.runId) !== -1
      if (!exists) {
        current.appendAiStreamBubbleDraft({
          runId: p.runId,
          conversationId: p.conversationId,
          assistantUserId: p.assistantUserId,
          content: buf.content,
        })
        return
      }
      current.syncStreamDisplayToBubble(p.runId)
    },
    [aiStreamSideByConversation, streamDisplay],
  )

  const onAiReplyDone = useCallback(
    (
      p: AiReplyStreamPayload & {
        messageId?: string | number
        empty?: boolean
        error?: string
        reason?: string
        retryable?: boolean
        aborted?: boolean
        abortSource?: string
        stopped?: boolean
        trace?: string
        sessionRunId?: string
        taskRunId?: string
      },
    ) => {
      const current = optionsRef.current
      const convKey = normalizeImConversationId(p.conversationId)
      const notifyRunFailure = (patch?: { errorText?: string; retryable?: boolean }) => {
        const text = patch?.errorText?.trim()
        if (!text) return
        showMessage(text, patch?.retryable ? 'warning' : 'error')
      }
      try {
        if (current.isAiRunStopped(p.runId)) {
          current.clearAiRunStoppedLocal(p.runId)
          if (resolveStoppedAiStreamBubbleCleanupAction(p.messageId) === 'remove') {
            current.removeAiStreamBubble(p.runId)
          } else {
            current.finalizeStoppedAiStreamBubble(p.runId)
          }
          return
        }

        if (!imConversationIdsEqual(p.conversationId, current.getActiveId())) return

        const activeAction = resolveAiReplyDoneActiveConversationAction(
          p as AiReplyDonePayload,
          current.getMessages(),
        )
        if (activeAction?.kind === 'remove_stream_bubble_only') {
          current.removeAiStreamBubble(p.runId)
          return
        }
        if (
          activeAction?.kind === 'patch_agent_proxy' ||
          activeAction?.kind === 'patch_agent_proxy_then_remove' ||
          activeAction?.kind === 'finalize_stream_and_patch'
        ) {
          current.patchMessageAgentProxyState(
            activeAction.patch.replyToMessageId,
            activeAction.patch.retryable,
            activeAction.patch.errorText,
          )
          notifyRunFailure(activeAction.patch)
          if (activeAction.kind === 'finalize_stream_and_patch') {
            current.finalizeStoppedAiStreamBubble(p.runId)
            return
          }
          if (activeAction.kind === 'patch_agent_proxy') return
          current.removeAiStreamBubble(p.runId)
          return
        }
        if (activeAction?.kind === 'remove_stream_bubble') {
          current.removeAiStreamBubble(p.runId)
        }
      } finally {
        if (convKey) aiStreamSideByConversation.delete(convKey)
        streamDisplay.clearRun(p.runId)
        clearConversationAgentRunFromAiReplyDone(agentRunState, p)
        current.setAwaitingAiReply(p.conversationId, false)
        current.bumpAgentRunStateEpoch()
      }
    },
    [agentRunState, aiStreamSideByConversation, streamDisplay],
  )

  return {
    onAiReplyStart,
    onAiReplyDelta,
    onAiReplyThoughtDelta,
    onAiReplyDone,
  }
}