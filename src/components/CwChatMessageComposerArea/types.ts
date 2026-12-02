import type { ReactNode, RefObject } from 'react'
import type { ChatMessageQuotePreview } from '@zengchaowu/shared/types/im-chat'
import type {
  CwChatStickerPackItem,
  CwChatStickerPickPayload,
  CwChatToolbarActionPayload,
} from '../CwChatToolbar'
import type { CwMessageInputMentionItem } from '../CwChatMessageCell/mentionProfile.types'
import type { AttachmentPreviewContextMenuEvent } from '../CwAttachmentPreview/types'
import type { CwChatMessageComposerHandle } from '../CwChatMessageComposer'

export interface CwChatMessageComposerAreaProps {
  disabled?: boolean
  mentionItems?: CwMessageInputMentionItem[]
  showToolbar?: boolean
  enableAttachments?: boolean
  attachmentMultiple?: boolean
  fixedTextareaRows?: number
  acceptTreePathDrop?: boolean
  treeDropAbsoluteRoot?: string | null
  activeAiStreamRunId?: string | null
  outboundHoldActive?: boolean
  placeholder?: string
  replyPreview?: ChatMessageQuotePreview | null
  /**
   * 纵向 CwSplit 下格专用：占满下发区域高度，避免 `shrink-0` + `mt-auto` 在宽屏下格内上方大块留白、编辑器高度异常
   */
  splitPaneComposer?: boolean
  /** Agent 式圆角卡片输入框（Code Workspace） */
  composerVariant?: 'default' | 'workspace'
  /** workspace 空会话：composer 置顶（与 Cursor 一致） */
  composerPinTop?: boolean
  /** workspace 横向内边距：`compact` 为 18px（分栏窄壳），默认 20px */
  workspacePadding?: 'default' | 'compact'
  stickerPacks?: CwChatStickerPackItem[]
  showVoiceCall?: boolean
  showRemoteAssist?: boolean
  /** 等价 Vue 具名插槽 `above-workspace-shell` */
  aboveWorkspaceShellSlot?: ReactNode
  /** 等价 Vue 具名插槽 `attachments-above` */
  attachmentsAboveSlot?: ReactNode
  /** 等价 Vue `@submit` */
  onSubmit?: (payload: { html: string; files: File[] }) => void
  /** 等价 Vue `@toolbar-tap` */
  onToolbarTap?: (payload: CwChatToolbarActionPayload) => void
  /** 等价 Vue `@toolbar-files-picked` */
  onToolbarFilesPicked?: (toolKey: string, files: File[]) => void
  /** 等价 Vue `@stop-ai-reply` */
  onStopAiReply?: () => void
  /** 等价 Vue `@cancel-reply` */
  onCancelReply?: () => void
  /** 等价 Vue `@sticker-pick` */
  onStickerPick?: (payload: CwChatStickerPickPayload) => void
  /** 等价 Vue `@expression-panel-open` */
  onExpressionPanelOpen?: () => void
}

/** 等价 Vue `defineExpose` 暴露的实例 API */
export interface CwChatMessageComposerAreaHandle {
  /** 内部 `CwChatMessageComposer` 实例 */
  readonly composerRef: RefObject<CwChatMessageComposerHandle | null>
  focusComposer: () => Promise<void>
}