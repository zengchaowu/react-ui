import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { openImPeerProfileDialog } from './openImPeerProfileDialog'

/** 点击消息头像/昵称打开对端资料卡；自己的消息不弹（对应 Vue `openChatPeerProfileDialogFromMessage`）。 */
export function openChatPeerProfileDialogFromMessage(m: ChatMessage): void {
  if (m.isOwn) return
  const peerUserId = m.sender?.id?.trim()
  if (!peerUserId) return
  openImPeerProfileDialog({
    peerUserId,
    seedName: m.sender.name,
    seedAvatar: m.sender.avatar,
  })
}