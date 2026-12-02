import { useCallback, useEffect, useRef, useState } from 'react'
import {
  isCustomConversationBackground,
  normalizeConversationBackgroundPrefValue,
  resolveCustomConversationBackgroundLayer,
} from '@zengchaowu/shared/constants/imConversationBackground'

export interface UseChatConversationBackgroundDisplayOptions {
  activeConversationId: string | null
  conversationLocalPrefs: Record<
    string,
    { pinned?: boolean; muted?: boolean; chatBackground?: string }
  >
  /**
   * 由 app 侧注入：按背景偏好值加载自定义背景 object URL（内部走各自 Dexie 缓存与
   * `lib/chatConversationBackgroundStorage`）；无缓存或不可用返回 null。
   */
  loadCustomBackgroundObjectUrl: (backgroundValue: string) => Promise<string | null>
}

/**
 * 会话自定义聊天背景图层（对应 Vue `useChatConversationBackgroundDisplay`）：
 * 按当前会话 + 背景偏好加载 object URL，并生成铺满居中的图层样式。
 */
export function useChatConversationBackgroundDisplay(
  options: UseChatConversationBackgroundDisplayOptions,
) {
  const [messagesBackgroundLayerStyle, setMessagesBackgroundLayerStyle] = useState<
    Record<string, string> | null
  >(null)

  const optionsRef = useRef(options)
  optionsRef.current = options
  const objectUrlByConversationIdRef = useRef(new Map<string, string>())
  const resolveEpochRef = useRef(0)

  const revokeObjectUrl = useCallback((conversationId: string) => {
    const prev = objectUrlByConversationIdRef.current.get(conversationId)
    if (prev) {
      URL.revokeObjectURL(prev)
      objectUrlByConversationIdRef.current.delete(conversationId)
    }
  }, [])

  const resolveLayer = useCallback(async () => {
    const epoch = ++resolveEpochRef.current
    const current = optionsRef.current
    const cid = current.activeConversationId?.trim() ?? ''
    if (!cid) {
      setMessagesBackgroundLayerStyle(null)
      return
    }
    const bgRaw = normalizeConversationBackgroundPrefValue(
      current.conversationLocalPrefs[cid]?.chatBackground,
    )
    if (!isCustomConversationBackground(bgRaw)) {
      setMessagesBackgroundLayerStyle(null)
      return
    }
    revokeObjectUrl(cid)
    const url = await current.loadCustomBackgroundObjectUrl(bgRaw)
    if (epoch !== resolveEpochRef.current) {
      if (url) URL.revokeObjectURL(url)
      return
    }
    if (!url) {
      setMessagesBackgroundLayerStyle(null)
      return
    }
    objectUrlByConversationIdRef.current.set(cid, url)
    setMessagesBackgroundLayerStyle(resolveCustomConversationBackgroundLayer(url))
  }, [revokeObjectUrl])

  const activeConversationId = options.activeConversationId?.trim() ?? ''
  const backgroundValue = normalizeConversationBackgroundPrefValue(
    options.conversationLocalPrefs[activeConversationId]?.chatBackground,
  )

  // 等价 Vue `watch([activeConversationId, conversationLocalPrefs], ..., { immediate: true })`
  useEffect(() => {
    void resolveLayer()
  }, [resolveLayer, activeConversationId, backgroundValue])

  // 等价 Vue `onUnmounted`：释放全部 object URL
  useEffect(() => {
    const objectUrls = objectUrlByConversationIdRef.current
    return () => {
      for (const id of [...objectUrls.keys()]) {
        revokeObjectUrl(id)
      }
    }
  }, [revokeObjectUrl])

  return { messagesBackgroundLayerStyle }
}