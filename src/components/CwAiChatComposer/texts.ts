import type { CwAiChatComposerTexts } from './types'
import { useSharedChatText } from '../../i18n/domains/sharedChat'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwAiChatComposerTexts {
  const t = useSharedChatText()
  return {
    placeholder: t('sharedChat.composer.placeholder'),
    attachAriaLabel: t('sharedChat.composer.attachAriaLabel'),
    voiceAriaLabel: t('sharedChat.common.voiceInput'),
    keyboardAriaLabel: t('sharedChat.common.keyboardInput'),
    holdToSpeakLabel: t('sharedChat.common.holdToSpeak'),
    voiceRecordingHint: t('sharedChat.composer.voiceRecordingHint'),
    sendAriaLabel: t('sharedChat.composer.sendLabel'),
    stopAriaLabel: t('sharedChat.composer.stopGenerating'),
  }
}