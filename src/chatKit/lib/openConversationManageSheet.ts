import { createElement } from 'react'
import { showDynamicSheet } from '../../components/CwDynamicSheet'
import type { CwDynamicSheetConfig } from '../../components/CwDynamicSheet/types'
import BsConversationManageSheet from '../../components/BsConversationManageSheet/BsConversationManageSheet'
import type { ChatConversationHistoryContext } from '../../components/PageChatConversationHistoryView'

export interface OpenConversationManageSheetOptions {
  conversationId: string
  title: string
  myUserId: string | null
  historyContext?: ChatConversationHistoryContext
  onUpdated: () => void
  onMessagesCleared: (conversationId: string) => void
  onConversationGone: (conversationId: string) => void
  onPrefsChanged?: () => void
}

/**
 * 宽屏：右侧 Sheet + 内层 CwStack；窄屏请走 ChatView 消息栈 push。
 * Sheet 外观（宽度、安全区、拖拽区）由各应用注入，便于桌面壳差异。
 * 对应 Vue `openConversationManageSheet`。
 */
export function openConversationManageSheet(
  options: OpenConversationManageSheetOptions,
  config: CwDynamicSheetConfig,
) {
  let closeSheet: () => void = () => {}
  const handle = showDynamicSheet({
    component: createElement(BsConversationManageSheet, {
      layoutHost: 'sheet',
      conversationId: options.conversationId,
      title: options.title,
      myUserId: options.myUserId,
      historyContext: options.historyContext,
      onClose: () => closeSheet(),
      onUpdated: options.onUpdated,
      onMessagesCleared: options.onMessagesCleared,
      onConversationGone: options.onConversationGone,
      onPrefsChanged: options.onPrefsChanged,
    }),
    config,
  })
  closeSheet = () => handle.close()
  return { close: () => handle.close() }
}