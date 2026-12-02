import { useEffect, useRef } from 'react'
import { getAuthToken, onAuthTokensChanged } from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import { isElectron } from '@zengchaowu/shared/functions/browser/isElectron'
import { getUseMock } from '@zengchaowu/shared/functions/browser/getUseMock'
import { resolveChatShellVisibility } from '@zengchaowu/shared/functions/shell/resolveChatShellVisibility'
import { isShellTabHideTabbar } from '@zengchaowu/shared/functions/shell/shellTabConfig'
import type { ChatShellTabConfig } from '@zengchaowu/shared/functions/shell/shellTabConfig'
import {
  resolveAppChromeState,
  syncAppChromeState,
} from '@zengchaowu/shared/functions/browser/appSafeAreaFacade'
import { useAppLayoutViewport } from '../../../hooks/useAppLayoutViewport'
import {
  syncDesktopToolManifestIfNeeded,
  type DesktopToolManifest,
} from '../../lib/desktopToolManifestSync'
import { warmDownloadDirectoryCache } from '../../lib/download'
import { chatShellIsStandaloneFullscreenQuery } from '../../lib/chatShellFullscreenQuery'
import {
  useChatShellHideMobileBottomTabbar,
  useChatShellImmersiveMode,
} from '../../lib/chatShellState'
import type { ImCallSocketLike } from '../imCall/imCallRuntimeConfig'
import { useChatAppearanceMode } from '../useChatAppearanceMode'
import { useChatRootFontSize } from './useChatRootFontSize'
import { useChatShellTabNavigation } from './useChatShellTabNavigation'
import {
  createUseChatShellMineTab,
  type ChatShellNavMineFooterProps,
} from './createUseChatShellMineTab'

/** {@link createUseChatLayoutShell} 的依赖注入项 */
export interface ChatLayoutShellDeps {
  /** 站点 page-config displays 读取 */
  fetchDisplays: () => Promise<unknown>
  /** 站点桌面工具清单请求 */
  fetchDesktopToolManifest: () => Promise<DesktopToolManifest>
  /** 站点 Electron 应用更新（含更新浮层状态） */
  useElectronAppUpdate: () => void
  /** 站点 Electron 托盘未读角标 */
  useElectronTrayUnreadBadge: () => void
  /** 站点登录引导（未登录点击「我的」时调用） */
  promptPhoneLogin: () => Promise<boolean>
  /** 刷新当前登录用户（替代 Vue `refreshAdminCurrentUser`） */
  refreshCurrentUser: () => void | Promise<unknown>
  /** 确保 IM 网关 Socket 建连（替代 Vue `ensureImGatewaySocketConnection`） */
  ensureSocketConnection: () => ImCallSocketLike | null
  /** 断开 IM 网关 Socket（替代 Vue `teardownImGatewaySocket`） */
  teardownSocket: () => void
}

export interface UseChatLayoutShellOptions {
  /** 当前路由 query（替代 Vue `route.query`）；缺省读 `window.location.search` */
  routeQuery?: Record<string, unknown>
  /** 当前路由名（替代 Vue `route.name`） */
  routeName?: string | null
  /** 当前路由 path（替代 Vue `route.path`） */
  routePath?: string
  /** 是否命中 chat 消息页路由（替代 Vue `route.matched.some((r) => r.name === 'chat')`） */
  isChatMessagesRoute?: boolean
  /** 路由 meta.immersiveTop（替代 Vue `route.matched.some((r) => r.meta?.immersiveTop === true)`） */
  routeImmersiveTop?: boolean
  /** Tab 跳转（等价 Vue `router.push`） */
  navigate?: (target: { path: string } | { name: string; query?: Record<string, string> }) => void
  /** 当前登录用户（替代 Vue `adminCurrentUser`，供「我的」Tab 头像） */
  getCurrentUser?: () => { name?: string | null; phone?: string | null; avatar?: string | null; wechat_nickname?: string | null } | null
  /** 用户资料是否加载中（替代 Vue `adminCurrentUserLoading`） */
  isCurrentUserLoading?: () => boolean
  /** IM 网关连接态（替代 Vue `imGatewaySocketConnected` / `Connecting`） */
  getImGatewaySocketState?: () => { connected: boolean; connecting: boolean }
}

function readBrowserQuery(): Record<string, string> {
  if (typeof window === 'undefined') return {}
  const query: Record<string, string> = {}
  new URLSearchParams(window.location.search).forEach((value, key) => {
    query[key] = value
  })
  return query
}

/**
 * 壳层总编排：外观 / 根字号 / 视口信号 / Tab 导航 / 「我的」Tab / chrome 状态同步 / IM Socket 生命周期。
 * 站点差异（page-config、桌面工具清单、Electron 能力、登录引导）通过 deps 注入。
 *
 * 对应 Vue `createUseChatLayoutShell`：
 * - `useRoute()` → `options.routeQuery` / `routeName` / `routePath` / `isChatMessagesRoute` / `routeImmersiveTop`
 * - `provide(CHAT_LAYOUT_*)` → 宿主用 `ChatLayoutViewportProvider` 包裹
 * - `watch(authAccessTokenSnapshot)` → `onAuthTokensChanged`
 * - `watchEffect` 同步 chrome 状态 → `useEffect`
 */
