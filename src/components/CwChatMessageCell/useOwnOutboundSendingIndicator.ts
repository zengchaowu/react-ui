import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import {
  isChatMessageInlineContentUploading,
  isChatMessageMediaOutboundInFlight,
} from '@zengchaowu/shared/functions/im/imChatMessageOutboundFlags'

/**
 * 己方出站消息左侧「发送中」菊花的延迟显示。
 *
 * 纯文本走 delay（避免瞬间闪烁）；媒体 / 正文内联上传完成前始终展示，
 * 且不因 phase / 进度刷新而重置（因此监听的是消息状态字段而不是进度）。
 *
 * @param message 聊天消息
 * @param sending 是否处于 sending 态
 * @param delayMs 纯文本下延迟展示的毫秒数
 * @returns 是否展示菊花
 */
export function useOwnOutboundSendingIndicator(
  message: ChatMessage,
  sending: boolean,
  delayMs: number,
): boolean {
  const [showDelayed, setShowDelayed] = useState(false)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  function clearTimer() {
    if (timerRef.current != null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }

  useEffect(() => {
    if (!sending) {
      clearTimer()
      setShowDelayed(false)
      return
    }
    if (
      isChatMessageMediaOutboundInFlight(message) ||
      isChatMessageInlineContentUploading(message)
    ) {
      clearTimer()
      setShowDelayed(true)
      return
    }
    if (showDelayed) return
    clearTimer()
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      setShowDelayed(true)
    }, Math.max(0, delayMs))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    message.id,
    message.clientMessageId,
    message.isOwn,
    message.status,
    message.inlineUploading,
  ])

  useEffect(() => {
    return () => {
      clearTimer()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    sending &&
    (isChatMessageMediaOutboundInFlight(message) ||
      isChatMessageInlineContentUploading(message) ||
      showDelayed)
  )
}