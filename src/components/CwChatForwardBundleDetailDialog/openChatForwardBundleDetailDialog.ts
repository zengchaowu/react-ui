import { createElement } from 'react'
import type { ChatForwardBundleItem, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import {
  chatDialogMobileContentClass,
  chatDialogSectionTitleClass,
} from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { buildForwardBundleTitle } from '@zengchaowu/shared/functions/im/imForwardBundleTitle'
import { showDynamicDialog } from '../CwDynamicDialog/showDynamicDialog'
import CwChatForwardBundleDetailDialog from './CwChatForwardBundleDetailDialog'
import type {
  ChatReadonlyMessageActions,
} from '../CwChatReadonlyMessageBubbleList/chatReadonlyMessageActions'
import type { CwChatAttachmentPreviewOpenPayload } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import type { CwChatMessageMarkdownCodeBlockCopyPayload } from '../CwChatMessageCell/types'

export interface OpenChatForwardBundleDetailDialogOptions {
  items: ChatForwardBundleItem[]
  mentionLabelResolver?: (userId: string) => string
  peerAvatarFallbackSrc?: string
  mediaBubbleMaxSide?: number
  onAttachmentPreviewOpen?: (payload: CwChatAttachmentPreviewOpenPayload) => void
  onInlineAttachmentsOpen?: (m: ChatMessage) => void
  onMarkdownCodeBlockCopy?: (
    payload: CwChatMessageMarkdownCodeBlockCopyPayload,
  ) => void
  /** app 侧注入的下载 / 复制动作（各平台实现分叉） */
  actions: ChatReadonlyMessageActions
}

/** 命令式打开合并转发详情弹窗（对应 Vue `openChatForwardBundleDetailDialog`） */
export function openChatForwardBundleDetailDialog(
  options: OpenChatForwardBundleDetailDialogOptions,
): void {
  const items = options.items
  if (!items.length) return
  void showDynamicDialog({
    component: createElement(CwChatForwardBundleDetailDialog, {
      items,
      mentionLabelResolver: options.mentionLabelResolver,
      close: () => undefined,
      peerAvatarFallbackSrc:
        options.peerAvatarFallbackSrc ?? CHAT_DEFAULT_AVATAR_SRC,
      mediaBubbleMaxSide: options.mediaBubbleMaxSide ?? 280,
      onAttachmentPreviewOpen: options.onAttachmentPreviewOpen,
      onInlineAttachmentsOpen: options.onInlineAttachmentsOpen,
      onMarkdownCodeBlockCopy: options.onMarkdownCodeBlockCopy,
      actions: options.actions,
    }),
    config: {
      content: { class: chatDialogMobileContentClass },
      header: createElement(
        'div',
        { className: chatDialogSectionTitleClass },
        buildForwardBundleTitle(items),
      ),
      bodyPadding: false,
    },
  })
}

/** 从消息的 `forwardBundle` 快照打开嵌套详情弹窗 */
export function openNestedForwardBundleFromMessage(
  m: ChatMessage,
  callbacks: Omit<OpenChatForwardBundleDetailDialogOptions, 'items'>,
): void {
  const nested = m.forwardBundle
  if (!nested?.length) return
  openChatForwardBundleDetailDialog({
    items: nested,
    ...callbacks,
  })
}