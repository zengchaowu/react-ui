import { useCallback, useEffect, useRef } from 'react'
import type { ImMessage } from '@zengchaowu/shared/functions/chat/api/im'
import { getAdminImDb } from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { imConversationIdsEqual } from '@zengchaowu/shared/functions/im/imConversationId'
import { isServerPersistedImMessageId } from '@zengchaowu/shared/functions/im/imMessageId'
import { readImCallSocket } from '../imCall/imCallRuntimeConfig'
import { useChatViewDesktopImNotify, type ChatViewUserProfile } from './useChatViewDesktopImNotify'
import {
  useChatViewImInboundHandlers,
  type UseChatViewImInboundHandlersOptions,
} from './useChatViewImInboundHandlers'
import {
  useChatViewImSocket,
  type UseChatViewImSocketOptions,
} from './useChatViewImSocket'

/**
 * 聊天页「实时通道 + 已读回执」子 hook：入站消息处理、服务端 ack 后的已读上报、
 * 桌面通知、socket 监听绑定。
 *
 * 对应 Vue `useChatViewPageRealtime`；Vue 用 `watch(imGatewaySocketRef)` 在 token 刷新后
 * 重建 socket 时重新绑定，React 侧改为返回 `setupImSocket`，由宿主在建连后调用
 * （`useChatViewImSocket` 内部 WeakSet 去重，重复调用安全）。
 */
export interface UseChatViewPageRealtimeOptions extends UseChatViewImInboundHandlersOptions {
  /** 出站 inflight 集合：socket 入站处理需要按 clientMessageId 清理（此处必传） */
  outboundInflight: Set<string>
  /** 服务端确认落库后补记已读（消息列表与未读数同步） */
  applyConversationReadAfterServerAck: (
    conversationId: string,
    db: Awaited<ReturnType<typeof getAdminImDb>>,
    messageIds?: string[],
  ) => Promise<boolean>
  patchActiveConversationMessageFromImRow: UseChatViewImSocketOptions['patchActiveConversationMessageFromImRow']
  refreshConversationsFromDexie: UseChatViewImSocketOptions['refreshConversationsFromDexie']
  markOutboundFailed: UseChatViewImSocketOptions['markOutboundFailed']
  onAiReplyStart: UseChatViewImSocketOptions['onAiReplyStart']
  onAiReplyDelta: UseChatViewImSocketOptions['onAiReplyDelta']
  onAiReplyThoughtDelta: UseChatViewImSocketOptions['onAiReplyThoughtDelta']
  onAiReplyTaskNote: UseChatViewImSocketOptions['onAiReplyTaskNote']
  onAiReplyDone: UseChatViewImSocketOptions['onAiReplyDone']
  onAiReplyToolStart: UseChatViewImSocketOptions['onAiReplyToolStart']
  onAiReplyToolDone: UseChatViewImSocketOptions['onAiReplyToolDone']
  conversationMemberProfileCache: Map<string, Map<string, ChatViewUserProfile>>
}

export function useChatViewPageRealtime(options: UseChatViewPageRealtimeOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const {
    applyConversationMessagesCleared,
    applyConversationGone,
    imHandleMessageDeleted,
    imHandleNewMessage: rawImHandleNewMessage,
  } = useChatViewImInboundHandlers(options)

  const imHandleNewMessage = useCallback(
    async (msg: ImMessage) => {
      await rawImHandleNewMessage(msg)
      const current = optionsRef.current
      const cid = current.getActiveId()
      if (!cid || !imConversationIdsEqual(msg.conversation_id, cid)) return
      const uid = getAuthSub()
      if (uid && msg.sender_id === uid) return
      if (!isServerPersistedImMessageId(msg.id)) return
      if (msg.status === 'read') return
      const db = await getAdminImDb(uid)
      await current.applyConversationReadAfterServerAck(cid, db, [String(msg.id)])
    },
    [rawImHandleNewMessage],
  )

  useChatViewDesktopImNotify({
    conversations: options.getConversations(),
    conversationMemberProfileCache: options.conversationMemberProfileCache,
  })

  const { setupImSocket } = useChatViewImSocket({
    activeId: options.getActiveId(),
    outboundInflight: options.outboundInflight,
    patchActiveConversationMessageFromImRow: options.patchActiveConversationMessageFromImRow,
    refreshConversationsFromDexie: options.refreshConversationsFromDexie,
    markOutboundFailed: options.markOutboundFailed,
    imHandleNewMessage,
    imHandleMessageDeleted,
    applyConversationMessagesCleared,
    applyConversationGone,
    onAiReplyStart: options.onAiReplyStart,
    onAiReplyDelta: options.onAiReplyDelta,
    onAiReplyThoughtDelta: options.onAiReplyThoughtDelta,
    onAiReplyTaskNote: options.onAiReplyTaskNote,
    onAiReplyDone: options.onAiReplyDone,
    onAiReplyToolStart: options.onAiReplyToolStart,
    onAiReplyToolDone: options.onAiReplyToolDone,
  })

  /** 首帧若 socket 已存在则立即绑定；token 刷新后由宿主再次调用 `setupImSocket` */
  useEffect(() => {
    if (readImCallSocket()) setupImSocket()
  }, [setupImSocket])

  return {
    applyConversationMessagesCleared,
    applyConversationGone,
    imHandleMessageDeleted,
    imHandleNewMessage,
    setupImSocket,
  }
}