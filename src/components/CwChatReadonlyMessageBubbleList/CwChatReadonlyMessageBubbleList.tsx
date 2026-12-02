import { useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { CwChatMessageCell } from '../CwChatMessageCell'
import { showCwContextMenu } from '../CwContextMenu/showCwContextMenu'
import { showMessage } from '../../utils/appMessage'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { executeDownloadImMessageMedia } from '@zengchaowu/shared/functions/im/executeDownloadImMessageMedia'
import {
  readDomSelectionTextInElement,
  cloneDomSelectionRangesInElement,
} from '@zengchaowu/shared/functions/dom/domSelectionInElement'
import {
  asSharedHTMLElement,
  fromSharedRanges,
} from '@zengchaowu/shared/functions/browser/browserSharedBridges'
import { chatDialogReadonlyMessageListScrollClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import { materializeForwardBundleDetailContextMenuItems } from '@zengchaowu/shared/functions/im/imChatContextMenuSpecs'
import type { CwChatReadonlyMessageBubbleListProps } from './types'
import { useCommonChatCellText as useCwText } from '../../i18n/domains/commonChatCell'

const QUOTE_HIGHLIGHT_ROW_CLASS =
  'bg-[color-mix(in_srgb,var(--brand-color-6)_12%,transparent)] transition-colors duration-300'

const QUOTE_HIGHLIGHT_MS = 2000

/**
 * 只读消息气泡列表（聊天记录 / 合并转发详情）：右键复制与下载由 `actions` 平台注入。
 */
export default function CwChatReadonlyMessageBubbleList({
  messages,
  mentionLabelResolver,
  peerAvatarFallbackSrc = CHAT_DEFAULT_AVATAR_SRC,
  mediaBubbleMaxSide = 280,
  listClass = chatDialogReadonlyMessageListScrollClass,
  onAttachmentPreviewOpen,
  onInlineAttachmentsOpen,
  onMarkdownCodeBlockCopy,
  onForwardBundleOpen,
  layoutLikeForwardBundle = false,
  actions,
}: CwChatReadonlyMessageBubbleListProps) {
  const t = useCwText()

  const rowMessages = useMemo(() => {
    if (!layoutLikeForwardBundle) return messages
    return messages.map((m) => ({ ...m, isOwn: false }) as ChatMessage)
  }, [messages, layoutLikeForwardBundle])

  const activeContextMenuCloseRef = useRef<(() => void) | null>(null)
  const contextMenuTargetRef = useRef<ChatMessage | null>(null)
  const contextMenuCopyRangesRef = useRef<Range[]>([])

  const listRootRef = useRef<HTMLDivElement | null>(null)
  const [quoteHighlightMessageId, setQuoteHighlightMessageId] = useState<
    string | null
  >(null)
  const quoteHighlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  )

  useEffect(() => {
    return () => {
      if (quoteHighlightTimerRef.current != null) {
        clearTimeout(quoteHighlightTimerRef.current)
        quoteHighlightTimerRef.current = null
      }
      activeContextMenuCloseRef.current?.()
      activeContextMenuCloseRef.current = null
    }
  }, [])

  function queryMessageRowEl(messageId: string): HTMLElement | null {
    const root = listRootRef.current
    if (!root) return null
    const id = String(messageId).trim()
    if (!id) return null
    try {
      return root.querySelector<HTMLElement>(
        `[data-cw-message-row-id="${CSS.escape(id)}"]`,
      )
    } catch {
      return root.querySelector<HTMLElement>(`[data-cw-message-row-id="${id}"]`)
    }
  }

  function onQuoteNavigate(messageId: string) {
    const id = String(messageId).trim()
    if (!id) return
    const row = queryMessageRowEl(id)
    if (!row) {
      showMessage(t('commonChatCell.readonlyList.quoteTargetMissing'), 'info')
      return
    }
    row.scrollIntoView({ block: 'center', behavior: 'smooth' })
    setQuoteHighlightMessageId(id)
    if (quoteHighlightTimerRef.current != null) {
      clearTimeout(quoteHighlightTimerRef.current)
    }
    quoteHighlightTimerRef.current = setTimeout(() => {
      quoteHighlightTimerRef.current = null
      setQuoteHighlightMessageId(null)
    }, QUOTE_HIGHLIGHT_MS)
  }

  function resolveMessageIdFromBubbleTarget(
    target: EventTarget | null,
  ): string | null {
    const el = target as HTMLElement | null
    if (!el) return null
    const bubble = el.closest<HTMLElement>('[data-cw-chat-message-bubble-body]')
    const bid = bubble?.getAttribute('data-chat-message-id')?.trim()
    return bid && bid.length > 0 ? bid : null
  }

  function resolveMessageBubbleElFromEvent(
    e: ReactMouseEvent,
  ): HTMLElement | null {
    const el = e.target as HTMLElement | null
    if (!el) return null
    return el.closest<HTMLElement>('[data-cw-chat-message-bubble-body]')
  }

  async function onContextMenuSelect(key: string) {
    const m = contextMenuTargetRef.current
    contextMenuTargetRef.current = null
    if (!m) return
    if (key === 'copy') {
      const ranges = contextMenuCopyRangesRef.current
      contextMenuCopyRangesRef.current = []
      const result = await actions.copyMessageContent(m, ranges, {
        resolveMentionLabel: mentionLabelResolver,
      })
      actions.showCopyFeedback(result)
      return
    }
    if (key === 'download') {
      if (executeDownloadImMessageMedia(m, actions.downloadByUrl)) return
      showMessage(t('commonChatCell.readonlyList.noDownloadUrl'), 'warning')
    }
  }

  function onListContextMenu(e: ReactMouseEvent<HTMLDivElement>) {
    const idRaw = resolveMessageIdFromBubbleTarget(e.target)
    if (idRaw == null) return
    const m = rowMessages.find((x) => String(x.id) === idRaw) ?? null
    if (!m) return
    e.preventDefault()
    activeContextMenuCloseRef.current?.()
    contextMenuTargetRef.current = m
    const bubbleEl = resolveMessageBubbleElFromEvent(e)
    const bubbleSelectionText = bubbleEl
      ? readDomSelectionTextInElement(asSharedHTMLElement(bubbleEl))
      : ''
    contextMenuCopyRangesRef.current = bubbleEl
      ? fromSharedRanges(cloneDomSelectionRangesInElement(asSharedHTMLElement(bubbleEl)))
      : []
    const items = materializeForwardBundleDetailContextMenuItems(
      m,
      bubbleSelectionText,
    )
    if (items.length === 0) return
    const { close } = showCwContextMenu({
      x: e.clientX,
      y: e.clientY,
      items,
      appearance: 'plain',
      onSelect: (key) => {
        void onContextMenuSelect(key)
      },
      onClose: () => {
        activeContextMenuCloseRef.current = null
      },
    })
    activeContextMenuCloseRef.current = close
  }

  return (
    <div ref={listRootRef} className={listClass} onContextMenu={onListContextMenu}>
      {rowMessages.map((m) => (
        <div
          key={m.id}
          className={[
            'hairline-border-b border-[var(--border-color)] py-3 first:pt-0 last:hairline-border-b-0',
            quoteHighlightMessageId === String(m.id) ? QUOTE_HIGHLIGHT_ROW_CLASS : '',
          ]
            .filter(Boolean)
            .join(' ')}
          data-cw-message-row-id={m.id}
        >
          <CwChatMessageCell
            message={m}
            mentionLabelResolver={mentionLabelResolver}
            peerAvatarFallbackSrc={peerAvatarFallbackSrc}
            downloadByUrl={actions.downloadByUrl}
            fileDownloadProgressResolver={actions.resolveFileDownloadProgress}
            revealLocalFile={actions.revealLocalFile}
            mediaBubbleMaxSide={mediaBubbleMaxSide}
            showPeerSenderInMultiParty
            hidePeerAvatarColumn
            peerSenderProfileNavigable={false}
            bubblesFullWidth
            onAttachmentPreviewOpen={(payload) => onAttachmentPreviewOpen?.(payload)}
            onInlineAttachmentsOpen={(message) => onInlineAttachmentsOpen?.(message)}
            onMarkdownCodeBlockCopy={(payload) => onMarkdownCodeBlockCopy?.(payload)}
            onForwardBundleOpen={(message) => onForwardBundleOpen?.(message)}
            onQuoteNavigate={onQuoteNavigate}
          />
        </div>
      ))}
    </div>
  )
}