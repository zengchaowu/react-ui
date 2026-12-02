import { useCallback, useRef, useState } from 'react'
import type { CwChatStickerPackItem } from '@zengchaowu/shared/types/chat/stickerPack'
import { useStickerPacksApi } from '@zengchaowu/shared/functions/chat/api/chatStickerPacksApi'

export interface ChatStickerPacksDeps {
  listActive: () => Promise<CwChatStickerPackItem[]>
}

export interface UseChatStickerPacksResult {
  stickerPacks: CwChatStickerPackItem[]
  loading: boolean
  refresh: () => Promise<void>
  /** 首次打开表情/贴纸面板时再拉取，避免进入消息即发请求 */
  ensureLoaded: () => Promise<void>
}

/**
 * 表情 / 贴纸包懒加载（对应 vue `createUseChatStickerPacks`）。
 * 站点注入 `listActive`，组件库默认走 `useStickerPacksApi()`。
 */
export function createUseChatStickerPacks(deps: ChatStickerPacksDeps) {
  return function useChatStickerPacks(): UseChatStickerPacksResult {
    const [stickerPacks, setStickerPacks] = useState<CwChatStickerPackItem[]>([])
    const [loading, setLoading] = useState(false)
    const loadedRef = useRef(false)
    const inflightRef = useRef<Promise<void> | null>(null)

    const refresh = useCallback(async () => {
      setLoading(true)
      try {
        setStickerPacks(await deps.listActive())
        loadedRef.current = true
      } catch {
        setStickerPacks([])
      } finally {
        setLoading(false)
      }
    }, [deps])

    const ensureLoaded = useCallback(async () => {
      if (loadedRef.current) return
      if (inflightRef.current) return inflightRef.current
      const task = refresh().finally(() => {
        inflightRef.current = null
      })
      inflightRef.current = task
      return task
    }, [refresh])

    return { stickerPacks, loading, refresh, ensureLoaded }
  }
}

const useDefaultChatStickerPacks = createUseChatStickerPacks({
  listActive: () => useStickerPacksApi().listActive(),
})

export const useChatStickerPacks = useDefaultChatStickerPacks