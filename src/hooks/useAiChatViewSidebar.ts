import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { readBrowserHostFromGlobalThis } from '@zengchaowu/shared/functions/browser/readBrowserHost'

/** 收起后侧栏归零，工具条浮在主区左上 */
const SIDEBAR_COLLAPSED_SIZE = '0px'
const SIDEBAR_DEFAULT_SIZE = '15rem'

/** 侧栏宽度动画时长（毫秒） */
const SIDEBAR_ANIMATION_MS = 320

/**
 * AI 对话页桌面端侧栏：宽度、收起 / 展开与过渡动画。
 *
 * 动画定时器从宿主快照读取，卸载自动清理。
 */
export function useAiChatViewSidebar() {
  const [panelSize, setPanelSizeState] = useState<string | number>(SIDEBAR_DEFAULT_SIZE)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  /** 仅收起 / 展开时开 width 过渡，避免拖拽改宽被动画拖住 */
  const [sidebarWidthAnimating, setSidebarWidthAnimating] = useState(false)
  /** 收起前宽度，展开时还原 */
  const expandedSidebarSizeRef = useRef<string | number>(SIDEBAR_DEFAULT_SIZE)
  const sidebarAnimTimerRef = useRef<number | null>(null)

  const setPanelSize = useCallback((value: string | number) => {
    setPanelSizeState(value)
  }, [])

  const runSidebarWidthAnimation = useCallback((apply: () => void) => {
    setSidebarWidthAnimating(true)
    apply()
    const host = readBrowserHostFromGlobalThis()
    if (sidebarAnimTimerRef.current != null) {
      host.clearTimeout?.(sidebarAnimTimerRef.current)
    }
    sidebarAnimTimerRef.current =
      host.setTimeout?.(() => {
        setSidebarWidthAnimating(false)
        sidebarAnimTimerRef.current = null
      }, SIDEBAR_ANIMATION_MS) ?? null
  }, [])

  const sidebarFirstMinSize = useMemo(
    () => (sidebarCollapsed ? SIDEBAR_COLLAPSED_SIZE : '13.75rem'),
    [sidebarCollapsed],
  )
  const sidebarFirstMaxSize = useMemo(
    () => (sidebarCollapsed ? SIDEBAR_COLLAPSED_SIZE : '25rem'),
    [sidebarCollapsed],
  )

  const collapseSidebar = useCallback(() => {
    if (sidebarCollapsed) return
    expandedSidebarSizeRef.current = panelSize
    runSidebarWidthAnimation(() => {
      setSidebarCollapsed(true)
      setPanelSize(SIDEBAR_COLLAPSED_SIZE)
    })
  }, [sidebarCollapsed, panelSize, runSidebarWidthAnimation])

  const expandSidebar = useCallback(() => {
    if (!sidebarCollapsed) return
    runSidebarWidthAnimation(() => {
      setSidebarCollapsed(false)
      setPanelSize(expandedSidebarSizeRef.current || SIDEBAR_DEFAULT_SIZE)
    })
  }, [sidebarCollapsed, runSidebarWidthAnimation])

  const sidebarPaneClass = useMemo(() => 'ai-chat-sidebar-pane overflow-hidden', [])

  useEffect(() => {
    return () => {
      if (sidebarAnimTimerRef.current == null) return
      readBrowserHostFromGlobalThis().clearTimeout?.(sidebarAnimTimerRef.current)
      sidebarAnimTimerRef.current = null
    }
  }, [])

  return {
    panelSize,
    setPanelSize,
    sidebarCollapsed,
    sidebarFirstMinSize,
    sidebarFirstMaxSize,
    collapseSidebar,
    expandSidebar,
    sidebarPaneClass,
    /** 侧栏宽度动画进行中（用于宿主挂 Tailwind transition 类） */
    sidebarWidthAnimating,
  }
}