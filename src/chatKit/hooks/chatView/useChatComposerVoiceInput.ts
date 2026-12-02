import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { RefObject } from 'react'
import { showCwToast } from '../../../components/CwToast/showCwToast'
import type { CwChatMessageComposerHandle } from '../../../components/CwChatMessageComposer'
import { useCommonChatKitText as useCwText } from '../../../i18n/domains/commonChatKit'
import type { createUseAiChatVoiceInput } from '../aiChat/useAiChatVoiceInput'
import { useChatComposerVoiceRecord } from './useChatComposerVoiceRecord'

export type SendVoiceMessagePayload = {
  file: File
  durationMs: number
  previewUrl: string
}

type UseAiChatVoiceInputFn = ReturnType<typeof createUseAiChatVoiceInput>

/** 站点注入：AiChat 语音识别封装（聊天侧保持原引用路径） */
export interface CreateUseChatComposerVoiceInputDeps {
  useAiChatVoiceInput: UseAiChatVoiceInputFn
}

/** IM 会话输入框：按住说话 → 默认发语音消息，右滑转文字（与 AiChat 共用语音识别封装） */
export function createUseChatComposerVoiceInput(
  deps: CreateUseChatComposerVoiceInputDeps,
) {
  return function useChatComposerVoiceInput(
    composerRef: RefObject<CwChatMessageComposerHandle | null>,
    focusComposer: () => Promise<void>,
    onSendVoiceMessage?: (payload: SendVoiceMessagePayload) => void | Promise<void>,
  ) {
    const t = useCwText()
    const voiceInput = deps.useAiChatVoiceInput()
    const voiceRecord = useChatComposerVoiceRecord()

    const focusRef = useRef(focusComposer)
    focusRef.current = focusComposer
    const onSendVoiceMessageRef = useRef(onSendVoiceMessage)
    onSendVoiceMessageRef.current = onSendVoiceMessage

    const voiceWaveformLevels = useMemo(
      () =>
        voiceRecord.isRecording
          ? voiceRecord.waveformLevels
          : voiceInput.waveformLevels,
      [voiceRecord.isRecording, voiceRecord.waveformLevels, voiceInput.waveformLevels],
    )

    const onVoiceRecordStart = useCallback(async () => {
      const canRecord = voiceRecord.isSupported()
      const canTranscribe = voiceInput.isSupported()
      if (!canRecord && !canTranscribe) {
        showCwToast({
          message:
            typeof window !== 'undefined' && !window.isSecureContext
              ? t('commonChatKit.voice.insecureContext')
              : t('commonChatKit.voice.unsupportedDevice'),
          type: 'text',
        })
        return
      }

      const starters: Array<() => Promise<void>> = []
      if (canRecord) starters.push(() => voiceRecord.start())
      if (canTranscribe) starters.push(() => voiceInput.start())

      try {
        for (const start of starters) {
          await start()
        }
      } catch (error) {
        await voiceRecord.cancel()
        await voiceInput.cancel()
        showCwToast({
          message:
            error instanceof Error
              ? error.message
              : t('commonChatKit.voice.startFailed'),
          type: 'text',
        })
      }
    }, [t, voiceRecord, voiceInput])

    const onVoiceModeChange = useCallback(
      (active: boolean) => {
        if (active) {
          void voiceInput.prewarm()
          void voiceRecord.prewarm()
        }
      },
      [voiceInput, voiceRecord],
    )

    const onVoiceRecordEnd = useCallback(
      async (payload: { cancelled: boolean; convertToText?: boolean }) => {
        if (payload.cancelled) {
          await voiceRecord.cancel()
          voiceInput.cancel()
          return
        }

        if (payload.convertToText) {
          await voiceRecord.cancel()
          try {
            const text = await voiceInput.stop({
              onTranscribing: () =>
                showCwToast({ message: t('commonChatKit.voice.transcribing'), type: 'text' }),
            })
            if (text === undefined) return
            if (!text) {
              showCwToast({ message: t('commonChatKit.send.voiceEmpty'), type: 'text' })
              return
            }
            const composer = composerRef.current
            const plain = composer?.getMessageInputRef()?.getPlainText?.() ?? ''
            const chunk = plain.trim() ? ` ${text}` : text
            composer?.insertText(chunk)
            composer?.exitMobileVoiceMode?.()
            await focusRef.current()
          } catch (error) {
            voiceInput.cancel()
            showCwToast({
              message:
                error instanceof Error
                  ? error.message
                  : t('commonChatKit.send.voiceRecognizeFailed'),
              type: 'text',
            })
          }
          return
        }

        voiceInput.cancel()

        if (!voiceRecord.isSupported()) {
          showCwToast({
            message: t('commonChatKit.voice.unsupportedVoiceMessage'),
            type: 'text',
          })
          await voiceRecord.cancel()
          return
        }

        try {
          const result = await voiceRecord.stop()
          if (result === undefined) return
          if (!result) {
            showCwToast({ message: t('commonChatKit.voice.tooShort'), type: 'text' })
            return
          }
          const send = onSendVoiceMessageRef.current
          if (!send) {
            URL.revokeObjectURL(result.previewUrl)
            showCwToast({
              message: t('commonChatKit.voice.cannotSendVoiceMessage'),
              type: 'text',
            })
            return
          }
          await send(result)
        } catch (error) {
          await voiceRecord.cancel()
          showCwToast({
            message:
              error instanceof Error ? error.message : t('commonChatKit.voice.recordFailed'),
            type: 'text',
          })
        }
      },
      [t, composerRef, voiceInput, voiceRecord],
    )

    useEffect(() => {
      return () => {
        void voiceRecord.cancel()
        voiceInput.cancel()
      }
    }, [voiceRecord.cancel, voiceInput.cancel])

    return {
      onVoiceRecordStart,
      onVoiceRecordEnd,
      onVoiceModeChange,
      voiceWaveformLevels,
    }
  }
}