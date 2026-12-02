import {
  requestImConversationOnlineUsers,
  type ImOnlineUsersPayload,
  type ImOnlineUsersSocket,
} from '@zengchaowu/shared/functions/im/requestImConversationOnlineUsers'
import { ensureImCallSocketConnection } from '../hooks/imCall/imCallRuntimeConfig'

export type { ImOnlineUsersPayload }

/**
 * 通过 IM Socket `get_online_users` 拉取会话内在线成员（一次请求/响应）。
 * Socket 由宿主经 `configureImCallRuntime({ ensureSocketConnection })` 注入，
 * 请求 / 超时收敛在 shared；React 侧没有 socket 单例。
 */
export async function requestConversationOnlineUsers(
  conversationId: string,
  opts?: { timeoutMs?: number; socket?: ImOnlineUsersSocket | null },
): Promise<string[]> {
  const socket =
    opts?.socket ??
    (ensureImCallSocketConnection() as unknown as ImOnlineUsersSocket | null)
  return requestImConversationOnlineUsers<ReturnType<typeof setTimeout>>({
    conversationId,
    socket,
    timeoutMs: opts?.timeoutMs,
    setTimeout: (handler, timeoutMs) => setTimeout(handler, timeoutMs),
    clearTimeout: (handle) => clearTimeout(handle),
  })
}