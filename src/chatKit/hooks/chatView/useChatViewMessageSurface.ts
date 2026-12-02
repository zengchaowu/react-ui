import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatMessageMarkdownImageContextMenuPayload } from '../../../components/CwChatMessageCell/types'
import { openChatMarkdownImageContextMenu } from '../../lib/chatMarkdownImageContextMenu'
import type { ImMentionLabelResolver } from '@zengchaowu/shared/functions/im/imQuotePreview'
import { useChatViewMessageAttachmentPreview } from './useChatViewMessageAttachmentPreview'
import { useChatViewMessageContextMenu } from './useChatViewMessageContextMenu'
import type { ChatViewMessageSurfaceImApi } from './useChatViewMessageDeleteActions'

export interface ChatViewMessageMultiSelectState {
  active: boolean
  selectedIds: readonly string[]
  exit: () => void
}

export interface UseChatViewMessageSurfaceOptions {
  /** 当前展示用消息列表（对应 Vue `displayMessages.value`） */
  getDisplayMessages: () => ChatMessage[]
  /** 当前会话（对应 Vue `currentConversation.value`） */
  getCurrentConversation: () => ChatConversation | null
  /** 真实消息列表（对应 Vue `messages.value`） */
  getMessages: () => ChatMessage[]
  setMessages: (updater: (prev: ChatMessage[]) => ChatMessage[]) => void
  imApi: ChatViewMessageSurfaceImApi
  /** 窄屏多选用底栏；宽屏多选走右键批量菜单 */
  isBelowMd?: boolean
  /** 与消息列多选状态同步，用于多选右键仅展示批量删除 */
  getMessageMultiSelectState?: () => ChatViewMessageMultiSelectState | null
  onReplyToMessage?: (m: ChatMessage) => void
  onForwardMessage?: (m: ChatMessage) => void
  onForwardMessages?: (
    messages: ChatMessage[],
    mode: 'merge' | 'separate',
    orderedIds: string[],
  ) => void
  /** 图片预览即将打开（保存 scroll、关闭其它浮层等） */
  onChatAttachmentPreviewWillOpen?: () => void
  /** 图片预览关闭动画结束后 */
  onChatAttachmentPreviewDidClose?: () => void
  resolveMentionLabel?: ImMentionLabelResolver
  /** 为 false 时菜单不展示「多选」（如 AI 助手） */
  enableMessageMultiSelect?: boolean
  /** 从菜单进入多选，并选中当前消息 */
  onEnterMessageMultiSelect?: (m: ChatMessage) => void
  refreshConversationsFromDexie?: () => Promise<void>
}

/**
 * 消息列表交互聚合：附件预览 / 代码块复制 / markdown 图片菜单 + 右键菜单 + 多选批量操作。
 * 对应 Vue `useChatViewMessageSurface`。
 */
export function useChatViewMessageSurface(options: UseChatViewMessageSurfaceOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const attachmentPreview = useChatViewMessageAttachmentPreview({
    onChatAttachmentPreviewWillOpen: options.onChatAttachmentPreviewWillOpen,
    onChatAttachmentPreviewDidClose: options.onChatAttachmentPreviewDidClose,
    resolveMentionLabel: options.resolveMentionLabel,
  })

  const contextMenu = useChatViewMessageContextMenu({
    getDisplayMessages: options.getDisplayMessages,
    getCurrentConversation: options.getCurrentConversation,
    getMessages: options.getMessages,
    setMessages: options.setMessages,
    imApi: options.imApi,
    isBelowMd: options.isBelowMd,
    getMessageMultiSelectState: options.getMessageMultiSelectState,
    onReplyToMessage: options.onReplyToMessage,
    onForwardMessage: options.onForwardMessage,
    onForwardMessages: options.onForwardMessages,
    resolveMentionLabel: options.resolveMentionLabel,
    enableMessageMultiSelect: options.enableMessageMultiSelect,
    onEnterMessageMultiSelect: options.onEnterMessageMultiSelect,
    refreshConversationsFromDexie: options.refreshConversationsFromDexie,
  })

  const onMarkdownImageContextMenu = useCallback(
    (payload: CwChatMessageMarkdownImageContextMenuPayload) => {
      contextMenu.closeMessageContextMenu()
      openChatMarkdownImageContextMenu(payload)
    },
    [contextMenu],
  )

  return {
    onChatAttachmentPreviewOpen: attachmentPreview.onChatAttachmentPreviewOpen,
    onMarkdownCodeBlockCopy: attachmentPreview.onMarkdownCodeBlockCopy,
    onMarkdownImageContextMenu,
    openMessageInlineAttachmentsDialog: attachmentPreview.openMessageInlineAttachmentsDialog,
    openForwardBundleDetailDialog: attachmentPreview.openForwardBundleDetailDialog,
    closeMessageContextMenu: contextMenu.closeMessageContextMenu,
    onChatMessageListContextMenu: contextMenu.onChatMessageListContextMenu,
    onChatMessageListLongPress: contextMenu.onChatMessageListLongPress,
    runMultiSelectBatchAction: contextMenu.runMultiSelectBatchAction,
  }
}