import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import {
  imConversationIdsEqual,
  normalizeImConversationId,
} from '@zengchaowu/shared/functions/im/imConversationId'
import type {
  AiReplyToolDonePayload,
  AiReplyToolStartPayload,
} from '@zengchaowu/shared/functions/ai/aiAgentToolTimeline'
import type { createAiReplyStreamDisplayState } from '@zengchaowu/shared/functions/ai/aiReplyStreamDisplay'
import { mergeFileChangeOntoAiStreamMessage } from '@zengchaowu/shared/functions/im/imAiStreamFileChanges'
import type { AiStreamSideBuffer } from '@zengchaowu/shared/functions/im/imAiStreamSideBuffer'
import type { AiReplyStreamPayload } from '../chatViewAiReplyStreamTypes'

/**
 * AI 回复流「工具调用处理」子模块：tool start/done/task note 写入 displaySpec 并同步气泡。
 * 对应 Vue `useChatViewAiReplyStreamToolCalls`。
 */
export interface UseChatViewAiReplyStreamToolCallsOptions {
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  getActiveId: () => string | null
  streamDisplay: ReturnType<typeof createAiReplyStreamDisplayState>
  aiStreamSideByConversation: Map<string, AiStreamSideBuffer>
  ensureAiStreamBubbleForToolSync: (runId: string, conversationId: string) => void
  syncStreamDisplayToBubble: (runId: string) => void
}

export function useChatViewAiReplyStreamToolCalls(
  options: UseChatViewAiReplyStreamToolCallsOptions,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const { streamDisplay, aiStreamSideByConversation } = options

  const onAiReplyToolStart = useCallback(
    (raw: unknown) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
      const p = raw as AiReplyToolStartPayload & { argumentsPreview?: string }
      const runId = String(p.runId ?? '').trim()
      const conversationId = String(p.conversationId ?? '').trim()
      if (!runId || !conversationId) return
      streamDisplay.onToolStart(p)
      optionsRef.current.ensureAiStreamBubbleForToolSync(runId, conversationId)
    },
    [streamDisplay],
  )

  const onAiReplyToolDone = useCallback(
    (raw: unknown) => {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return
      const p = raw as AiReplyToolDonePayload
      const runId = String(p.runId ?? '').trim()
      const conversationId = String(p.conversationId ?? '').trim()
      if (!runId || !conversationId) return
      streamDisplay.onToolDone(p)
      optionsRef.current.ensureAiStreamBubbleForToolSync(runId, conversationId)
      if (p.fileChange) {
        optionsRef.current.setMessages((prev) => {
          const merged = mergeFileChangeOntoAiStreamMessage(prev, runId, p.fileChange)
          return merged.changed ? merged.next : prev
        })
      }
    },
    [streamDisplay],
  )

  const onAiReplyTaskNote = useCallback(
    (p: AiReplyStreamPayload & { toolCallId?: string; delta: string }) => {
      const toolCallId = String(p.toolCallId ?? '').trim()
      const delta = String(p.delta ?? '')
      if (!toolCallId || !delta) return
      const key = normalizeImConversationId(p.conversationId)
      const buf = key ? aiStreamSideByConversation.get(key) : undefined
      if (!buf || buf.runId !== p.runId) return
      streamDisplay.appendTaskNote(p.runId, toolCallId, delta)
      if (!imConversationIdsEqual(p.conversationId, optionsRef.current.getActiveId())) return
      optionsRef.current.ensureAiStreamBubbleForToolSync(p.runId, p.conversationId)
      optionsRef.current.syncStreamDisplayToBubble(p.runId)
    },
    [aiStreamSideByConversation, streamDisplay],
  )

  return {
    onAiReplyToolStart,
    onAiReplyToolDone,
    onAiReplyTaskNote,
  }
}