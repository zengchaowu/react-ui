import { useMemo } from 'react'
import { AI_CHAT_WELCOME_SUGGESTIONS_MAX_NARROW } from '@zengchaowu/shared/constants/aiChatSuggestions'
import { mapAiChatMessagesToImChat } from '@zengchaowu/shared/functions/ai/mapAiChatMessagesToImChat'
import type {
  AiChatAvailableModel,
  AiChatMessage,
  AiChatSuggestionsPayload,
} from '@zengchaowu/shared/types/ai-chat'
import { useAppLayoutViewport } from '../../hooks/useAppLayoutViewport'

export interface UseAiChatPanelDerivedOptions {
  sessionId?: string | null
  sessionTitle?: string
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  messages: AiChatMessage[]
  messagesLoading: boolean
  showEmptyWelcome?: boolean
  suggestions?: AiChatSuggestionsPayload
}

/** 主区展示派生状态：欢迎页推荐词、助手名、IM 消息映射、列表重挂 key */
export function useAiChatPanelDerived(options: UseAiChatPanelDerivedOptions) {
  const { isBelowMd } = useAppLayoutViewport()
  const {
    sessionId,
    sessionTitle,
    models,
    selectedModelId,
    messages,
    messagesLoading,
    showEmptyWelcome,
    suggestions,
  } = options

  /** 空态标语仅用后端 GET /chat/ai/suggestions 的 title，前端不写死 */
  const emptyWelcomeTitle = useMemo(
    () => suggestions?.title?.trim() ?? '',
    [suggestions],
  )

  const emptyWelcomeItems = useMemo(() => {
    const items = suggestions?.items ?? []
    if (!isBelowMd) return items
    return items.slice(0, AI_CHAT_WELCOME_SUGGESTIONS_MAX_NARROW)
  }, [suggestions, isBelowMd])

  const showWelcome = showEmptyWelcome === true && !messagesLoading

  const selectedModel = useMemo(
    () => models.find((m) => m.id === selectedModelId),
    [models, selectedModelId],
  )

  const assistantDisplayName = selectedModel?.display_name ?? 'AI'

  const imMessages = useMemo(
    () => mapAiChatMessagesToImChat(messages, { assistantDisplayName }),
    [messages, assistantDisplayName],
  )

  const messageListRemountKey = sessionId ?? sessionTitle ?? '__ai-chat__'

  return {
    emptyWelcomeTitle,
    emptyWelcomeItems,
    showWelcome,
    assistantDisplayName,
    imMessages,
    messageListRemountKey,
  }
}