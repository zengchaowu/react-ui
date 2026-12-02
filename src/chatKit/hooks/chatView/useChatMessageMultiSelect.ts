import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import {
  imMessageAllowsSocialActions,
  imMessageBlocksSocialActions,
} from '@zengchaowu/shared/functions/im/imMessageSocialActions'
import {
  isMessagesViewportAtBottom,
  schedulePreserveMessagesViewportBottom,
} from '../../../hooks/useChatMessagesPanelScroll'

export interface UseChatMessageMultiSelectOptions {
  messages: readonly ChatMessage[]
  /** 为 true 时随会话 id 变化清空多选（如切换会话） */
  clearOnConversationChange: boolean
  conversationId: string | null | undefined
  /** 退出多选时用于恢复贴底滚动（避免底部序号 meta 被裁切） */
  getMessagesViewport?: () => HTMLElement | null
}

const SKIP_CONV_WATCH = '__cw_chat_multi_select_skip__'

export function useChatMessageMultiSelect(options: UseChatMessageMultiSelectOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [messageSelectionActive, setMessageSelectionActive] = useState(false)
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>([])
  const selectedIdsRef = useRef<string[]>([])

  const patchSelectedIds = useCallback((ids: string[]) => {
    selectedIdsRef.current = ids
    setSelectedMessageIds(ids)
  }, [])

  const withPreservedBottomScroll = useCallback((apply: () => void) => {
    const viewport = optionsRef.current.getMessagesViewport?.() ?? null
    const wasAtBottom = viewport != null && isMessagesViewportAtBottom(viewport)
    apply()
    schedulePreserveMessagesViewportBottom(viewport, wasAtBottom)
  }, [])

  const exitMessageSelection = useCallback(() => {
    withPreservedBottomScroll(() => {
      setMessageSelectionActive(false)
      patchSelectedIds([])
    })
  }, [withPreservedBottomScroll, patchSelectedIds])

  const enterMessageSelection = useCallback(() => {
    withPreservedBottomScroll(() => {
      setMessageSelectionActive(true)
      patchSelectedIds([])
    })
  }, [withPreservedBottomScroll, patchSelectedIds])

  /** 由消息列表松手框选进入多选；随后 `onMessageListSelectedIdsUpdate` 会写入框选结果，勿在已有选中项时覆盖 */
  const enterMessageSelectionWithSeed = useCallback(
    (seedMessageId: string) => {
      const messages = optionsRef.current.messages
      const seed = messages.find((x) => x.id === seedMessageId)
      if (seed && imMessageBlocksSocialActions(seed)) return
      withPreservedBottomScroll(() => {
        setMessageSelectionActive(true)
        if (selectedIdsRef.current.length > 0) return
        patchSelectedIds(
          messages.filter((x) => x.id === seedMessageId).map((x) => x.id),
        )
      })
    },
    [withPreservedBottomScroll, patchSelectedIds],
  )

  const toggleSelectAllVisibleMessages = useCallback(() => {
    const ids = optionsRef.current.messages
      .filter((m) => imMessageAllowsSocialActions(m))
      .map((m) => m.id)
    if (ids.length === 0) {
      patchSelectedIds([])
      return
    }
    const cur = new Set(selectedIdsRef.current)
    const allOn = ids.every((id) => cur.has(id))
    patchSelectedIds(allOn ? [] : [...ids])
  }, [patchSelectedIds])

  const onMessageListSelectedIdsUpdate = useCallback(
    (ids: string[]) => {
      const blocked = new Set(
        optionsRef.current.messages
          .filter((m) => imMessageBlocksSocialActions(m))
          .map((m) => m.id),
      )
      patchSelectedIds(ids.filter((id) => !blocked.has(id)))
    },
    [patchSelectedIds],
  )

  const { clearOnConversationChange, conversationId } = options
  const prevConversationKeyRef = useRef<string | null>(null)

  useEffect(() => {
    const key = clearOnConversationChange
      ? conversationId ?? SKIP_CONV_WATCH
      : SKIP_CONV_WATCH
    const prev = prevConversationKeyRef.current
    prevConversationKeyRef.current = key
    if (!clearOnConversationChange) return
    // 首次执行等价 Vue `watch` 非 immediate：只记录当前值
    if (prev === null) return
    if (key === prev) return
    exitMessageSelection()
  }, [clearOnConversationChange, conversationId, exitMessageSelection])

  return {
    messageSelectionActive,
    selectedMessageIds,
    enterMessageSelection,
    enterMessageSelectionWithSeed,
    exitMessageSelection,
    toggleSelectAllVisibleMessages,
    onMessageListSelectedIdsUpdate,
  }
}