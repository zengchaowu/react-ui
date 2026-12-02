import type { ChatReadonlyMessageActions } from '../../components/CwChatReadonlyMessageBubbleList/chatReadonlyMessageActions'
import { chatDownloadByUrl, resolveFileMessageDownloadProgress } from './download/chatDownloadByUrl'
import { chatRevealLocalFile } from './download/chatRevealLocalFile'
import { copyChatMessageContent } from '@zengchaowu/shared/functions/chat/lib/copyChatMessageContent'
import { showImMessageCopyFeedback } from './copyTextWithChatFeedback'

/** 只读消息列表（聊天记录 / 合并转发详情）动作实现：本平台分叉集中在 download / reveal / 复制反馈 */
export const chatReadonlyMessageActions: ChatReadonlyMessageActions = {
  downloadByUrl: chatDownloadByUrl,
  resolveFileDownloadProgress: resolveFileMessageDownloadProgress,
  revealLocalFile: chatRevealLocalFile,
  copyMessageContent:
    copyChatMessageContent as unknown as ChatReadonlyMessageActions['copyMessageContent'],
  showCopyFeedback: showImMessageCopyFeedback,
}