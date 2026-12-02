import { useCallback, useMemo, useState } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'

/**
 * 媒体上传进度 / 等待服务端 OSS 落库状态与消息列表合并为展示用列表
 * （对应 Vue `useChatViewMediaUploadDisplay`）。
 */
export function useChatViewMediaUploadDisplay(messages: readonly ChatMessage[]) {
  const [mediaUploadProgressByClientId, setProgressByClientId] = useState<Record<string, number>>({})
  const [mediaAwaitingServerOssByClientId, setAwaitingByClientId] = useState<
    Record<string, boolean>
  >({})
  /** 批量媒体发送时，仅该 clientMessageId 显示上传遮罩/进度（自上而下串行） */
  const [
    activeStandaloneMediaClientMessageId,
    setActiveStandaloneMediaClientMessageIdState,
  ] = useState<string | null>(null)

  const setActiveStandaloneMediaClientMessageId = useCallback(
    (clientMessageId: string | null) => {
      const key = clientMessageId?.trim()
      setActiveStandaloneMediaClientMessageIdState(key || null)
    },
    [],
  )

  const setMediaUploadProgress = useCallback((cmid: string, value: number | null) => {
    const key = cmid.trim()
    if (!key) return
    setProgressByClientId((prev) => {
      const next = { ...prev }
      if (value == null || !Number.isFinite(value)) {
        delete next[key]
      } else {
        next[key] = Math.min(100, Math.max(0, value))
      }
      return next
    })
  }, [])

  const setMediaAwaitingServerOss = useCallback((cmid: string, value: boolean) => {
    const key = cmid.trim()
    if (!key) return
    setAwaitingByClientId((prev) => {
      const next = { ...prev }
      if (!value) delete next[key]
      else next[key] = true
      return next
    })
  }, [])

  const displayMessages = useMemo(() => {
    const prog = mediaUploadProgressByClientId
    const awaiting = mediaAwaitingServerOssByClientId
    const activeCmid = activeStandaloneMediaClientMessageId?.trim() || ''
    const list = Array.isArray(messages) ? messages : []
    return list.map((m) => {
      const cmid = m.clientMessageId?.trim()
      if (!cmid) return m
      if (m.mediaUploadStatus === 'failed' || m.status === 'failed') return m

      let row = m
      if (m.mediaUploadPhase === 'queued') {
        if (cmid === activeCmid) {
          row = {
            ...m,
            mediaUploadStatus: 'uploading',
            mediaUploadPhase: 'registering',
          }
        } else {
          // 保留 queued 供气泡侧「发送中」立即展示；仅去掉媒体遮罩/进度
          row = { ...m, mediaUploadStatus: undefined }
        }
      }

      if (!row.mediaUploadStatus || row.mediaUploadStatus !== 'uploading') return row
      if (awaiting[cmid]) {
        const p = prog[cmid]
        const keep = p != null && Number.isFinite(p) ? Math.min(100, Math.max(0, p)) : 100
        return {
          ...row,
          mediaUploadPhase: 'server_storage' as const,
          mediaUploadProgress: keep,
        }
      }
      if (row.mediaUploadPhase === 'registering') {
        const pr = prog[cmid]
        if (pr != null && Number.isFinite(pr)) {
          return { ...row, mediaUploadProgress: Math.min(100, Math.max(0, pr)) }
        }
        return { ...row, mediaUploadProgress: undefined }
      }
      const p = prog[cmid]
      if (p == null) return row
      return { ...row, mediaUploadProgress: p }
    })
  }, [
    messages,
    mediaUploadProgressByClientId,
    mediaAwaitingServerOssByClientId,
    activeStandaloneMediaClientMessageId,
  ])

  return {
    mediaUploadProgressByClientId,
    mediaAwaitingServerOssByClientId,
    activeStandaloneMediaClientMessageId,
    setMediaUploadProgress,
    setMediaAwaitingServerOss,
    setActiveStandaloneMediaClientMessageId,
    displayMessages,
  }
}