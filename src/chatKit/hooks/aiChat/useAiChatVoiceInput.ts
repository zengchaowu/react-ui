import { useCallback, useRef, useState } from 'react'
import { isHoldToRecordSupported } from '@zengchaowu/shared/functions/audio/holdToRecordWav'
import {
  useHoldToRecordSession,
  type HoldToRecordSessionDeps,
} from './holdToRecordSession'

const WAVEFORM_BAR_COUNT = 12
const WAVEFORM_MIN_LEVEL = 0.22

export interface UseAiChatVoiceInputDeps extends HoldToRecordSessionDeps {
  /** 识别整段音频；返回空串表示没识别出内容 */
  transcribe: (blob: Blob) => Promise<{ text: string }>
}

export interface AiChatVoiceStopHooks {
  onTranscribing?: () => void
}

/**
 * 停止语音识别。
 * - `string`：识别成功
 * - `null`：会话已启动但未识别到内容
 * - `undefined`：会话未成功启动（如松手早于 start 完成），不应提示「未识别到语音内容」
 */
export type AiChatVoiceStopResult = string | null | undefined

export function createUseAiChatVoiceInput(deps: UseAiChatVoiceInputDeps) {
  return function useAiChatVoiceInput() {
    const depsRef = useRef(deps)
    depsRef.current = deps

    const [waveformLevels, setWaveformLevels] = useState<number[]>(() =>
      Array.from({ length: WAVEFORM_BAR_COUNT }, () => WAVEFORM_MIN_LEVEL),
    )

    const session = useHoldToRecordSession({
      ...deps,
      onLevels: (levels) => setWaveformLevels(levels),
    })

    const stop = useCallback(
      async (hooks?: AiChatVoiceStopHooks): Promise<AiChatVoiceStopResult> => {
        const result = await session.takeClip()
        if (result === 'cancelled') return undefined
        if (result === 'empty') return null
        hooks?.onTranscribing?.()
        const { text } = await depsRef.current.transcribe(result.blob as unknown as Blob)
        return text.trim() || null
      },
      [session.takeClip],
    )

    return {
      isListening: session.isListening,
      waveformLevels,
      start: session.start,
      stop,
      cancel: session.cancel,
      prewarm: session.prewarm,
      isSupported: session.isSupported,
      isNativeSpeechRecognitionAvailable: async () => isHoldToRecordSupported(),
    }
  }
}