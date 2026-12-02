import { transcribeAiChatSpeech } from '@zengchaowu/shared/functions/chat/api/aiChat'
import { createUseAiChatVoiceInput } from '../aiChat/useAiChatVoiceInput'
import {
  acquireMicrophoneStream,
  formatMicrophoneAccessError,
  isMicrophonePermissionDeniedError,
  prewarmMicrophoneAccess,
} from '../shell/capacitor/microphonePermission'
import { createUseChatComposerVoiceInput } from './useChatComposerVoiceInput'
import type { SendVoiceMessagePayload } from './useChatComposerVoiceInput'

/** 站点注入的聊天输入框语音实现（麦克风录音 + 语音转写） */
export type ChatComposerVoiceInputHook = ReturnType<
  typeof createUseChatComposerVoiceInput
>

let configuredHook: ChatComposerVoiceInputHook | null = null

/** 应用启动时注入站点语音识别实现；传 null 可卸载 */
export function configureChatComposerVoiceInput(
  hook: ChatComposerVoiceInputHook | null,
): void {
  configuredHook = hook
}

/** 读取已注入的语音实现；未注入时抛出明确错误 */
export function useChatComposerVoiceInput(
  ...args: Parameters<ChatComposerVoiceInputHook>
) {
  if (!configuredHook) {
    throw new Error(
      '[chat-kit] 未注入聊天语音输入实现，请先在应用启动时调用 configureChatComposerVoiceInput()',
    )
  }
  return configuredHook(...args)
}

export type { SendVoiceMessagePayload }

/**
 * 聊天输入框语音默认实现：麦克风权限、按住录音与语音转写均来自库内能力。
 * 站点启动时调用 `configureChatComposerVoiceInput(createDefaultChatComposerVoiceInput())` 即可。
 */
export function createDefaultChatComposerVoiceInput() {
  return createUseChatComposerVoiceInput({
    useAiChatVoiceInput: createUseAiChatVoiceInput({
      acquireMicrophoneStream,
      formatMicrophoneAccessError,
      isMicrophonePermissionDeniedError,
      prewarmMicrophoneAccess,
      transcribe: transcribeAiChatSpeech,
    }),
  })
}