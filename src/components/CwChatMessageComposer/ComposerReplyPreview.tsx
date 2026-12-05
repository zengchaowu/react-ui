import type { CSSProperties } from 'react'
import CwChatMessageQuote from '../CwChatMessageQuote/CwChatMessageQuote'
import { CHAT_CARD_BUBBLE_BODY_INNER_CLASS } from '@zengchaowu/ui-shared/components/CwChatMessageCell/chatMessageBubbleLayout'
import type { ChatMessageQuotePreview } from '@zengchaowu/shared/types/im-chat'

export interface ComposerReplyPreviewProps {
  preview: ChatMessageQuotePreview
  wrapClassName?: string
  style?: CSSProperties
  onDismiss?: () => void
}

/** 输入框上方的「正在引用某条消息」预览：workspace 与默认布局共用 */
export function ComposerReplyPreview({
  preview,
  wrapClassName,
  style,
  onDismiss,
}: ComposerReplyPreviewProps) {
  return (
    <div className={wrapClassName} style={style}>
      <CwChatMessageQuote
        dismissible
        preview={preview}
        className={CHAT_CARD_BUBBLE_BODY_INNER_CLASS}
        onDismiss={onDismiss}
      />
    </div>
  )
}

export default ComposerReplyPreview