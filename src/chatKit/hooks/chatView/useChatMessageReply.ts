import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatMessage, ChatMessageQuotePreview } from '@zengchaowu/shared/types/im-chat'
import {
  buildReplyToExtraData,
  resolveQuotePreviewForMessage,
} from '@zengchaowu/shared/functions/im/imQuotePreview'
import type { ImMentionLabelResolver } from '@zengchaowu/shared/functions/im/imQuotePreview'
import { imMessageBlocksSocialActions } from '@zengchaowu/shared/functions/im/imMessageSocialActions'

export interface UseChatMessageReplyOptions {
  messages: readonly ChatMessage[]
  conversationId: string | null | undefined
  focusComposer?: () => void | Promise<void>
  resolveMentionLabel?: ImMentionLabelResolver
}

export interface UseChatMessageReplyResult {
  replyingToMessageId: string | null
  replyingPreview: ChatMessageQuotePreview | null
  startReply: (message: ChatMessage) => void
  clearReply: () => void
  buildReplyExtraData: () => Record<string, unknown> | undefined
}

/** 引用回复状态（对应 vue `useChatMessageReply`）：切换会话时自动清空。 */
export function useChatMessageReply(
  options: UseChatMessageReplyOptions,
): UseChatMessageReplyResult {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [replyingToMessageId, setReplyingToMessageId] = useState<string | null>(null)

  const replyingPreview = useMemo(() => {
    if (!replyingToMessageId) return null
    return resolveQuotePreviewForMessage(
      replyingToMessageId,
      options.messages,
      options.resolveMentionLabel,
    )
  }, [replyingToMessageId, options.messages, options.resolveMentionLabel])

  const clearReply = useCallback(() => {
    setReplyingToMessageId(null)
  }, [])

  const startReply = useCallback((message: ChatMessage) => {
    if (imMessageBlocksSocialActions(message)) return
    setReplyingToMessageId(String(message.id))
    void optionsRef.current.focusComposer?.()
  }, [])

  const buildReplyExtraData = useCallback(() => {
    if (!replyingToMessageId) return undefined
    return buildReplyToExtraData(replyingToMessageId)
  }, [replyingToMessageId])

  const conversationId = options.conversationId ?? null
  useEffect(() => {
    clearReply()
  }, [conversationId, clearReply])

  return {
    replyingToMessageId,
    replyingPreview,
    startReply,
    clearReply,
    buildReplyExtraData,
  }
}