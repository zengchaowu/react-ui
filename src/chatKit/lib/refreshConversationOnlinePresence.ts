import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { requestConversationOnlineUsers } from './imConversationOnlinePresence'
import {
  isDualConversationPeerOnline,
  mergeDualConversationOnlineFromPrevious,
} from '@zengchaowu/shared/functions/im/imConversationListOnlinePresence'
import { normalizeImConversationId } from '@zengchaowu/shared/functions/im/imConversationId'
import { chatConversationIsMultiParty } from '@zengchaowu/shared/functions/im/imConversationParty'

/** 会话列表状态写回（对应 Vue 对 `conversations` Ref 的赋值） */
export type ConversationListSetter = (
  updater: (prev: ChatConversation[]) => ChatConversation[],
) => void

/** 整表替换时保留上一版的双人会话在线态（列表重排不应把「在线」闪成离线） */
export function replaceConversationsPreservingDualOnline(
  next: ChatConversation[],
  setConversations: ConversationListSetter,
): void {
  setConversations((prev) => {
    mergeDualConversationOnlineFromPrevious(prev, next)
    return next
  })
}

/**
 * 进入双人会话时拉取一次在线状态，更新列表项 `isOnline`（消息列顶栏「在线/离线」）。
 * Vue 侧直接改 `target.isOnline`；React 侧用 setter 生成新数组。
 */
export async function refreshDualConversationOnlinePresence(
  conversationId: string,
  conversations: ChatConversation[],
  setConversations: ConversationListSetter,
): Promise<boolean | null> {
  const cid = normalizeImConversationId(conversationId)
  if (!cid) return null

  const row = conversations.find((c) => c.id === cid)
  if (!row || chatConversationIsMultiParty(row)) return null

  const onlineUsers = await requestConversationOnlineUsers(cid)
  const peerOnline = isDualConversationPeerOnline(onlineUsers, getAuthSub())
  setConversations((prev) =>
    prev.map((c) =>
      c.id === cid && !chatConversationIsMultiParty(c) ? { ...c, isOnline: peerOnline } : c,
    ),
  )
  return peerOnline
}