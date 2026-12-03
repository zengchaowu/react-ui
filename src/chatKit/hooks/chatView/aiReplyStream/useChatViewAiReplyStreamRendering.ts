import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import {
  imConversationIdsEqual,
  normalizeImConversationId,
} from '@zengchaowu/shared/functions/im/imConversationId'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { formatImMessageDisplayTime } from '@zengchaowu/shared/functions/im/imMessageDisplayTime'
import { filterListExcludingIds } from '@zengchaowu/shared/functions/array/filterListExcludingIds'
import {
  computePatchedAiStreamBubbleDisplay,
  createAiReplyStreamDisplayState,
} from '@zengchaowu/shared/functions/ai/aiReplyStreamDisplay'
import { aiStreamChatMessageId } from '@zengchaowu/shared/functions/im/imMessageId'
import {
  buildAiStreamMarkdownBubbleDraft,
  buildImAiStreamSenderDisplay,
  finalizeAiStreamBubbleInList,
  hasPersistedAssistantMessageWithSameContent,
  patchChatMessageAgentProxyState,
  removeAiStreamBubbleFromList,
} from '@zengchaowu/shared/functions/im/imAiStreamUi'
import {
  resolveAppendAiStreamFromSideBufferDecision,
  type AiStreamSideBuffer,
} from '@zengchaowu/shared/functions/im/imAiStreamSideBuffer'
import { readImCallSocket } from '../../imCall/imCallRuntimeConfig'
import { showMessage } from '../../../../utils/appMessage'
import { useCommonChatKitText } from '../../../../i18n/domains/commonChatKit'
import type { AiReplyStreamSocket } from '../chatViewAiReplyStreamTypes'

/**
 * AI 回复流「增量缓冲渲染」子模块：side buffer 增量落成气泡、displaySpec 同步、agent proxy 状态回填。
 * 对应 Vue `useChatViewAiReplyStreamRendering`；Vue 的 `messages.value = ...` 改为 `setMessages` 函数式更新。
 */
export interface UseChatViewAiReplyStreamRenderingOptions {
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  getActiveId: () => string | null
  streamDisplay: ReturnType<typeof createAiReplyStreamDisplayState>
  aiStreamSideByConversation: Map<string, AiStreamSideBuffer>
  resolveStreamSender?: (
    conversationId: string,
    userId: string,
  ) => { name?: string; avatar?: string } | null | undefined
  getSocket?: () => AiReplyStreamSocket | null | undefined
}

