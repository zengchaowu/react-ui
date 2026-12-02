import { useCallback, useEffect, useRef, useState } from 'react'
import {
  IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX,
  IM_MESSAGE_VIEW_NARROW_MEDIA_RATIO,
  IM_MESSAGE_VIEW_WIDE_MEDIA_RATIO,
} from '@zengchaowu/shared/functions/im/imMessageViewLayout'

export interface UseChatMediaBubbleResizeOptions {
  isBelowMd: boolean
  getMessagesViewport: () => HTMLElement | null
  /** 消息列表挂载完成 / 会话切换时变化，用于重新挂 ResizeObserver */
  attachKey?: unknown
}

export interface UseChatMediaBubbleResizeResult {
  chatMediaBubbleMaxSide: number
  updateChatMediaBubbleMaxFromEl: (el: HTMLElement | null) => void
  setupMessagesAreaResizeObserver: () => void
  teardownMessagesAreaResizeObserver: () => void
}

/**
 * 图/视频气泡最大边长（px），随消息区宽度变化；窄屏与文本气泡全宽对齐（100%），宽屏 2/3。
 * 对应 vue `useChatMediaBubbleResize`。
 */
export function useChatMediaBubbleResize(
  options: UseChatMediaBubbleResizeOptions,
): UseChatMediaBubbleResizeResult {
  const { isBelowMd, getMessagesViewport, attachKey } = options
  const isBelowMdRef = useRef(isBelowMd)
  isBelowMdRef.current = isBelowMd
  const viewportGetterRef = useRef(getMessagesViewport)
  viewportGetterRef.current = getMessagesViewport

  const [chatMediaBubbleMaxSide, setChatMediaBubbleMaxSide] = useState(480)
  const observerRef = useRef<ResizeObserver | null>(null)

  const updateChatMediaBubbleMaxFromEl = useCallback((el: HTMLElement | null) => {
    if (!el) return
    const width = el.clientWidth
    if (width <= 0) return
    const ratio =
      isBelowMdRef.current || width <= IM_MESSAGE_VIEW_NARROW_LAYOUT_BREAKPOINT_PX
        ? IM_MESSAGE_VIEW_NARROW_MEDIA_RATIO
        : IM_MESSAGE_VIEW_WIDE_MEDIA_RATIO
    setChatMediaBubbleMaxSide(Math.max(200, Math.floor(width * ratio)))
  }, [])

  const teardownMessagesAreaResizeObserver = useCallback(() => {
    observerRef.current?.disconnect()
    observerRef.current = null
  }, [])

  const setupMessagesAreaResizeObserver = useCallback(() => {
    teardownMessagesAreaResizeObserver()
    const el = viewportGetterRef.current()
    if (!el) return
    updateChatMediaBubbleMaxFromEl(el)
    if (typeof ResizeObserver === 'undefined') return
    observerRef.current = new ResizeObserver(() => {
      updateChatMediaBubbleMaxFromEl(viewportGetterRef.current())
    })
    observerRef.current.observe(el)
  }, [teardownMessagesAreaResizeObserver, updateChatMediaBubbleMaxFromEl])

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (viewportGetterRef.current()) setupMessagesAreaResizeObserver()
      else teardownMessagesAreaResizeObserver()
    })
    return () => {
      cancelAnimationFrame(frame)
      teardownMessagesAreaResizeObserver()
    }
  }, [isBelowMd, attachKey, setupMessagesAreaResizeObserver, teardownMessagesAreaResizeObserver])

  return {
    chatMediaBubbleMaxSide,
    updateChatMediaBubbleMaxFromEl,
    teardownMessagesAreaResizeObserver,
    setupMessagesAreaResizeObserver,
  }
}