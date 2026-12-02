import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type {
  CwChatDownloadByUrlFn,
  CwChatFileDownloadProgress,
  CwChatRevealLocalFileFn,
} from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CopyBubbleSelectionResult } from '@zengchaowu/shared/functions/im/copyUsingClonedRangesOrMessagePlainText'
import type { ImMentionLabelResolver } from '@zengchaowu/shared/functions/im/imQuotePreview'

/**
 * 只读消息列表的 app 侧动作注入：下载 / 打开本地文件 / 复制反馈在各 app 内有平台分叉
 * （Electron、Capacitor、uni 壳），由 app 组装后传入组件链。
 */
export interface ChatReadonlyMessageActions {
  downloadByUrl: CwChatDownloadByUrlFn
  /** 供 `CwChatMessageCell` 解析文件气泡下载进度（Electron / Android 壳） */
  resolveFileDownloadProgress: (
    chatMessageId: string,
  ) => CwChatFileDownloadProgress | null
  revealLocalFile: CwChatRevealLocalFileFn
  copyMessageContent: (
    m: ChatMessage,
    ranges: Range[],
    options?: {
      resolveMentionLabel?: ImMentionLabelResolver
      selectionRoot?: HTMLElement | null
    },
  ) => Promise<CopyBubbleSelectionResult>
  showCopyFeedback: (result: CopyBubbleSelectionResult) => void
}