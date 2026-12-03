import { useCallback, useRef } from 'react'
import {
  clearAiRunStoppedMark,
  isAiRunMarkedStopped,
  markAiRunStopped,
} from '@zengchaowu/shared/functions/im/imAiStreamStoppedRun'
import { readImCallSocket } from '../../imCall/imCallRuntimeConfig'
import { showMessage } from '../../../../utils/appMessage'
import { useCommonChatKitText } from '../../../../i18n/domains/commonChatKit'
import type { AiReplyStreamSocket } from '../chatViewAiReplyStreamTypes'

/**
 * AI 回复流「中断控制」子模块：本地停止标记 + `stop_agent_reply` 发送。
 * 对应 Vue `useChatViewAiReplyStreamAbortControl`；停止标记用 `useRef` 保存（不需要触发重渲染）。
 */
export interface UseChatViewAiReplyStreamAbortControlOptions {
  getActiveId: () => string | null
  getActiveAiStreamRunId: () => string | null
  flushPendingOutboundQueue: () => Promise<void>
  getSocket?: () => AiReplyStreamSocket | null | undefined
}

export function useChatViewAiReplyStreamAbortControl(
  options: UseChatViewAiReplyStreamAbortControlOptions,
) {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  const stoppedAiRunIdsRef = useRef<Record<string, true>>({})

  const isAiRunStopped = useCallback((runId: string): boolean => {
    return isAiRunMarkedStopped(stoppedAiRunIdsRef.current, runId)
  }, [])

  const markAiRunStoppedLocal = useCallback((runId: string): void => {
    stoppedAiRunIdsRef.current = markAiRunStopped(stoppedAiRunIdsRef.current, runId)
  }, [])

  const clearAiRunStoppedLocal = useCallback((runId: string): void => {
    stoppedAiRunIdsRef.current = clearAiRunStoppedMark(stoppedAiRunIdsRef.current, runId)
  }, [])

  const onStopActiveAiReply = useCallback(() => {
    const current = optionsRef.current
    const runId = current.getActiveAiStreamRunId()
    const cid = current.getActiveId()
    if (!runId || !cid) return
    markAiRunStoppedLocal(runId)
    const s = current.getSocket?.() ?? readImCallSocket()
    if (s?.connected) {
      s.emit(
        'stop_agent_reply',
        { conversationId: cid, runId },
        (res: { ok?: boolean; error?: string }) => {
          if (res?.ok) return
          const err = res?.error?.trim()
          if (err) showMessage(err, 'warning')
        },
      )
    }
    showMessage(t('commonChatKit.chatView.aiReplyStopped'), 'info')
    void current.flushPendingOutboundQueue()
  }, [markAiRunStoppedLocal])

  return {
    isAiRunStopped,
    clearAiRunStoppedLocal,
    onStopActiveAiReply,
  }
}
