import { useCallback, useEffect, useRef, useState } from 'react'
import type { CwChatMessageMarkdownCodeBlockPreviewPayload } from '../CwChatMessageCell'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'
import { openAiChatHtmlPreview } from './openAiChatHtmlPreview'

export interface UseAiChatHtmlPreviewPaneOptions {
  /** 当前会话 id；切换会话时收起预览，避免残留上一会话的代码 */
  sessionId?: string | null
}

/**
 * 桌面端右侧 HTML 预览栏（窄屏走栈页面 / 弹窗）。
 * 分栏比例：无预览时聊天区独占（1）；有预览时沿用上次拖拽结果。
 */
export function useAiChatHtmlPreviewPane(
  options: UseAiChatHtmlPreviewPaneOptions = {},
) {
  const { isBelowMd } = useAppLayoutViewport()
  const { sessionId } = options

  const [htmlPreview, setHtmlPreview] = useState<{ code: string } | null>(null)
  const [chatPaneSize, setChatPaneSize] = useState(1)
  const [previewChatPaneSize, setPreviewChatPaneSize] = useState(0.62)

  const isBelowMdRef = useRef(isBelowMd)
  isBelowMdRef.current = isBelowMd

  const closeHtmlPreview = useCallback(() => {
    setChatPaneSize((current) => {
      if (typeof current === 'number' && current < 1) setPreviewChatPaneSize(current)
      return 1
    })
    setHtmlPreview(null)
  }, [])

  const onMarkdownCodeBlockPreview = useCallback(
    (payload: CwChatMessageMarkdownCodeBlockPreviewPayload) => {
      const code = String(payload?.code ?? '')
      if (!code.trim()) return
      if (isBelowMdRef.current) {
        openAiChatHtmlPreview({ code })
        return
      }
      setHtmlPreview({ code })
      setChatPaneSize(previewChatPaneSize)
    },
    [previewChatPaneSize],
  )

  /** 切换会话时收起预览，避免残留上一会话的代码 */
  useEffect(() => {
    closeHtmlPreview()
  }, [sessionId, closeHtmlPreview])

  return {
    htmlPreview,
    chatPaneSize,
    previewChatPaneSize,
    setChatPaneSize,
    onMarkdownCodeBlockPreview,
    closeHtmlPreview,
  }
}