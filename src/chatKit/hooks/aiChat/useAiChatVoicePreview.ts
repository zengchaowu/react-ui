import { useCallback, useRef, useState } from 'react'
import type { AiChatMessage } from '@zengchaowu/shared/functions/chat/api/aiChat'
import type { AiChatVoice } from '@zengchaowu/shared/functions/ai/normalizeAiChatVoice'
import type { AiChatMessageSendView } from '@zengchaowu/shared/functions/ai/mapAiChatMessagesToImChat'

export interface UseAiChatVoicePreviewOptions {
  getMessages: () => AiChatMessage[]
  setMessages: (updater: (prev: AiChatMessage[]) => AiChatMessage[]) => void
  getSessionId: () => string | null
  getModelId: () => string | null
}

export interface UseAiChatVoicePreviewDeps {
  revokeObjectUrl: (url: string) => void
}

export interface AiChatVoicePreview {
  /** 语音条已出现，转写和上传还没结束 */
  voiceCommitting: boolean
  setVoiceCommitting: (value: boolean) => void
  appendVoicePreview: (payload: {
    id: string
    localUrl: string
    durationMs: number
  }) => void
  discardVoicePreview: (id: string) => void
  settlePendingVoice: (
    id: string,
    text: string,
    voice: AiChatVoice,
    fail?: { send_status: 'failed'; send_error: string },
  ) => void
}

/**
 * 松手后立刻插入的本地语音条（React 版）：
 * 转写 / 上传完成前 content 为空，气泡下先展示音频预览；转写完成后原位补文字与 voice。
 * 对应 shared 的 `useBrowserAiChatVoicePreview`（Vue）。
 */
export function useAiChatVoicePreview(
  options: UseAiChatVoicePreviewOptions,
  deps: UseAiChatVoicePreviewDeps,
): AiChatVoicePreview {
  const optionsRef = useRef(options)
  optionsRef.current = options
  const depsRef = useRef(deps)
  depsRef.current = deps

  const [voiceCommitting, setVoiceCommitting] = useState(false)

  const revokeBlobUrl = useCallback((url: string | undefined) => {
    if (url?.startsWith('blob:')) depsRef.current.revokeObjectUrl(url)
  }, [])

  const appendVoicePreview = useCallback(
    (payload: { id: string; localUrl: string; durationMs: number }) => {
      const row: AiChatMessageSendView = {
        id: payload.id,
        session_id: optionsRef.current.getSessionId() ?? '',
        role: 'user',
        content: '',
        model_id: optionsRef.current.getModelId(),
        created_at: new Date().toISOString(),
        voice_preview: {
          url: payload.localUrl,
          durationMs: payload.durationMs,
        },
      }
      optionsRef.current.setMessages((prev) => [...prev, row])
    },
    [],
  )

  const discardVoicePreview = useCallback(
    (id: string) => {
      const trimmed = id.trim()
      if (!trimmed) return
      const row = optionsRef.current
        .getMessages()
        .find((m) => m.id === trimmed) as AiChatMessageSendView | undefined
      revokeBlobUrl(row?.voice_preview?.url)
      optionsRef.current.setMessages((prev) =>
        prev.filter((m) => m.id !== trimmed),
      )
    },
    [revokeBlobUrl],
  )

  const settlePendingVoice = useCallback(
    (
      id: string,
      text: string,
      voice: AiChatVoice,
      fail?: { send_status: 'failed'; send_error: string },
    ) => {
      optionsRef.current.setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== id) return m
          const preview = (m as AiChatMessageSendView).voice_preview
          revokeBlobUrl(preview?.url)
          const next: AiChatMessageSendView = {
            ...m,
            content: text,
            voice,
            voice_preview: undefined,
            send_status: fail?.send_status,
            send_error: fail?.send_error,
          }
          return next
        }),
      )
    },
    [revokeBlobUrl],
  )

  return {
    voiceCommitting,
    setVoiceCommitting,
    appendVoicePreview,
    discardVoicePreview,
    settlePendingVoice,
  }
}