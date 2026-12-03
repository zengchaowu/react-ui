import type { CwMessageInputMentionPanelTexts } from './types'
import { useSharedChatText } from '../../i18n/domains/sharedChat'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwMessageInputMentionPanelTexts {
  const t = useSharedChatText()
  return {
    mentionNoMatch: t('sharedChat.messageInput.mentionNoMatch'),
  }
}