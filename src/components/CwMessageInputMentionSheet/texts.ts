import type { CwMessageInputMentionSheetTexts } from './types'
import { useChatImText } from '../../i18n/domains/chatIm'
import { useSharedChatText } from '../../i18n/domains/sharedChat'

/** 默认文案走 i18n（跟随语言切换），调用方传入 `texts` 时按字段覆盖。 */
export function useDefaultTexts(): CwMessageInputMentionSheetTexts {
  const t = useChatImText()
  const tChat = useSharedChatText()
  return {
    title: t('chatIm.mention.selectMember'),
    searchPlaceholder: t('chatIm.conversation.searchMembers'),
    mentionNoMatch: tChat('sharedChat.messageInput.mentionNoMatch'),
  }
}