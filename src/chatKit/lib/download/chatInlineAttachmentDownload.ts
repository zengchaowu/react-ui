import { useMemo, useSyncExternalStore } from 'react'
import type { ChatInlineAttachmentListItem } from '@zengchaowu/shared/types/im-chat'
import {
  patchChatInlineAttachmentDownloadProgressEntry,
  type ChatInlineAttachmentDownloadProgressEntry,
} from '@zengchaowu/shared/functions/download/chatInlineAttachmentDownloadProgress'
import { executeChatInlineAttachmentDownload } from '@zengchaowu/shared/functions/download/executeChatInlineAttachmentDownload'
import { inlineAttachmentDownloadKey } from '@zengchaowu/shared/functions/im/imChatInlineAttachmentDisplay'
import { resolveBrowserRandomUUIDProvider } from '@zengchaowu/shared/functions/im/newImClientMessageIdFromBrowser'
import { showMessage } from '../../../utils/appMessage'
import { translateCwText } from '../../../i18n'
// 副作用：注册 commonChatKit 域文案（本模块不在组件内，只能走 translateCwText）
import '../../../i18n/domains/commonChatKit'
import { download } from './index'
import { isElectronDownloadAvailable } from '@zengchaowu/shared/functions/chat/lib/download/electron'
import { showChatDownloadCompleteToast } from './chatDownloadCompleteToast'

export type ChatInlineAttachmentDownloadProgress = ChatInlineAttachmentDownloadProgressEntry

/** 模块级进度表（对应 Vue 版 `reactive({})`） */
const progressByKey = new Map<string, ChatInlineAttachmentDownloadProgressEntry>()

/** 弹窗/列表订阅进度时 bump，保证 dynamic dialog 内也能重绘 */
let inlineAttachmentDownloadRevision = 0

const inlineAttachmentDownloadRevisionListeners = new Set<() => void>()

/** 订阅进度版本号变化（React `useSyncExternalStore` 订阅源） */
export function subscribeInlineAttachmentDownloadRevision(
  listener: () => void,
): () => void {
  inlineAttachmentDownloadRevisionListeners.add(listener)
  return () => {
    inlineAttachmentDownloadRevisionListeners.delete(listener)
  }
}

/** 当前进度版本号快照 */
export function getInlineAttachmentDownloadRevision(): number {
  return inlineAttachmentDownloadRevision
}

/** 组件内订阅进度版本号；版本号变化即代表任意附件的下载进度有更新 */
export function useInlineAttachmentDownloadRevision(): number {
  return useSyncExternalStore(
    subscribeInlineAttachmentDownloadRevision,
    getInlineAttachmentDownloadRevision,
    getInlineAttachmentDownloadRevision,
  )
}

export function resolveInlineAttachmentDownloadProgress(
  messageId: string,
  index: number,
): ChatInlineAttachmentDownloadProgress | null {
  return progressByKey.get(inlineAttachmentDownloadKey(messageId, index)) ?? null
}

/** 组件内解析附件下载进度：订阅版本号，进度更新后自动重渲染 */
export function useInlineAttachmentDownloadProgress(
  messageId: string,
  index: number,
): ChatInlineAttachmentDownloadProgress | null {
  const revision = useInlineAttachmentDownloadRevision()
  return useMemo(
    () => resolveInlineAttachmentDownloadProgress(messageId, index),
    [messageId, index, revision],
  )
}

function patchProgress(
  key: string,
  patch: Partial<ChatInlineAttachmentDownloadProgressEntry> | null,
): void {
  const next = patchChatInlineAttachmentDownloadProgressEntry(progressByKey.get(key), patch)
  if (next === null) progressByKey.delete(key)
  else progressByKey.set(key, next)
  inlineAttachmentDownloadRevision++
  for (const listener of inlineAttachmentDownloadRevisionListeners) listener()
}

/** Toast 内「打开」链接的 href，由 onLinkClick 解析 */
export { CW_CHAT_TOAST_OPEN_DOWNLOADED_FILE } from './chatDownloadCompleteToast'

/** 消息附件下载：格内自下而上进度，完成后 Toast */
export async function downloadChatInlineAttachmentWithProgress(
  item: ChatInlineAttachmentListItem,
  index: number,
  messageId: string,
): Promise<void> {
  if (typeof navigator === 'undefined') return
  await executeChatInlineAttachmentDownload({
    item,
    index,
    messageId,
    userAgent: navigator.userAgent,
    isElectronDownloadAvailable,
    randomUUID: resolveBrowserRandomUUIDProvider(),
    download,
    onTrackProgress: patchProgress,
    showCompleteToast: showChatDownloadCompleteToast,
    showGenericComplete: () => showMessage(translateCwText('commonChatKit.download.complete'), 'success'),
    showError: (message) => showMessage(message, 'error'),
    resolveProgressKey: inlineAttachmentDownloadKey,
  })
}