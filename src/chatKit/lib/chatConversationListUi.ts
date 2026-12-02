import { CHAT_DEFAULT_AVATAR_SRC } from '../constants/chatDefaultAvatar'
import { createImConversationListUiBinder } from '@zengchaowu/shared/functions/im/createImConversationListUiBinder'
import { chatConversationListSummaryHtmlEnv } from '@zengchaowu/shared/functions/chat/lib/chatSplitTextToEmojiParts'

export type { ConversationListUiContext } from '@zengchaowu/shared/functions/im/imConversationToChatViewUi'

/** 列表摘要 HTML：EmojiOne PNG 替换 emoji（跨端一致），由消息列/会话单元格视口内再加载 */
const { imToChatConversation, mapImConversationsToChatUi } = createImConversationListUiBinder({
  defaultAvatarSrc: CHAT_DEFAULT_AVATAR_SRC,
  summaryHtmlEnv: chatConversationListSummaryHtmlEnv,
})

export { imToChatConversation, mapImConversationsToChatUi }