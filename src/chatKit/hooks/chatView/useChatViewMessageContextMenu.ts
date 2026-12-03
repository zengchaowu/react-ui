import { useCallback, useRef } from 'react'
import type { ChatConversation, ChatMessage } from '@zengchaowu/shared/types/im-chat'
import { showCwContextMenu } from '../../../components/CwContextMenu/showCwContextMenu'
import type { CwContextMenuItem } from '../../../components/CwContextMenu/types'
import { showMessage } from '../../../utils/appMessage'
import { useCommonChatKitText } from '../../../i18n/domains/commonChatKit'
import { getAuthSub } from '@zengchaowu/shared/functions/auth/jwtSub'
import { showConfirmAfterContextMenu } from '../../lib/showConfirmAfterContextMenu'
import {
  buildImMessageContextMenuItems,
  buildImMultiSelectBatchContextMenuItems,
  type ImMultiSelectBatchActionKey,
} from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'
import {
  buildSingleImMessageDeleteConfirmMessage,
  viewerCanDeleteOthersImMessage,
} from '@zengchaowu/shared/functions/im/imMessageDeleteUi'
import {
  isImMultiSelectBatchActionKey,
  resolveImMultiSelectForwardBatchMode,
  shouldOpenDesktopMultiSelectBatchContextMenu,
} from '@zengchaowu/shared/functions/im/imMultiSelectBatchAction'
import {
  cloneDomSelectionRangesInElement,
  readDomSelectionTextInElement,
  snapshotDomBubbleCopyRanges,
} from '@zengchaowu/shared/functions/dom/domSelectionInElement'
import {
  isMarkdownInlineMediaContextMenuTarget,
  resolveImMessageBubbleElFromEvent,
  resolveImMessageFromListById,
  resolveImMessageIdFromBubbleTarget,
  resolveMultiSelectImMessagesById,
} from '@zengchaowu/shared/functions/im/imMessageBubbleDom'
import type { HTMLElement as SharedDomHTMLElement } from '@zengchaowu/shared/references/dom'
import { imMessageBlocksSocialActions } from '@zengchaowu/shared/functions/im/imMessageSocialActions'
import { copyChatMessageContent } from '@zengchaowu/shared/functions/chat/lib/copyChatMessageContent'
import { showImMessageCopyFeedback } from '../../lib/copyTextWithChatFeedback'
import { executeDownloadImMessageMedia } from '@zengchaowu/shared/functions/im/executeDownloadImMessageMedia'
import { chatDownloadByUrl } from '../../lib/download/chatDownloadByUrl'
import type { ImMentionLabelResolver } from '@zengchaowu/shared/functions/im/imQuotePreview'
import {
  useChatViewMessageDeleteActions,
  type ChatViewMessageSurfaceImApi,
} from './useChatViewMessageDeleteActions'
import type { ChatViewMessageMultiSelectState } from './useChatViewMessageSurface'

export interface UseChatViewMessageContextMenuOptions {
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
  resolveMentionLabel?: ImMentionLabelResolver
  /** 为 false 时菜单不展示「多选」（如 AI 助手） */
  enableMessageMultiSelect?: boolean
  /** 从菜单进入多选，并选中当前消息 */
  onEnterMessageMultiSelect?: (m: ChatMessage) => void
  refreshConversationsFromDexie?: () => Promise<void>
}

const MOBILE_MESSAGE_TOOLBAR_ANCHOR_GAP_PX = 10

/**
 * 消息右键菜单 / 移动端长按工具条 / 多选批量菜单。
 * 对应 Vue `useChatViewMessageContextMenu`；Vue 的 `Ref` 改为 getter，菜单实例仍是
 * `showCwContextMenu` 的命令式 React 根（不继承 Context，状态全部在闭包里）。
 */
