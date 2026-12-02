import { createContext, createElement, useContext, useMemo, type ReactNode } from 'react'
import { readIsMobileTouchInteraction } from '@zengchaowu/shared/functions/browser/readLayoutViewportSignals'

/**
 * ChatLayout 提供的视口 / 输入方式信号（子路由消费）。
 *
 * - isBelowMd：窄视口布局（PC 拉窄窗口也为 true）— 仅布局/路由，不代表手机
 * - isMobileTouchInteraction：`@zengchaowu/shared` `isMobile`，**不含 isBelowMd**
 * - showDesktopKeyboardShortcuts：是否展示 ⌘K / Ctrl+K 等（仅非移动端；窄屏 PC 仍可显示）
 */
export interface ChatLayoutViewportSignal {
  isBelowMd: boolean
  isMobileTouchInteraction: boolean
}

export const ChatLayoutViewportContext = createContext<ChatLayoutViewportSignal | null>(null)

export interface ChatLayoutViewportProviderProps {
  isBelowMd?: boolean
  isMobileTouchInteraction?: boolean
  children?: ReactNode
}

/** 等价 Vue `provide(CHAT_LAYOUT_*)`；未包裹时回落到与 Vue `inject` 默认值一致的值 */
export function ChatLayoutViewportProvider({
  isBelowMd = false,
  isMobileTouchInteraction,
  children,
}: ChatLayoutViewportProviderProps) {
  const fallbackMobileTouch = useMemo(() => readIsMobileTouchInteraction(), [])
  const value = useMemo<ChatLayoutViewportSignal>(
    () => ({
      isBelowMd,
      isMobileTouchInteraction: isMobileTouchInteraction ?? fallbackMobileTouch,
    }),
    [isBelowMd, isMobileTouchInteraction, fallbackMobileTouch],
  )
  return createElement(ChatLayoutViewportContext.Provider, { value }, children)
}

export function useChatLayoutViewport() {
  const injected = useContext(ChatLayoutViewportContext)
  /** 与 Vue `inject(KEY, default)` 一致：未提供时读一次当前环境 */
  const fallback = useMemo<ChatLayoutViewportSignal>(
    () => ({ isBelowMd: false, isMobileTouchInteraction: readIsMobileTouchInteraction() }),
    [],
  )
  const signals = injected ?? fallback

  return {
    isBelowMd: signals.isBelowMd,
    isMobileTouchInteraction: signals.isMobileTouchInteraction,
    showDesktopKeyboardShortcuts: !signals.isMobileTouchInteraction,
  }
}

export type ChatLayoutViewport = {
  isBelowMd: boolean
  isMobileTouchInteraction: boolean
  showDesktopKeyboardShortcuts: boolean
}