import { useCallback, useSyncExternalStore } from 'react'
import {
  ROOT_FONT_SIZE_STORAGE_KEY,
  clampRootFontSizePx,
} from '@zengchaowu/shared/constants/appLayout'
import { createBrowserChatRootFontSizeAccess } from '@zengchaowu/shared/functions/chat/lib/chatPrefs/createBrowserRootFontSizeAccess'

const chatRootFontSizePrefs = createBrowserChatRootFontSizeAccess()

let rootFontSizePx = chatRootFontSizePrefs.read()
let runtimeReady = false
let removeStorageListener: (() => void) | null = null

const rootFontSizeListeners = new Set<() => void>()

function emitRootFontSizeChange(): void {
  for (const listener of rootFontSizeListeners) listener()
}

function bindCrossTabFontSizeSync(): void {
  if (typeof window === 'undefined' || removeStorageListener) return
  const onStorage = (event: StorageEvent) => {
    if (event.storageArea !== localStorage) return
    if (event.key != null && event.key !== ROOT_FONT_SIZE_STORAGE_KEY) return
    const next = chatRootFontSizePrefs.read()
    if (rootFontSizePx === next) return
    rootFontSizePx = next
    chatRootFontSizePrefs.apply(next)
    emitRootFontSizeChange()
  }
  window.addEventListener('storage', onStorage)
  removeStorageListener = () => window.removeEventListener('storage', onStorage)
}

/** 首次调用时把本地值同步到 `--chat-root-font-size` 并监听其它 Tab/窗口的修改（幂等） */
function ensureFontSizeRuntime(): void {
  if (runtimeReady) return
  runtimeReady = true
  chatRootFontSizePrefs.apply(rootFontSizePx)
  bindCrossTabFontSizeSync()
}

function subscribeRootFontSize(listener: () => void): () => void {
  rootFontSizeListeners.add(listener)
  return () => {
    rootFontSizeListeners.delete(listener)
  }
}

function getRootFontSizeSnapshot(): number {
  return rootFontSizePx
}

export interface ChatRootFontSize {
  /** 当前根字号（px） */
  rootFontSizePx: number
  /** 写入 localStorage 并同步 `--chat-root-font-size` */
  setRootFontSizePx: (next: number) => void
}

/**
 * 根字号（设置页滑尺）。
 * 对应 Vue `useChatRootFontSize`：模块级单例 + storage 事件跨 Tab 同步，
 * Vue 的 `shallowRef` / `watch(immediate)` 改为 `useSyncExternalStore` + 首次调用时的 apply。
 */
export function useChatRootFontSize(): ChatRootFontSize {
  ensureFontSizeRuntime()

  const px = useSyncExternalStore(
    subscribeRootFontSize,
    getRootFontSizeSnapshot,
    getRootFontSizeSnapshot,
  )

  const setRootFontSizePx = useCallback((next: number) => {
    const clamped = clampRootFontSizePx(next)
    if (rootFontSizePx === clamped) return
    rootFontSizePx = clamped
    chatRootFontSizePrefs.apply(clamped)
    chatRootFontSizePrefs.write(clamped)
    emitRootFontSizeChange()
  }, [])

  return { rootFontSizePx: px, setRootFontSizePx }
}