export function useChatViewMessageContextMenu(
  options: UseChatViewMessageContextMenuOptions,
) {
  const t = useCommonChatKitText()
  const optionsRef = useRef(options)
  optionsRef.current = options

  const {
    canUserDeleteMessage,
    softDeleteMessageInStores,
    onBatchDeleteContextMenuSelect,
  } = useChatViewMessageDeleteActions({
    getCurrentConversation: options.getCurrentConversation,
    getMessages: options.getMessages,
    setMessages: options.setMessages,
    imApi: options.imApi,
    refreshConversationsFromDexie: options.refreshConversationsFromDexie,
  })

  const activeMessageContextMenuCloseRef = useRef<(() => void) | null>(null)
  /** 移动端工具条对应气泡：复制时读当前原生选区，勿用打开时的快照 */
  const mobileToolbarBubbleElRef = useRef<HTMLElement | null>(null)

  const messageContextMenuTargetRef = useRef<ChatMessage | null>(null)
  const messageContextMenuCopyRangesRef = useRef<Range[]>([])
  const messageContextMenuBatchTargetsRef = useRef<ChatMessage[] | null>(null)
  const messageContextMenuBatchExitRef = useRef<(() => void) | null>(null)

  const messageContextMenuOpts = useCallback(() => {
    return {
      showMultiSelect: optionsRef.current.enableMessageMultiSelect !== false,
      omitIcons: true,
      showShortcuts: true,
    }
  }, [])

  const clearMobileToolbarBubbleContext = useCallback(() => {
    mobileToolbarBubbleElRef.current = null
  }, [])

  const closeMessageContextMenu = useCallback(() => {
    clearMobileToolbarBubbleContext()
    activeMessageContextMenuCloseRef.current?.()
    activeMessageContextMenuCloseRef.current = null
  }, [clearMobileToolbarBubbleContext])

  const resolveMessageFromBubbleEvent = useCallback((e: MouseEvent): ChatMessage | null => {
    const idRaw = resolveImMessageIdFromBubbleTarget(e.target)
    if (idRaw == null) return null
    return resolveImMessageFromListById(optionsRef.current.getDisplayMessages(), idRaw)
  }, [])

  const snapshotBubbleCopyRanges = useCallback((bubbleEl: HTMLElement): Range[] => {
    return snapshotDomBubbleCopyRanges(
      bubbleEl as unknown as SharedDomHTMLElement,
    ) as unknown as Range[]
  }, [])

  const onSharedMessageContextMenuSelect = useCallback(
    (key: string, _item?: CwContextMenuItem) => {
      if (isImMultiSelectBatchActionKey(key)) {
        const batch = messageContextMenuBatchTargetsRef.current
        const exit = messageContextMenuBatchExitRef.current
        messageContextMenuBatchTargetsRef.current = null
        messageContextMenuBatchExitRef.current = null
        if (batch?.length) {
          void runMultiSelectBatchAction(
            key as ImMultiSelectBatchActionKey,
            batch,
            exit ?? undefined,
          )
        }
        return
      }
      const m = messageContextMenuTargetRef.current
      if (!m) return
      void onMessageContextMenuSelect(key, m)
    },
    // 下面两个函数只读 ref / optionsRef，无需依赖
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  )

  const openMessageMobileToolbarAt = useCallback(
    (m: ChatMessage, bubbleEl: HTMLElement) => {
      closeMessageContextMenu()
      messageContextMenuBatchTargetsRef.current = null
      messageContextMenuBatchExitRef.current = null
      messageContextMenuTargetRef.current = m
      mobileToolbarBubbleElRef.current = bubbleEl
      messageContextMenuCopyRangesRef.current = snapshotBubbleCopyRanges(bubbleEl)
      const bubbleSelectionText = messageContextMenuCopyRangesRef.current
        .map((r) => r.toString())
        .join('')
        .trim()
      const items = buildImMessageContextMenuItems(
        m,
        getAuthSub(),
        optionsRef.current.getCurrentConversation(),
        bubbleSelectionText,
        messageContextMenuOpts(),
      )
      if (items.length === 0) return
      const rect = bubbleEl.getBoundingClientRect()
      const { close } = showCwContextMenu({
        x: rect.left + rect.width / 2,
        y: rect.top,
        anchorRect: rect,
        anchorOffset: MOBILE_MESSAGE_TOOLBAR_ANCHOR_GAP_PX,
        placement: 'top',
        layout: 'toolbar',
        items,
        appearance: 'toolbar',
        onSelect: (key) => onSharedMessageContextMenuSelect(key),
        onClose: () => {
          clearMobileToolbarBubbleContext()
          activeMessageContextMenuCloseRef.current = null
          window.getSelection()?.removeAllRanges()
        },
      })
      activeMessageContextMenuCloseRef.current = close
      /** 浮层就绪后只写入选区一次，后续交给系统拖动手柄；勿重复重选 */
      requestAnimationFrame(() => {
        window.setTimeout(() => {
          if (mobileToolbarBubbleElRef.current !== bubbleEl) return
          try {
            const sel = window.getSelection()
            if (!sel) return
            sel.removeAllRanges()
            const range = document.createRange()
            range.selectNodeContents(bubbleEl)
            sel.addRange(range)
          } catch {
            /* ignore selection errors on media-only bubbles */
          }
        }, 0)
      })
    },
    [
      clearMobileToolbarBubbleContext,
      closeMessageContextMenu,
      messageContextMenuOpts,
      onSharedMessageContextMenuSelect,
      snapshotBubbleCopyRanges,
    ],
  )

  const resolveMultiSelectBatchTargets = useCallback(
    (selectedIds: readonly string[]): ChatMessage[] => {
      return resolveMultiSelectImMessagesById(
        optionsRef.current.getDisplayMessages(),
        selectedIds,
      )
    },
    [],
  )

  const openMultiSelectBatchContextMenuAt = useCallback(
    (
      clientX: number,
      clientY: number,
      targets: ChatMessage[],
      exit: () => void,
    ) => {
      closeMessageContextMenu()
      messageContextMenuTargetRef.current = null
      messageContextMenuCopyRangesRef.current = []
      messageContextMenuBatchTargetsRef.current = targets
      messageContextMenuBatchExitRef.current = exit
      const items = buildImMultiSelectBatchContextMenuItems(targets.length, targets)
      if (items.length === 0) return
      const { close } = showCwContextMenu({
        x: clientX,
        y: clientY,
        items,
        appearance: 'plain',
        onSelect: (key) => onSharedMessageContextMenuSelect(key),
        onClose: () => {
          messageContextMenuBatchTargetsRef.current = null
          messageContextMenuBatchExitRef.current = null
          activeMessageContextMenuCloseRef.current = null
        },
      })
      activeMessageContextMenuCloseRef.current = close
    },
    [closeMessageContextMenu, onSharedMessageContextMenuSelect],
  )

  const openMessageContextMenuAt = useCallback(
    (
      m: ChatMessage,
      clientX: number,
      clientY: number,
      bubbleEl: HTMLElement | null,
    ): boolean => {
      closeMessageContextMenu()
      messageContextMenuBatchTargetsRef.current = null
      messageContextMenuBatchExitRef.current = null
      messageContextMenuTargetRef.current = m
      const bubbleSelectionText = bubbleEl
        ? readDomSelectionTextInElement(bubbleEl as unknown as SharedDomHTMLElement)
        : ''
      messageContextMenuCopyRangesRef.current = bubbleEl
        ? (cloneDomSelectionRangesInElement(
            bubbleEl as unknown as SharedDomHTMLElement,
          ) as unknown as Range[])
        : []
      const items = buildImMessageContextMenuItems(
        m,
        getAuthSub(),
        optionsRef.current.getCurrentConversation(),
        bubbleSelectionText,
        messageContextMenuOpts(),
      )
      if (items.length === 0) return false
      const { close } = showCwContextMenu({
        x: clientX,
        y: clientY,
        items,
        appearance: 'plain',
        onSelect: (key) => onSharedMessageContextMenuSelect(key),
        onClose: () => {
          activeMessageContextMenuCloseRef.current = null
        },
      })
      activeMessageContextMenuCloseRef.current = close
      return true
    },
    [
      closeMessageContextMenu,
      messageContextMenuOpts,
      onSharedMessageContextMenuSelect,
    ],
  )

  const runMultiSelectBatchAction = useCallback(
    async (
      key: ImMultiSelectBatchActionKey,
      targets: ChatMessage[],
      exit?: () => void,
    ) => {
      const forwardMode = resolveImMultiSelectForwardBatchMode(key)
      if (forwardMode) {
        if (!targets.length) return
        const orderedIds = targets.map((m) => String(m.id))
        optionsRef.current.onForwardMessages?.(targets, forwardMode, orderedIds)
        exit?.()
        return
      }
      if (key === 'delete-batch') {
        await onBatchDeleteContextMenuSelect(targets, exit ?? null)
      }
    },
    [onBatchDeleteContextMenuSelect],
  )

  const onMessageContextMenuSelect = useCallback(
    async (key: string, m: ChatMessage) => {
      const current = optionsRef.current
      if (key === 'multi-select') {
        if (imMessageBlocksSocialActions(m)) return
        closeMessageContextMenu()
        current.onEnterMessageMultiSelect?.(m)
        return
      }
      if (key === 'quote') {
        if (imMessageBlocksSocialActions(m)) return
        current.onReplyToMessage?.(m)
        return
      }
      if (key === 'forward') {
        if (imMessageBlocksSocialActions(m)) return
        current.onForwardMessage?.(m)
        return
      }
      if (key === 'copy') {
        const bubble = mobileToolbarBubbleElRef.current
        const ranges = bubble
          ? (() => {
              const live = cloneDomSelectionRangesInElement(
                bubble as unknown as SharedDomHTMLElement,
              ) as unknown as Range[]
              return live.length > 0 ? live : snapshotBubbleCopyRanges(bubble)
            })()
          : messageContextMenuCopyRangesRef.current
        messageContextMenuCopyRangesRef.current = []
        const result = await copyChatMessageContent(
          m,
          ranges as unknown as Parameters<typeof copyChatMessageContent>[1],
          {
            resolveMentionLabel: current.resolveMentionLabel,
            selectionRoot: bubble as unknown as SharedDomHTMLElement | null,
          },
        )
        showImMessageCopyFeedback(result)
        return
      }
      if (key === 'download') {
        if (executeDownloadImMessageMedia(m, chatDownloadByUrl)) return
        showMessage(t('commonChatKit.chatView.noDownloadLink'), 'warning')
        return
      }
      if (key === 'delete') {
        const uid = getAuthSub()
        if (!uid) return
        if (!canUserDeleteMessage(m, uid)) {
          showMessage(t('commonChatKit.chatView.deleteOthersForbidden'), 'warning')
          return
        }
        const conv = current.getCurrentConversation()
        const canDeleteOthers = viewerCanDeleteOthersImMessage(m, uid, conv)
        const confirmResult = await showConfirmAfterContextMenu({
          title: t('commonChatKit.chatView.deleteMessageTitle'),
          message: buildSingleImMessageDeleteConfirmMessage(canDeleteOthers),
          confirmText: t('commonChatKit.chatView.deleteAction'),
          cancelText: t('commonChatKit.chatView.cancelAction'),
          confirmType: 'danger',
        })
        if (confirmResult !== 'confirm') return
        await softDeleteMessageInStores(m)
        return
      }
    },
    [
      canUserDeleteMessage,
      closeMessageContextMenu,
      snapshotBubbleCopyRanges,
      softDeleteMessageInStores,
    ],
  )

  const onChatMessageListContextMenu = useCallback(
    async (e: MouseEvent) => {
      try {
        if (isMarkdownInlineMediaContextMenuTarget(e.target)) return

        const multi = optionsRef.current.getMessageMultiSelectState?.() ?? null
        if (multi?.active) {
          e.preventDefault()
          const isMobile = Boolean(optionsRef.current.isBelowMd)
          const targets = resolveMultiSelectBatchTargets(multi.selectedIds)
          if (
            shouldOpenDesktopMultiSelectBatchContextMenu({
              multiSelectActive: true,
              isBelowMd: isMobile,
              targetCount: targets.length,
            })
          ) {
            openMultiSelectBatchContextMenuAt(e.clientX, e.clientY, targets, multi.exit)
          }
          return
        }

        const bubbleEl = resolveImMessageBubbleElFromEvent(e) as HTMLElement | null
        if (!bubbleEl) return
        const m = resolveMessageFromBubbleEvent(e)
        if (!m) return
        if (!openMessageContextMenuAt(m, e.clientX, e.clientY, bubbleEl)) {
          return
        }
        e.preventDefault()
      } catch (err) {
        console.warn('[ChatView] onChatMessageListContextMenu', err)
      }
    },
    [
      openMessageContextMenuAt,
      openMultiSelectBatchContextMenuAt,
      resolveMessageFromBubbleEvent,
      resolveMultiSelectBatchTargets,
    ],
  )

  const onChatMessageListLongPress = useCallback(
    (payload: { message: ChatMessage; bubbleEl: HTMLElement }) => {
      const multi = optionsRef.current.getMessageMultiSelectState?.() ?? null
      if (multi?.active) return
      openMessageMobileToolbarAt(payload.message, payload.bubbleEl)
    },
    [openMessageMobileToolbarAt],
  )

  return {
    closeMessageContextMenu,
    onChatMessageListContextMenu,
    onChatMessageListLongPress,
    runMultiSelectBatchAction,
  }
}