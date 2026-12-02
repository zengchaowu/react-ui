import { createCopyTextWithChatFeedback } from '@zengchaowu/shared/functions/im/createCopyTextWithChatFeedback'
import { getBaseUrl } from '@zengchaowu/shared/functions/browser/readBrowserChatApiUrl'
import { showMessage } from './appMessage'

export type { CopyTextWithChatFeedbackOptions } from '@zengchaowu/shared/functions/im/createCopyTextWithChatFeedback'
export { resolveCopyableAbsoluteUrl } from '@zengchaowu/shared/functions/im/createCopyTextWithChatFeedback'

const { copyTextWithChatFeedback, showImMessageCopyFeedback } = createCopyTextWithChatFeedback({
  getBaseUrl,
  showMessage,
})

export { copyTextWithChatFeedback, showImMessageCopyFeedback }