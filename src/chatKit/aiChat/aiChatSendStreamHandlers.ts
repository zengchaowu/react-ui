import type { NamedSseHandlers } from '@zengchaowu/shared/types/named-sse'
import type {
  AiChatMessage,
  AiChatSession,
} from '@zengchaowu/shared/functions/chat/api/aiChat'
import {
  isPlaceholderAiChatSessionTitle,
  mapAiChatSessionFromSseRecord,
  titleFromAiChatFirstMessage,
} from '@zengchaowu/shared/functions/ai/aiChatSessionOps'
import {
  AI_INSUFFICIENT_POINTS_HINT,
  isAiInsufficientPointsError,
} from '@zengchaowu/shared/functions/ai/aiInsufficientPoints'
import type { AiChatStreamBridge } from './useAiChatStreamBridge'
import type { AiChatSessionController } from './useAiChatSessionController'

/** 本地用户消息补丁（发送失败时回写 send_status / send_error） */
export type AiChatLocalUserMessagePatch = Partial<AiChatMessage> & {
  send_status?: 'failed'
  send_error?: string
}

/** SSE 事件处理上下文：由发送链路组装并注入积分刷新 / 充值能力 */
export type AiChatSendStreamContext = {
  myStreamId: number
  text: string
  stream: AiChatStreamBridge
  session: AiChatSessionController
  getMessages: () => AiChatMessage[]
  setMessages: (updater: (prev: AiChatMessage[]) => AiChatMessage[]) => void
  getSelectedModelId: () => string | null
  loadMessages: (sessionId: string) => Promise<void>
  getSessionId: () => string | null
  setSessionId: (sessionId: string) => void
  markStreamOpened: () => void
  patchLocalUserMessage: (patch: AiChatLocalUserMessagePatch) => void
  refreshPointsBalance: () => void | Promise<unknown>
  openPointsRecharge: () => void | Promise<unknown>
}

/**
 * 发送链路的 SSE 事件处理：会话落库、增量转发、完成落库、失败兜底。
 * 由 createUseAiChatSendPipeline 组装后交给 api.streamMessage / streamFirstMessage / streamFork。
 * 对应 Vue `createAiChatSendStreamHandlers`：`Ref` 入参改为 getter / 函数式 setState。
 */
export function createAiChatSendStreamHandlers(
  ctx: AiChatSendStreamContext,
): NamedSseHandlers {
  const { myStreamId, text, stream, session } = ctx

  return {
    onStarted: (payload: { user_message_id?: string }) => {
      ctx.markStreamOpened()
      const nextId = payload.user_message_id?.trim()
      if (nextId) ctx.patchLocalUserMessage({ id: nextId })
    },
    onSession: (raw: Record<string, unknown>) => {
      const mapped = mapAiChatSessionFromSseRecord(raw) as AiChatSession
      const mappedSession: AiChatSession = {
        ...mapped,
        title: isPlaceholderAiChatSessionTitle(mapped.title)
          ? titleFromAiChatFirstMessage(text)
          : mapped.title,
      }
      ctx.setSessionId(mappedSession.id)
      session.adoptStreamedSession(mappedSession, myStreamId)
      const pendingOnSession = stream.getPending(myStreamId)
      if (pendingOnSession) pendingOnSession.sessionId = mappedSession.id
      ctx.patchLocalUserMessage({ session_id: mappedSession.id })
    },
    onDelta: (t: string) => {
      ctx.markStreamOpened()
      const pending = stream.getPending(myStreamId)
      if (pending) pending.assistantText += t
      if (!stream.isViewBound(myStreamId)) return
      stream.setStreamingAssistant(
        pending?.assistantText ?? `${stream.streamingAssistant}${t}`,
      )
    },
    onDone: (payload: {
      message_id: string
      content: string
      session_id?: string
      user_message_id?: string
      knowledge_sources?: Array<{
        documentId: string
        title: string
        score: number
        snippet: string
        collectionId?: string
      }>
      llm_context?: Record<string, unknown>
    }) => {
      const nextId = payload.user_message_id?.trim()
      if (nextId) ctx.patchLocalUserMessage({ id: nextId })
      const sid =
        payload.session_id ??
        ctx.getSessionId() ??
        session.activeSessionId ??
        ''
      const pending = stream.getPending(myStreamId)
      const finalContent =
        payload.content || pending?.assistantText || stream.streamingAssistant
      if (stream.isViewBound(myStreamId)) {
        const knowledge_sources = Array.isArray(payload.knowledge_sources)
          ? payload.knowledge_sources
          : []
        ctx.setMessages((prev) => [
          ...prev.filter((m) => m.id !== '__streaming__'),
          {
            id: payload.message_id || `asst-${Date.now()}`,
            session_id: sid,
            role: 'assistant' as const,
            content: finalContent,
            model_id: ctx.getSelectedModelId(),
            created_at: new Date().toISOString(),
            ...((knowledge_sources.length > 0 || payload.llm_context)
              ? {
                  request_parameters: {
                    ...(knowledge_sources.length > 0
                      ? { knowledge_sources }
                      : {}),
                    ...(payload.llm_context
                      ? { llm_context: payload.llm_context }
                      : {}),
                  },
                }
              : {}),
          },
        ])
        stream.clearViewStreamUi()
        void ctx.refreshPointsBalance()
      } else if (session.activeSessionId === sid) {
        void ctx.loadMessages(sid)
      }
      stream.finishPendingStream(myStreamId)
      if (sid) session.bumpSessionAfterMessage(sid, text)
    },
    onError: (msg: string) => {
      const wasViewBound = stream.isViewBound(myStreamId)
      const sid = ctx.getSessionId() ?? session.activeSessionId ?? ''
      stream.finishPendingStream(myStreamId)
      if (wasViewBound) {
        const reason = isAiInsufficientPointsError({ message: msg })
          ? AI_INSUFFICIENT_POINTS_HINT
          : msg
        if (isAiInsufficientPointsError({ message: msg })) {
          void ctx.refreshPointsBalance()
          void ctx.openPointsRecharge()
        }
        if (sid && reason.trim()) {
          ctx.setMessages((prev) => [
            ...prev.filter((m) => m.id !== '__streaming__'),
            {
              id: `asst-error-${Date.now()}`,
              session_id: sid,
              role: 'assistant' as const,
              content: reason,
              model_id: ctx.getSelectedModelId(),
              created_at: new Date().toISOString(),
            },
          ])
        }
      }
    },
  }
}