export function useChatViewAiReplyStreamRendering(
  options: UseChatViewAiReplyStreamRenderingOptions,
) {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  const { streamDisplay, aiStreamSideByConversation } = options

  const getSocket = useCallback(
    () => optionsRef.current.getSocket?.() ?? readImCallSocket(),
    [],
  )

  const buildStreamSender = useCallback(
    (conversationId: string, assistantUserId: string): ChatMessage['sender'] =>
      buildImAiStreamSenderDisplay({
        assistantUserId,
        conversationId,
        resolveProfile: optionsRef.current.resolveStreamSender,
        shortId: imMessageShortId,
      }),
    [],
  )

  const setMessages = useCallback(
    (updater: (prev: ChatMessage[]) => ChatMessage[]) => optionsRef.current.setMessages(updater),
    [],
  )

  /** 流式气泡未创建时，用 side buffer 当前内容补建一条（含 displaySpec） */
  const appendAiStreamBubbleDraft = useCallback(
    (input: {
      runId: string
      conversationId: string
      assistantUserId: string
      content: string
    }) => {
      const uid = getAuthSub()
      const displaySpec = streamDisplay.getDisplaySpec(input.runId)
      const draft = buildAiStreamMarkdownBubbleDraft({
        runId: input.runId,
        conversationId: input.conversationId,
        assistantUserId: input.assistantUserId,
        content: input.content,
        viewerUserId: uid,
        sender: buildStreamSender(input.conversationId, input.assistantUserId),
        timeLabel: formatImMessageDisplayTime(new Date().toISOString()),
        ...(displaySpec ? { displaySpec } : {}),
      })
      setMessages((prev) => [...prev, draft])
    },
    [buildStreamSender, setMessages, streamDisplay],
  )

  const appendAiStreamBubbleFromSideBufferIfNeeded = useCallback(
    (conversationId: string): void => {
      if (!imConversationIdsEqual(conversationId, optionsRef.current.getActiveId())) return
      const key = normalizeImConversationId(conversationId)
      const buf = aiStreamSideByConversation.get(key)
      if (!buf?.runId) return
      const runId = buf.runId
      setMessages((prev) => {
        const decision = resolveAppendAiStreamFromSideBufferDecision({
          messages: prev,
          runId,
          assistantUserId: buf.assistantUserId,
          content: buf.content,
          hasPersistedDuplicate: hasPersistedAssistantMessageWithSameContent,
        })
        if (decision === 'already_present') return prev
        if (decision === 'discard_persisted_duplicate') {
          aiStreamSideByConversation.delete(key)
          return removeAiStreamBubbleFromList(prev, runId)
        }
        const uid = getAuthSub()
        const displaySpec = streamDisplay.getDisplaySpec(runId)
        return [
          ...prev,
          buildAiStreamMarkdownBubbleDraft({
            runId,
            conversationId,
            assistantUserId: buf.assistantUserId,
            content: buf.content,
            viewerUserId: uid,
            sender: buildImAiStreamSenderDisplay({
              assistantUserId: buf.assistantUserId,
              conversationId,
              resolveProfile: optionsRef.current.resolveStreamSender,
              shortId: imMessageShortId,
            }),
            timeLabel: formatImMessageDisplayTime(new Date().toISOString()),
            ...(displaySpec ? { displaySpec } : {}),
          }),
        ]
      })
    },
    [aiStreamSideByConversation, setMessages, streamDisplay],
  )

  const removeAiStreamBubble = useCallback(
    (runId: string) => {
      setMessages((prev) => removeAiStreamBubbleFromList(prev, runId))
    },
    [setMessages],
  )

  const finalizeStoppedAiStreamBubble = useCallback(
    (runId: string) => {
      setMessages((prev) => finalizeAiStreamBubbleInList(prev, runId).messages)
    },
    [setMessages],
  )

  const patchMessageAgentProxyState = useCallback(
    (replyToMessageId: string | number, retryable: boolean, errorText?: string) => {
      setMessages((prev) =>
        patchChatMessageAgentProxyState(prev, replyToMessageId, retryable, errorText),
      )
    },
    [setMessages],
  )

  const syncStreamDisplayToBubble = useCallback(
    (runId: string) => {
      setMessages((prev) => {
        const patched = computePatchedAiStreamBubbleDisplay(prev, runId, streamDisplay)
        return patched.changed ? patched.next : prev
      })
    },
    [setMessages, streamDisplay],
  )

  /** 工具事件更新 displaySpec 后，若流式气泡尚未创建则从 side buffer 补建（含工具时间线） */
  const ensureAiStreamBubbleForToolSync = useCallback(
    (runId: string, conversationId: string) => {
      if (!imConversationIdsEqual(conversationId, optionsRef.current.getActiveId())) return
      syncStreamDisplayToBubble(runId)
      const sid = aiStreamChatMessageId(runId)
      const key = normalizeImConversationId(conversationId)
      const buf = key ? aiStreamSideByConversation.get(key) : undefined
      if (!buf?.assistantUserId || buf.runId !== runId) return
      const assistantUserId = buf.assistantUserId
      setMessages((prev) => {
        if (prev.some((m) => String(m.id) === sid)) return prev
        return [
          ...prev,
          buildAiStreamMarkdownBubbleDraft({
            runId,
            conversationId,
            assistantUserId,
            content: streamDisplay.getAggregateContent(runId),
            viewerUserId: getAuthSub(),
            sender: buildImAiStreamSenderDisplay({
              assistantUserId,
              conversationId,
              resolveProfile: optionsRef.current.resolveStreamSender,
              shortId: imMessageShortId,
            }),
            timeLabel: formatImMessageDisplayTime(new Date().toISOString()),
          }),
        ]
      })
    },
    [aiStreamSideByConversation, setMessages, streamDisplay, syncStreamDisplayToBubble],
  )

  const onRetryAgentProxy = useCallback(
    (m: ChatMessage) => {
      if (!m.agentProxyRetryable || !optionsRef.current.getActiveId()) return
      const s = getSocket()
      if (!s?.connected) {
        showMessage(t('commonChatKit.chatView.socketDisconnected'), 'error')
        return
      }
      const cid = optionsRef.current.getActiveId()!
      const mid = m.id
      const prevErr = m.agentProxyError
      patchMessageAgentProxyState(mid, false, undefined)
      s.emit(
        'retry_agent_reply',
        { conversationId: cid, replyToMessageId: mid },
        (res: {
          ok?: boolean
          error?: string
          deletedMessageIds?: Array<string | number>
        }) => {
          if (res?.ok) {
            setMessages((prev) => filterListExcludingIds(prev, res.deletedMessageIds))
            return
          }
          patchMessageAgentProxyState(mid, true, res?.error || prevErr)
          const err = res?.error?.trim()
          if (err) showMessage(err, 'error')
        },
      )
    },
    [getSocket, patchMessageAgentProxyState, setMessages],
  )

  return {
    buildStreamSender,
    appendAiStreamBubbleDraft,
    appendAiStreamBubbleFromSideBufferIfNeeded,
    removeAiStreamBubble,
    finalizeStoppedAiStreamBubble,
    patchMessageAgentProxyState,
    syncStreamDisplayToBubble,
    ensureAiStreamBubbleForToolSync,
    onRetryAgentProxy,
  }
}
