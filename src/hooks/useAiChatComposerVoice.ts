import { useCallback, useEffect, useRef, useState } from 'react'
import { showCwToast } from '../components/CwToast/showCwToast'
import { useCommonChatKitText as useCwText } from '../i18n/domains/commonChatKit'
import type { AiChatComposerDeps } from '../components/aiChat/types'

/** 输入区语音域依赖（录音实现、权限引导、定时器与安全上下文由宿主注入） */
export interface AiChatComposerVoiceDeps {
  voiceInput: AiChatComposerDeps['voice']['voiceInput']
  showPermissionGuide?: (kind: 'microphone') => void | Promise<void>
  isMicrophonePermissionDeniedError: (error: unknown) => boolean
  isSecureContext: () => boolean
  scheduleTimeout: (callback: () => void, delayMs: number) => void
}

/**
 * 输入区语音域：按住录音、模式预热与松手后的转写交给页面。
 */
export function useAiChatComposerVoice<R>(
  options: {
    sending: boolean
    voiceCommitting: boolean
    onVoiceRecorded: (clip: R) => void
  },
  deps: AiChatComposerVoiceDeps,
) {
  const t = useCwText()
  const [voiceCapturing, setVoiceCapturing] = useState(false)

  const depsRef = useRef(deps)
  depsRef.current = deps
  const optionsRef = useRef(options)
  optionsRef.current = options
  /** 松手后、音频还没交给页面时，挡住下一次按住。 */
  const voiceCapturingRef = useRef(false)

  const voiceBusy = options.voiceCommitting || voiceCapturing

  const onVoiceRecordStart = useCallback(async () => {
    const { voiceInput, isSecureContext, isMicrophonePermissionDeniedError } =
      depsRef.current
    if (!voiceInput.isSupported()) {
      showCwToast({
        message: isSecureContext()
          ? t('commonChatKit.voice.unsupportedDevice')
          : t('commonChatKit.voice.insecureContext'),
        type: 'text',
      })
      return
    }
    try {
      await voiceInput.start()
    } catch (error) {
      void voiceInput.cancel()
      if (isMicrophonePermissionDeniedError(error)) {
        await depsRef.current.showPermissionGuide?.('microphone')
        return
      }
      showCwToast({
        message:
          error instanceof Error ? error.message : t('commonChatKit.voice.startFailed'),
        type: 'text',
      })
    }
  }, [t])

  const onVoiceModeChange = useCallback(
    (active: boolean) => {
      if (!active) return
      void depsRef.current.voiceInput.prewarm().catch((error: unknown) => {
        showCwToast({
          message:
            error instanceof Error
              ? error.message
              : t('commonChatKit.voice.permissionDenied'),
          type: 'text',
        })
      })
    },
    [t],
  )

  const onVoiceRecordEnd = useCallback(
    async (payload: { cancelled: boolean }) => {
      const { voiceInput, scheduleTimeout } = depsRef.current
      const current = optionsRef.current
      if (
        payload.cancelled ||
        current.sending ||
        current.voiceCommitting ||
        voiceCapturingRef.current
      ) {
        void voiceInput.cancel()
        return
      }
      voiceCapturingRef.current = true
      setVoiceCapturing(true)
      try {
        const clip = await Promise.race([
          voiceInput.takeClip(),
          new Promise<'cancelled'>((resolve) => {
            scheduleTimeout(() => resolve('cancelled'), 12_000)
          }),
        ])
        if (clip === 'cancelled') {
          void voiceInput.cancel()
          return
        }
        if (clip === 'empty') {
          showCwToast({ message: t('commonChatKit.send.voiceEmpty'), type: 'text' })
          return
        }
        optionsRef.current.onVoiceRecorded(clip as R)
      } catch (error) {
        void voiceInput.cancel()
        showCwToast({
          message:
            error instanceof Error
              ? error.message
              : t('commonChatKit.send.voiceRecognizeFailed'),
          type: 'text',
        })
      } finally {
        voiceCapturingRef.current = false
        setVoiceCapturing(false)
      }
    },
    [t],
  )

  useEffect(() => {
    return () => {
      void depsRef.current.voiceInput.cancel()
    }
  }, [])

  return {
    voiceBusy,
    onVoiceRecordStart,
    onVoiceModeChange,
    onVoiceRecordEnd,
  }
}