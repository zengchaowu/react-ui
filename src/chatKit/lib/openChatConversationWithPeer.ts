import type { ImConversation } from '@zengchaowu/shared/functions/chat/api/im'
import { executeOpenChatConversationWithPeer } from '@zengchaowu/shared/functions/im/executeOpenChatConversationWithPeer'
import { navigateToChatConversation } from './navigateToChatConversation'

type OpenPeerInAppHandler = (peerUserId: string) => Promise<void>

let inAppOpenPeerConversation: OpenPeerInAppHandler | null = null

/**
 * ChatView 挂载时注册：在消息页内 getOrCreate 并选中会话（与发起会话输入账号一致）。
 * 卸载时传 null 清除。
 */
export function bindChatOpenPeerConversation(handler: OpenPeerInAppHandler | null): void {
  inAppOpenPeerConversation = handler
}

/**
 * 按对方 userId/手机号打开或创建双人会话并选中。
 * 已在消息页时走 in-app 处理器；否则 getOrCreate 后跳转并依赖 pending + 会话同步。
 */
export async function openChatConversationWithPeer(
  peerUserId: string,
  getOrCreate: (peer: string) => Promise<ImConversation>,
): Promise<void> {
  return executeOpenChatConversationWithPeer({
    peerUserId,
    openPeerInApp: inAppOpenPeerConversation ?? undefined,
    getOrCreate,
    navigateToConversation: navigateToChatConversation,
  })
}