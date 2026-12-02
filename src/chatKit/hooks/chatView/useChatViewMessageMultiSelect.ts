import { useCallback, useRef } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { ImMultiSelectBatchActionKey } from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'

/** 消息列组件暴露的最小多选能力（对应 Vue 模板 ref 上的 `selectedMessageIds` / `exitMessageSelection`） */
export interface ChatViewMessageColumnHandle {
  selectedMessageIds?: readonly string[]
  exitMessageSelection?: () => void
}

export interface UseChatViewMessageMultiSelectOptions {
  isBelowMd: boolean
  mobileMessageColumnRef: { current: ChatViewMessageColumnHandle | null }
  desktopMessageColumnRef: { current: ChatViewMessageColumnHandle | null }
  displayMessages: readonly ChatMessage[]
  runMultiSelectBatchAction: (
    key: ImMultiSelectBatchActionKey,
    targets: ChatMessage[],
    exit?: () => void,
  ) => void | Promise<void>
}

/**
 * 消息多选：从消息列组件读取选中项并批量执行操作
 * （对应 Vue `useChatViewMessageMultiSelect`）。
 */
export function useChatViewMessageMultiSelect(options: UseChatViewMessageMultiSelectOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const resolveCurrentColumn = useCallback((): ChatViewMessageColumnHandle | null => {
    const current = optionsRef.current
    return current.isBelowMd
      ? current.mobileMessageColumnRef.current
      : current.desktopMessageColumnRef.current
  }, [])

  const resolveSelectedMessagesFromColumn = useCallback((): ChatMessage[] => {
    const column = resolveCurrentColumn()
    if (!column) return []
    const rawIds = column.selectedMessageIds
    const selectedIds = Array.isArray(rawIds) ? rawIds : []
    if (selectedIds.length === 0) return []
    const messages = optionsRef.current.displayMessages
    return selectedIds
      .map((sid) => messages.find((x) => String(x.id) === sid))
      .filter((x): x is ChatMessage => !!x)
  }, [resolveCurrentColumn])

  const onMultiSelectBatchAction = useCallback(
    (key: ImMultiSelectBatchActionKey) => {
      const column = resolveCurrentColumn()
      const targets = resolveSelectedMessagesFromColumn()
      if (targets.length === 0) return
      const exit = column?.exitMessageSelection
      void optionsRef.current.runMultiSelectBatchAction(key, targets, exit)
    },
    [resolveCurrentColumn, resolveSelectedMessagesFromColumn],
  )

  return {
    resolveSelectedMessagesFromColumn,
    onMultiSelectBatchAction,
  }
}