export function createUseChatLayoutShell(deps: ChatLayoutShellDeps) {
  const useChatShellMineTab = createUseChatShellMineTab({
    promptPhoneLogin: deps.promptPhoneLogin,
  })

  return function useChatLayoutShell(options: UseChatLayoutShellOptions = {}) {
    const depsRef = useRef(deps)
    depsRef.current = deps

    useChatAppearanceMode()
    useChatRootFontSize()

    const viewport = useAppLayoutViewport()
    const isBelowMd = viewport.isBelowMd
    const isMobileTouchInteraction = viewport.isMobileTouchInteraction

    const isElectronChat = isElectron({
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    })

    /** UA 判定结果在渲染间稳定，条件调用不会改变 hook 顺序 */
    if (isElectronChat) {
      deps.useElectronAppUpdate()
      deps.useElectronTrayUnreadBadge()
    }

    useEffect(() => {
      if (!isElectronChat) return
      void warmDownloadDirectoryCache()
    }, [isElectronChat])

    const routeQuery = options.routeQuery ?? readBrowserQuery()
    const routeName = options.routeName ?? null
    const routePath = options.routePath ?? ''

    const immersiveMode = useChatShellImmersiveMode()
    const hideMobileBottomTabbar = useChatShellHideMobileBottomTabbar()

    const tabs = useChatShellTabNavigation({
      isElectron: isElectronChat,
      fetchDisplays: deps.fetchDisplays,
      route: { name: routeName, path: routePath, query: routeQuery },
      navigate: options.navigate,
    })

    const mine = useChatShellMineTab({
      runtimeTabs: tabs.runtimeTabs,
      activeTabKey: tabs.activeTabKey,
      navigateToTabKey: tabs.navigateToTabKey,
      getCurrentUser: options.getCurrentUser ?? (() => null),
      isCurrentUserLoading: options.isCurrentUserLoading ?? (() => false),
      getImGatewaySocketState: options.getImGatewaySocketState,
    })

    /** 登录态变化：刷新用户、重建 IM Socket、桌面端同步工具清单（等价 Vue 两个 watch） */
    useEffect(() => {
      const run = (token: string | null) => {
        void depsRef.current.refreshCurrentUser()
        if (!getUseMock()) {
          depsRef.current.teardownSocket()
          if (token) depsRef.current.ensureSocketConnection()
        }
        if (isElectronChat && token) {
          void syncDesktopToolManifestIfNeeded({
            fetchManifest: depsRef.current.fetchDesktopToolManifest,
          })
        }
      }
      run(getAuthToken())
      return onAuthTokensChanged(() => run(getAuthToken()))
    }, [isElectronChat])

    useEffect(() => {
      return () => {
        depsRef.current.teardownSocket()
      }
    }, [])

    const isChatShellStandaloneFullscreen = chatShellIsStandaloneFullscreenQuery(routeQuery)

    const chatShellVisibility = resolveChatShellVisibility({
      standaloneFullscreen: isChatShellStandaloneFullscreen,
      immersiveMode,
      hideTabbar: isShellTabHideTabbar(tabs.runtimeTabs, tabs.activeTabKey),
      belowMd: isBelowMd,
      hideMobileBottomTabbar,
    })

    const showChatShellNav = chatShellVisibility.showChatShellNav
    /** 窄视口底栏（PC 拉窄窗口也会出现，与触屏主输入无关） */
    const showMobileBottomTabbar = chatShellVisibility.showMobileBottomTabbar

    const routeImmersiveTop = options.routeImmersiveTop === true
    const isChatMessagesRoute = options.isChatMessagesRoute === true

    useEffect(() => {
      syncAppChromeState(
        resolveAppChromeState({
          standaloneFullscreen: isChatShellStandaloneFullscreen,
          showMobileBottomTabbar,
          mobileImmersivePage: isBelowMd && hideMobileBottomTabbar,
          mobileTabWithPageNavTop: isBelowMd && showMobileBottomTabbar && isChatMessagesRoute,
          routeImmersiveTop: immersiveMode || routeImmersiveTop,
        }),
      )
    }, [
      isChatShellStandaloneFullscreen,
      showMobileBottomTabbar,
      isBelowMd,
      hideMobileBottomTabbar,
      isChatMessagesRoute,
      immersiveMode,
      routeImmersiveTop,
    ])

    const showNavMineFooter = mine.showNavMineFooter && showChatShellNav

    /** 宽屏侧栏可见时的触屏设备：主导航 tooltip 改为长按，避免轻点先跳转 */
    const navTooltipTouchLongPress = isMobileTouchInteraction

    const navMineFooterProps: ChatShellNavMineFooterProps & {
      tooltipTouchLongPress: boolean
    } = {
      ...mine.navMineFooterProps,
      tooltipTouchLongPress: navTooltipTouchLongPress,
    }

    return {
      pageConfigReady: tabs.ready,
      pageConfigLoadError: tabs.loadError,
      isBelowMd,
      isElectronChat,
      chatShellNavTabbarItems: tabs.navTabbarItems,
      mobileChatTabbarItems: tabs.mobileTabbarItems,
      chatTabbarKey: tabs.activeTabKey,
      onChatTabbarChange: tabs.onTabbarChange,
      mineTabbarIconProps: mine.mineTabbarIconProps,
      navTooltipTouchLongPress,
      navMineFooterProps,
      showNavMineFooter,
      onShellNavMineClick: mine.onShellNavMineClick,
      isMineTabItem: mine.isMineTabItem,
      isChatShellStandaloneFullscreen,
      showChatShellNav,
      showMobileBottomTabbar,
      shellTabs: tabs.shellTabs,
      runtimeShellTabs: tabs.runtimeTabs as ChatShellTabConfig[],
      navigateToTabKey: tabs.navigateToTabKey,
      reloadShellTabs: tabs.reloadShellTabs,
    }
  }
}