import { useEffect, useRef } from 'react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { registerDesktopImNotifyEnricher } from '@zengchaowu/shared/functions/chat/lib/desktopImNotifications'
import { imConversationIdsEqual } from '@zengchaowu/shared/functions/im/imConversationId'

export type ChatViewUserProfile = { name: string; avatar?: string }

export interface UseChatViewDesktopImNotifyOptions {
  conversations: readonly ChatConversation[]
  conversationMemberProfileCache: Map<string, Map<string, ChatViewUserProfile>>
}

/**
 * 桌面端 IM 通知的会话标题 / 发送者昵称补全（对应 vue `useChatViewDesktopImNotify`）。
 * enricher 始终读取最新的会话与成员缓存，注册一次即可。
 */
export function useChatViewDesktopImNotify(options: UseChatViewDesktopImNotifyOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  useEffect(() => {
    return registerDesktopImNotifyEnricher((msg) => {
      const { conversations, conversationMemberProfileCache } = optionsRef.current
      const cid = String(msg.conversation_id ?? '')
      const conv = cid
        ? conversations.find((c) => imConversationIdsEqual(c.id, cid))
        : undefined
      const title = conv?.name?.trim() || ''
      const senderMap = cid ? conversationMemberProfileCache.get(cid) : undefined
      const senderName = senderMap?.get(String(msg.sender_id ?? ''))?.name
      return {
        conversationTitle: title || undefined,
        senderDisplayName: senderName,
      }
    })
  }, [])
}