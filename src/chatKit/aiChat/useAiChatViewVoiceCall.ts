import { useCallback, useEffect, useRef, useState } from 'react'
import { showCwToast } from '../../components/CwToast/showCwToast'
import type {
  RealtimeVoiceCallStatus,
  RealtimeVoiceCallTurn,
} from '../../components/aiChat/types'
import { useCommonChatKitText } from '../../i18n/domains/commonChatKit'

/**
 * 实时语音通话句柄（React 版）：值直读，不再包 Ref。
 * 由宿主注入的实现返回，通常为 shared 实时通话能力在 React 侧的适配。
 */
export interface AiChatRealtimeVoiceCallHandle {
  status: RealtimeVoiceCallStatus
  errorMessage: string
  muted: boolean
  levels: number[]
  turns: RealtimeVoiceCallTurn[]
  partialAssistant: string
  durationLabel: string
  available: boolean
  loadCapability: () => Promise<void>
  start: (payload?: { sessionId?: string | null }) => Promise<void>
  hangUp: () => void
  toggleMute: () => void
  reset: () => void
}

/** 创建设置 AI 对话页语音通话编排所需的宿主注入 */
export interface CreateUseAiChatViewVoiceCallOptions {
  ensureSessionForVoiceCall: () => Promise<string | null>
  refreshMessages: () => Promise<void>
  /**
   * 实时通话实现（必须是稳定的 hook 工厂，如模块级函数）：
   * 每次渲染都会被直接调用，身份变化会打乱 hook 顺序。
   */
  useRealtimeVoiceCall: (options: {
    onEnded: () => void
  }) => AiChatRealtimeVoiceCallHandle
}

/** 语音通话编排对外句柄 */
export interface AiChatViewVoiceCall {
  voiceCallOpen: boolean
  voiceCallStatus: RealtimeVoiceCallStatus
  voiceCallError: string
  voiceCallMuted: boolean
  voiceCallLevels: number[]
  voiceCallTurns: RealtimeVoiceCallTurn[]
  voiceCallPartialAssistant: string
  voiceCallDurationLabel: string
  voiceCallAvailable: boolean
  openVoiceCall: () => Promise<void>
  closeVoiceCall: () => void
  hangUpVoiceCall: () => void
  toggleVoiceCallMute: () => void
}

/**
 * AI 对话页的实时语音通话浮层编排：可用性检查、草稿会话落库与开关。
 * 对应 Vue `createUseAiChatViewVoiceCall`，`onMounted` 改为首帧 useEffect。
 */
export function createUseAiChatViewVoiceCall(
  options: CreateUseAiChatViewVoiceCallOptions,
) {
  return function useAiChatViewVoiceCall(): AiChatViewVoiceCall {
    const t = useCommonChatKitText()
    const optionsRef = useRef(options)
    optionsRef.current = options

    const [voiceCallOpen, setVoiceCallOpen] = useState(false)
    const voiceCallOpenRef = useRef(voiceCallOpen)
    voiceCallOpenRef.current = voiceCallOpen

    const callRef = useRef<AiChatRealtimeVoiceCallHandle | null>(null)

    const closeVoiceCall = useCallback(() => {
      setVoiceCallOpen(false)
      callRef.current?.reset()
    }, [])

    const onEnded = useCallback(() => {
      // 挂断即关闭浮层，不停留在结束页；服务端会落一条通话记录
      closeVoiceCall()
      void optionsRef.current.refreshMessages()
      // 兜底再刷一次，等服务端把通话记录落库
      setTimeout(() => void optionsRef.current.refreshMessages(), 2000)
    }, [closeVoiceCall])

    const call = options.useRealtimeVoiceCall({ onEnded })
    callRef.current = call

    useEffect(() => {
      void callRef.current?.loadCapability()
    }, [])

    const openVoiceCall = useCallback(async () => {
      const current = callRef.current
      if (!current) return
      if (!current.available) {
        showCwToast({
          message: t('commonChatKit.voiceCall.unavailable'),
          type: 'text',
        })
        return
      }
      if (current.status === 'connecting' || current.status === 'active') return
      setVoiceCallOpen(true)
      // 草稿会话先落库，通话结束才能保存通话记录
      const sid = await optionsRef.current.ensureSessionForVoiceCall()
      if (!voiceCallOpenRef.current) return
      void current.start({ sessionId: sid })
    }, [t])

    /** 点挂断立即关浮层，挂断收尾与通话记录刷新在后台完成 */
    const hangUpVoiceCall = useCallback(() => {
      callRef.current?.hangUp()
      setVoiceCallOpen(false)
    }, [])

    const toggleVoiceCallMute = useCallback(() => {
      callRef.current?.toggleMute()
    }, [])

    return {
      voiceCallOpen,
      voiceCallStatus: call.status,
      voiceCallError: call.errorMessage,
      voiceCallMuted: call.muted,
      voiceCallLevels: call.levels,
      voiceCallTurns: call.turns,
      voiceCallPartialAssistant: call.partialAssistant,
      voiceCallDurationLabel: call.durationLabel,
      voiceCallAvailable: call.available,
      openVoiceCall,
      closeVoiceCall,
      hangUpVoiceCall,
      toggleVoiceCallMute,
    }
  }
}