import { useCallback, useEffect, useRef } from 'react'
import type { ImConversation } from '@zengchaowu/shared/functions/chat/api/im'
import { closeAdminImDb } from '@zengchaowu/shared/functions/im/adminImDexie/facade'
import { bindChatOpenPeerConversation } from '../../lib/openChatConversationWithPeer'
import { bindChatSelectConversation } from '../../lib/navigateToChatConversation'
import { chatShellHideMobileBottomTabbar } from '../../lib/chatShellState'
import type { SelectConversationAfterImCreateDeps } from '../../lib/selectConversationAfterImCreate'
import {
  selectConversationAfterImCreate,
  selectConversationById,
} from '../../lib/selectConversationAfterImCreate'

export interface UseChatViewPageLifecycleOptions {
  getActiveId: () => string | null
  isBelowMd: boolean
  setMobileChatStack: (stack: 'list' | 'detail') => void
  pinChatMessagesToBottom: () => void
  scheduleScrollMessagesToBottom: (force?: boolean) => void
  updateChatMediaBubbleMaxFromEl: (el: HTMLElement | null) => void
  getMessagesViewport: () => HTMLElement | null
  setupImSocket: () => void
  syncConversationsFromServer: () => Promise<void>
  loadComposerDraftsFromDexie?: () => Promise<void>
  abandonPendingOutboundOnAppExit: () => Promise<void>
  syncChatShellMobileTabbarVisibility: () => void
  teardownMessagesAreaResizeObserver: () => void
  localMediaPreviewUrls: Map<string, string>
  imConversationSelectDeps: SelectConversationAfterImCreateDeps
  getOrCreateConversationWithPeer: (peer: string) => Promise<ImConversation>
}

/**
 * ChatView 页面生命周期：命令式跳转绑定、初始化顺序、窄屏切换、页面隐藏 / 卸载清理。
 * 对应 Vue `useChatViewPageLifecycle`；Vue 的 `onActivated` / `onDeactivated`（KeepAlive）
 * 在 React 没有等价物，宿主切回页面时调用返回的 `resyncOnActivate()` 即可。
 */
export function useChatViewPageLifecycle(opts: UseChatViewPageLifecycleOptions) {
  const optsRef = useRef(opts)
  optsRef.current = opts

  /** 对应 Vue `onActivated`：切回页面时同步壳层状态、重绑 Socket 并贴底 */
  const resyncOnActivate = useCallback(() => {
    const current = optsRef.current
    current.syncChatShellMobileTabbarVisibility()
    current.setupImSocket()
    // 须先于 sync 同步贴底，否则会先绘出 scrollTop=0 再跳动
    if (current.getActiveId()) {
      current.pinChatMessagesToBottom()
      current.scheduleScrollMessagesToBottom(true)
    }
    const afterWork = current.syncConversationsFromServer()
    void afterWork.finally(() => {
      requestAnimationFrame(() => {
        if (!current.getActiveId()) return
        current.pinChatMessagesToBottom()
        const bump = () => current.scheduleScrollMessagesToBottom(true)
        bump()
        requestAnimationFrame(() => {
          bump()
          requestAnimationFrame(bump)
        })
      })
    })
  }, [])

  // 对应 Vue setup 阶段的两处 bind（卸载时解绑）
  useEffect(() => {
    bindChatOpenPeerConversation(async (peer) => {
      const current = optsRef.current
      const conv = await current.getOrCreateConversationWithPeer(peer)
      await selectConversationAfterImCreate(conv, current.imConversationSelectDeps)
    })
    bindChatSelectConversation(async (id) => {
      await selectConversationById(id, optsRef.current.imConversationSelectDeps)
    })
    return () => {
      bindChatOpenPeerConversation(null)
      bindChatSelectConversation(null)
    }
  }, [])

  // Vue 的 watch 非 immediate：首帧不触发
  const isBelowMdMountedRef = useRef(false)
  useEffect(() => {
    if (!isBelowMdMountedRef.current) {
      isBelowMdMountedRef.current = true
      return
    }
    const current = optsRef.current
    requestAnimationFrame(() => {
      current.updateChatMediaBubbleMaxFromEl(current.getMessagesViewport())
    })
    if (opts.isBelowMd) {
      current.setMobileChatStack(current.getActiveId() ? 'detail' : 'list')
    }
  }, [opts.isBelowMd])

  // 对应 Vue onMounted + onUnmounted
  useEffect(() => {
    const current = optsRef.current

    function onPageHide(e: PageTransitionEvent) {
      if (e.persisted) return
      void optsRef.current.abandonPendingOutboundOnAppExit()
    }

    void (async () => {
      // 崩溃后重启时 Dexie 可能仍留 sending；须先于拉会话/消息，避免列表一直转圈
      await current.abandonPendingOutboundOnAppExit()
      await current.loadComposerDraftsFromDexie?.()
      await current.syncConversationsFromServer()
      current.setupImSocket()
      if (typeof window !== 'undefined') {
        window.addEventListener('pagehide', onPageHide)
      }
    })()

    return () => {
      const latest = optsRef.current
      chatShellHideMobileBottomTabbar.value = false
      latest.teardownMessagesAreaResizeObserver()
      if (typeof window !== 'undefined') {
        window.removeEventListener('pagehide', onPageHide)
      }
      for (const u of latest.localMediaPreviewUrls.values()) {
        URL.revokeObjectURL(u)
      }
      latest.localMediaPreviewUrls.clear()
      void latest.abandonPendingOutboundOnAppExit().finally(() => {
        closeAdminImDb()
      })
    }
  }, [])

  return { resyncOnActivate }
}