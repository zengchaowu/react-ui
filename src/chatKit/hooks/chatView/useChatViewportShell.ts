import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { ChatMessage } from '@zengchaowu/shared/types/im-chat'
import type { CwChatMessageListHandle } from '../../../components/CwChatMessageList/CwChatMessageList'
import type { CwChatMessageComposerHandle } from '../../../components/CwChatMessageComposer'
import type { CwImMentionProfileClickPayload } from '../../../components/CwChatMessageCell/mentionProfile.types'
import { openImPeerProfileDialog } from '../../lib/openImPeerProfileDialog'
import { useChatMessagesPanelScroll } from '../../../hooks/useChatMessagesPanelScroll'
import { useChatMediaBubbleResize } from './useChatMediaBubbleResize'

/** 消息列组件对外暴露的实例形状（`CwChatMessageColumnHandle` 满足该形状） */
export interface ChatViewColumnExposed {
  messageListRef?: unknown
  messageComposerRef?: unknown
}

export interface UseChatViewportShellOptions {
  isBelowMd: boolean
}

function unwrapRef(value: unknown): unknown {
  if (value != null && typeof value === 'object' && 'current' in (value as object)) {
    return (value as { current?: unknown }).current
  }
  return value
}

/** 穿透 Column / ListArea 多层 ref，拿到 `CwChatMessageList` 句柄 */
function resolveExposedMessageList(raw: unknown): CwChatMessageListHandle | null {
  if (raw == null) return null
  let cur: unknown = unwrapRef(raw)
  for (let i = 0; i < 2 && cur != null; i++) {
    const candidate = cur as CwChatMessageListHandle
    if (typeof candidate.getViewport === 'function') {
      return candidate
    }
    cur = unwrapRef(cur)
  }
  return null
}

export interface ChatViewportShellColumnSyncOptions {
  getActiveId: () => string | null
  msgLoading: boolean
  getMessages: () => ChatMessage[]
}

/**
 * 消息视口壳：列 ref 解析、贴底滚动、媒体气泡尺寸、资料弹层入口。
 * 对应 Vue `useChatViewportShell`；Vue 的 `watch` 改为显式 `setupMessageColumnRefsSync`
 * + 窄屏切换 effect（React 没有模板 ref 的 watch）。
 */
export function useChatViewportShell(options: UseChatViewportShellOptions) {
  const { isBelowMd } = options

  const [conversationPanelSize, setConversationPanelSize] = useState('18.125rem')
  const chatMessageListRef = useRef<CwChatMessageListHandle | null>(null)
  const {
    getViewport: getMessagesViewport,
    syncAtBottomFromUserScroll: syncChatMessagesAtBottomFromUserScroll,
    scheduleScrollToBottom: scheduleScrollMessagesToBottom,
    pinToBottom: pinChatMessagesToBottom,
  } = useChatMessagesPanelScroll(chatMessageListRef)

  const onMessagesViewportScroll = useCallback(() => {
    syncChatMessagesAtBottomFromUserScroll()
  }, [syncChatMessagesAtBottomFromUserScroll])

  const {
    chatMediaBubbleMaxSide,
    updateChatMediaBubbleMaxFromEl,
    teardownMessagesAreaResizeObserver,
    setupMessagesAreaResizeObserver,
  } = useChatMediaBubbleResize({
    isBelowMd,
    getMessagesViewport,
    attachKey: chatMessageListRef,
  })

  const conversationListPanelRef = useRef<ChatViewColumnExposed | null>(null)
  const desktopMessageColumnRef = useRef<ChatViewColumnExposed | null>(null)
  const mobileMessageColumnRef = useRef<ChatViewColumnExposed | null>(null)

  const mobileMessageInputRef = useRef<CwChatMessageComposerHandle | null>(null)
  const desktopMessageInputRef = useRef<CwChatMessageComposerHandle | null>(null)

  const openPeerProfileDialog = useCallback((m: ChatMessage) => {
    const peerUserId = m.sender?.id?.trim()
    if (!peerUserId) return
    openImPeerProfileDialog({
      peerUserId,
      seedName: m.sender.name,
      seedAvatar: m.sender.avatar,
    })
  }, [])

  const openMentionProfileDialog = useCallback((payload: CwImMentionProfileClickPayload) => {
    const peerUserId = payload.userId?.trim()
    if (!peerUserId) return
    openImPeerProfileDialog({
      peerUserId,
      seedName: payload.label,
      seedAvatar: payload.avatar,
    })
  }, [])

  const syncColumnRefs = useCallback(() => {
    const col = isBelowMd
      ? mobileMessageColumnRef.current
      : desktopMessageColumnRef.current
    chatMessageListRef.current = resolveExposedMessageList(col?.messageListRef)
    const composer = unwrapRef(col?.messageComposerRef) as CwChatMessageComposerHandle | null
    if (isBelowMd) {
      mobileMessageInputRef.current = composer
      desktopMessageInputRef.current = null
    } else {
      desktopMessageInputRef.current = composer
      mobileMessageInputRef.current = null
    }
  }, [isBelowMd])

  const columnSyncOptsRef = useRef<ChatViewportShellColumnSyncOptions | null>(null)

  /** 对应 Vue `setupMessageColumnRefsSync`：登记依赖并立即同步一次列 ref */
  const setupMessageColumnRefsSync = useCallback(
    (opts: ChatViewportShellColumnSyncOptions) => {
      columnSyncOptsRef.current = opts
      syncColumnRefs()
      const activeId = opts.getActiveId()
      if (!activeId || opts.msgLoading || opts.getMessages().length === 0) return
      if (!chatMessageListRef.current) return
      scheduleScrollMessagesToBottom(true)
      requestAnimationFrame(() => {
        scheduleScrollMessagesToBottom(true)
      })
    },
    [scheduleScrollMessagesToBottom, syncColumnRefs],
  )

  // 窄屏切换后列 ref 指向另一侧实例，需重新解析并贴底
  const narrowMountedRef = useRef(false)
  useEffect(() => {
    if (!narrowMountedRef.current) {
      narrowMountedRef.current = true
      return
    }
    const opts = columnSyncOptsRef.current
    if (!opts) return
    setupMessageColumnRefsSync(opts)
  }, [isBelowMd, setupMessageColumnRefsSync])

  return {
    conversationPanelSize,
    setConversationPanelSize,
    chatMessageListRef,
    getMessagesViewport,
    scheduleScrollMessagesToBottom,
    pinChatMessagesToBottom,
    onMessagesViewportScroll,
    chatMediaBubbleMaxSide,
    updateChatMediaBubbleMaxFromEl,
    teardownMessagesAreaResizeObserver,
    setupMessagesAreaResizeObserver,
    conversationListPanelRef,
    desktopMessageColumnRef,
    mobileMessageColumnRef,
    openPeerProfileDialog,
    openMentionProfileDialog,
    mobileMessageInputRef,
    desktopMessageInputRef,
    setupMessageColumnRefsSync,
  }
}

/** 消息列 ref 的类型别名（宿主给 `ref` 时使用） */
export type ChatViewMessageColumnRef = RefObject<ChatViewColumnExposed | null>

/** `useChatViewportShell` 的返回类型（对齐 vue-ui 的同名导出） */
export type ChatViewportShell = ReturnType<typeof useChatViewportShell>