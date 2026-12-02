import { useMemo, useSyncExternalStore } from 'react'
import type {
  CwChatDownloadByUrlContext,
  CwChatDownloadByUrlFn,
  CwChatFileDownloadProgress,
} from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import {
  patchChatFileMessageDownloadProgressEntry,
  resolveChatFileMessageDownloadProgressView,
  type ChatFileMessageDownloadProgressEntry,
} from '@zengchaowu/shared/functions/download/chatFileMessageDownloadProgress'
import { executeChatDownloadByUrl } from '@zengchaowu/shared/functions/download/executeChatDownloadByUrl'
import { createBrowserChatFileMessageLocalPathAccess } from '@zengchaowu/shared/functions/chat/lib/download/createBrowserChatFileMessageLocalPathAccess'
import { download } from './index'
import { isCapacitorAndroidDownloadAvailable } from './capacitor'
import { isElectronDownloadAvailable } from '@zengchaowu/shared/functions/chat/lib/download/electron'
import { showChatDownloadCompleteToast } from './chatDownloadCompleteToast'
import { showCwToast } from '../../../components/CwToast'
import { translateCwText } from '../../../i18n'
import '../../../i18n/domains/commonDisplay'

const fileMessageLocalPath = createBrowserChatFileMessageLocalPathAccess()

/** 相对 src → 绝对 URL；已带协议（http/blob/data/content/file）的原样返回 */
function resolveAbsoluteDownloadUrl(raw: string): string {
  const url = raw.trim()
  if (!url || /^[a-z][a-z0-9+\-.]*:/i.test(url)) return url
  try {
    return new URL(url, window.location.href).href
  } catch {
    return url
  }
}

/**
 * 模块级下载进度表（对应 Vue 版 `reactive(new Map())`）。
 * React 侧通过 `subscribeFileDownloadRevision` + `useFileMessageDownloadProgress` 订阅。
 */
const fileDownloadProgressByMessageId = new Map<string, ChatFileMessageDownloadProgressEntry>()

/** 列表订阅进度时 bump，保证气泡内下载进度能重绘 */
let fileDownloadRevision = 0

const fileDownloadRevisionListeners = new Set<() => void>()

/** 订阅进度版本号变化（React `useSyncExternalStore` 订阅源） */
export function subscribeFileDownloadRevision(listener: () => void): () => void {
  fileDownloadRevisionListeners.add(listener)
  return () => {
    fileDownloadRevisionListeners.delete(listener)
  }
}

/** 当前进度版本号快照 */
export function getFileDownloadRevision(): number {
  return fileDownloadRevision
}

/** 组件内订阅进度版本号；版本号变化即代表任意消息的下载进度有更新 */
export function useFileDownloadRevision(): number {
  return useSyncExternalStore(
    subscribeFileDownloadRevision,
    getFileDownloadRevision,
    getFileDownloadRevision,
  )
}

for (const [id, path] of fileMessageLocalPath.load()) {
  fileDownloadProgressByMessageId.set(id, {
    isDownloading: false,
    progress: null,
    localFilePath: path,
  })
}

function emitFileDownloadRevision(): void {
  for (const listener of fileDownloadRevisionListeners) listener()
}

function patchFileDownloadProgress(
  messageId: string,
  patch: Partial<ChatFileMessageDownloadProgressEntry> | null,
): void {
  const id = messageId.trim()
  if (!id) return
  const next = patchChatFileMessageDownloadProgressEntry(
    fileDownloadProgressByMessageId.get(id),
    patch,
  )
  if (next === null) fileDownloadProgressByMessageId.delete(id)
  else fileDownloadProgressByMessageId.set(id, next)
  fileDownloadRevision++
  emitFileDownloadRevision()
}

export function setFileMessageLocalPath(
  messageId: string,
  filePath: string,
  url?: string,
): void {
  const id = messageId.trim()
  const path = filePath.trim()
  if (!id || !path) return
  patchFileDownloadProgress(id, { localFilePath: path, isDownloading: false, progress: null })
  fileMessageLocalPath.persist(id, path, url)
}

export function clearFileMessageLocalPath(messageId: string): void {
  const id = messageId.trim()
  if (!id) return
  const prev = fileDownloadProgressByMessageId.get(id)
  if (prev) {
    fileDownloadProgressByMessageId.set(id, {
      isDownloading: false,
      progress: null,
    })
  } else {
    fileDownloadProgressByMessageId.delete(id)
  }
  fileMessageLocalPath.clear(id)
}

/** 供 `CwChatMessageList` 解析文件气泡下载进度（Electron / Android 壳），非订阅版 */
export function resolveFileMessageDownloadProgress(
  chatMessageId: string,
): CwChatFileDownloadProgress | null {
  return resolveChatFileMessageDownloadProgressView(
    fileDownloadProgressByMessageId.get(String(chatMessageId).trim()),
  ) as CwChatFileDownloadProgress | null
}

/** 组件内解析文件气泡下载进度：订阅版本号，进度更新后自动重渲染 */
export function useFileMessageDownloadProgress(
  chatMessageId: string,
): CwChatFileDownloadProgress | null {
  const revision = useFileDownloadRevision()
  return useMemo(
    () => resolveFileMessageDownloadProgress(chatMessageId),
    [chatMessageId, revision],
  )
}

/** 统一下载入口：文件消息可传 `context.chatMessageId` 以展示气泡内进度 */
export const chatDownloadByUrl: CwChatDownloadByUrlFn = (
  url: string,
  suggestedFileName?: string,
  context?: CwChatDownloadByUrlContext,
) => {
  if (typeof navigator === 'undefined') return
  void executeChatDownloadByUrl({
    // 预览里的图片 src 可能是相对路径；原生壳只认 http/blob/data，必须先补全
    url: resolveAbsoluteDownloadUrl(url),
    suggestedFileName,
    chatMessageId: context?.chatMessageId,
    userAgent: navigator.userAgent,
    isElectronDownloadAvailable,
    isCapacitorAndroidDownloadAvailable,
    download,
    onTrackStart: (messageId) => {
      patchFileDownloadProgress(messageId, { isDownloading: true, progress: 0 })
    },
    onTrackProgress: (messageId, patch) => {
      patchFileDownloadProgress(messageId, patch)
    },
    onDownloadSuccess: ({ messageId, filePath, url: sourceUrl }) => {
      setFileMessageLocalPath(messageId, filePath, sourceUrl)
    },
    showCompleteToast: showChatDownloadCompleteToast,
    showError: (message) => {
      showCwToast({
        message: `${translateCwText('commonDisplay.attachmentPreview.downloadFailed')}（${message}）`,
        type: 'text',
      })
    },
  })
}