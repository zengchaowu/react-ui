import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { AiStreamOutboundHoldSurface } from '@zengchaowu/shared/functions/im/imAiStreamOutboundQueue'
import type { ImCallSocketHandler } from '../imCall/imCallRuntimeConfig'

/** AI 回复流对外事件负载（与 im socket 事件字段一致，对应 Vue `AiReplyStreamPayload`） */
export type AiReplyStreamPayload = {
  conversationId: string
  assistantUserId: string
  replyToMessageId: string | number
  runId: string
}

/**
 * AI 回复流需要的 socket 结构：`retry_agent_reply` / `stop_agent_reply` 需要 ack 回调，
 * 而 `ImCallSocketLike.emit` 只声明了 payload（宿主传入的真实 Socket 实例可直接赋值）。
 */
export interface AiReplyStreamSocket {
  connected: boolean
  emit: (
    event: string,
    payload?: Record<string, unknown>,
    ack?: (res: any) => void,
  ) => void
  on: (event: string, handler: ImCallSocketHandler) => unknown
}

/**
 * AI 回复流总入口参数（对应 Vue `UseChatViewAiReplyStreamOptions`）。
 * React 侧没有 `Ref`，`messages` / `activeId` / `conversations` / `socket` 均改为 getter，
 * `streamSenderProfileEpoch` 改为 `getStreamSenderProfileEpoch`（变更时触发重渲染与回填）。
 */
export interface UseChatViewAiReplyStreamOptions {
  /** 当前消息列表（对应 Vue `messages`） */
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  getActiveId: () => string | null
  getConversations: () => ChatConversation[]
  getCurrentConversation: () => ChatConversation | null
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
  /** 多人会话成员缓存：用于流式气泡展示助手昵称头像，避免仅显示短 id */
  resolveStreamSender?: (
    conversationId: string,
    userId: string,
  ) => { name?: string; avatar?: string } | null | undefined
  /** 成员缓存更新时返回值变化，用于刷新已存在的 ai_stream_* 行 */
  getStreamSenderProfileEpoch?: () => number
  /** 出站 hold 表面：`code_workspace` 流式中始终入队；`chat` 按 memberCount 判断 */
  outboundHoldSurface: AiStreamOutboundHoldSurface
  /** IM 长连接；缺省读 `readImCallSocket()`（宿主经 `configureImCallRuntime` 注入） */
  getSocket?: () => AiReplyStreamSocket | null | undefined
  /** 加入会话；缺省时不自动 join */
  emitJoinConversation?: (conversationId: string | null) => void
}