import { useCallback, useEffect, useRef, useState } from 'react'
import { chatNavBackIconName } from '@zengchaowu/shared/constants/chat/chatNavIcons'
import {
  setChatShellHideMobileBottomTabbar,
} from '../../lib/chatShellState'
import { useChatLayoutViewport } from '../chatLayout/useChatLayoutViewport'

/** 窄屏消息区内层：消息列表 ↔ 会话设置 */
export type ChatMobileMessagePane = 'messages' | 'manage'

/**
 * IM ChatView 窄视口壳层（isBelowMd：max-width 767px，含 PC 拉窄窗口，不等于触屏手机）。
 * 对应 Vue `useChatViewMobileShell`；React 侧返回普通值 + setter，不含 Ref。
 */
export function useChatViewMobileShell() {
  const { isBelowMd } = useChatLayoutViewport()

  /** 窄视口：先会话列表，点会话进入详情；返回列表由路由 history + 宿主返回处理协同 */
  const [mobileChatStack, setMobileChatStack] = useState<'list' | 'detail'>('list')

  /** 窄视口会话详情内：消息区 ↔ 会话设置（嵌套 CwStack） */
  const [mobileMessagePane, setMobileMessagePane] = useState<ChatMobileMessagePane>('messages')

  const mobileMessageStackLayer = mobileMessagePane === 'manage' ? 'detail' : 'list'

  /** 窄视口进入会话详情（消息区）时隐藏 ChatLayout 底部 Tabbar */
  const syncChatShellMobileTabbarVisibility = useCallback(() => {
    setChatShellHideMobileBottomTabbar(isBelowMd && mobileChatStack === 'detail')
  }, [isBelowMd, mobileChatStack])

  // 等价 Vue `watch([isBelowMd, mobileChatStack], sync, { immediate: true })`
  useEffect(() => {
    syncChatShellMobileTabbarVisibility()
  }, [syncChatShellMobileTabbarVisibility])

  /**
   * 等价 Vue `onDeactivated`：Keep-alive 切到其他 Tab 时释放底栏遮挡，
   * 回到会话详情时宿主再调用 `syncChatShellMobileTabbarVisibility()` 恢复隐藏。
   */
  const releaseMobileTabbarForHiddenShell = useCallback(() => {
    if (isBelowMd) setChatShellHideMobileBottomTabbar(false)
  }, [isBelowMd])

  const isBelowMdRef = useRef(isBelowMd)
  isBelowMdRef.current = isBelowMd

  // 卸载时释放，避免壳层残留「隐藏底栏」状态（React 无 keep-alive，切 Tab 通常是卸载）
  useEffect(
    () => () => {
      if (isBelowMdRef.current) setChatShellHideMobileBottomTabbar(false)
    },
    [],
  )

  return {
    isBelowMd,
    mobileChatStack,
    setMobileChatStack,
    mobileMessagePane,
    setMobileMessagePane,
    mobileMessageStackLayer,
    iconChevronLeft: chatNavBackIconName,
    syncChatShellMobileTabbarVisibility,
    releaseMobileTabbarForHiddenShell,
  }
}