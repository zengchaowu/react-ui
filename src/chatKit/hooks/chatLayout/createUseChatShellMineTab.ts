import { useCallback, useMemo, useRef } from 'react'
import { getAuthAvatarUrlFromToken } from '@zengchaowu/shared/functions/auth/jwtSub'
import { authAccessTokenSnapshot } from '@zengchaowu/shared/functions/auth/browserAuthSingleton'
import { getUseMock } from '@zengchaowu/shared/functions/browser/getUseMock'
import {
  findShellDesktopFooterTab,
  isShellMineTab,
  type ChatShellTabConfig,
} from '@zengchaowu/shared/functions/shell/shellTabConfig'
import {
  resolveShellMineAvatarLoading,
  resolveShellMineAvatarSrc,
  resolveShellMineAvatarText,
  resolveShellMineConnDotState,
  resolveShellMineConnDotTitle,
  type ShellMineConnDotState,
  type ShellMineProfileSnapshot,
} from '@zengchaowu/shared/functions/shell/shellMineTabDisplay'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../constants/chatDefaultAvatar'

/** 「我的」Tab 计算所需的壳层 Tab 上下文 */
export interface ChatShellMineTabOptions {
  runtimeTabs: ChatShellTabConfig[]
  activeTabKey: string
  navigateToTabKey: (key: string) => void
  /** 当前登录用户（替代 Vue `adminCurrentUser`） */
  getCurrentUser: () => ShellMineProfileSnapshot | null
  /** 用户资料是否加载中（替代 Vue `adminCurrentUserLoading`） */
  isCurrentUserLoading: () => boolean
  /** IM 网关连接态（替代 Vue `imGatewaySocketConnected` / `imGatewaySocketConnecting`） */
  getImGatewaySocketState?: () => { connected: boolean; connecting: boolean }
}

/** {@link createUseChatShellMineTab} 的依赖注入项 */
export interface ChatShellMineTabDeps {
  /** 站点登录引导（未登录点击「我的」时调用） */
  promptPhoneLogin: () => Promise<boolean>
}

export interface ChatShellMineTabbarIconProps {
  mineAvatarSrc: string
  mineAvatarText: string
  mineAvatarFallbackSrc: string
  mineAvatarLoading: boolean
  connDotState: ShellMineConnDotState
  connDotTitle: string
}

export interface ChatShellNavMineFooterProps {
  active: boolean
  avatarSrc: string
  avatarText: string
  avatarFallbackSrc: string
  loading: boolean
  connDotState: ShellMineConnDotState
  connDotTitle: string
}

/**
 * 「我的」Tab 专用：侧栏底栏头像、IM 连接角标、移动端图标属性。
 * 与 Tab 导航解耦，避免在通用 Tab 逻辑里写 key 分支。
 *
 * 对应 Vue `createUseChatShellMineTab`：Vue 的 `computed` / 全局 ref
 * （`adminCurrentUser` / `imGatewaySocket*`）改为 `useMemo` + 宿主注入的 getter。
 */
export function createUseChatShellMineTab(deps: ChatShellMineTabDeps) {
  return function useChatShellMineTab(options: ChatShellMineTabOptions) {
    const optionsRef = useRef(options)
    optionsRef.current = options
    const depsRef = useRef(deps)
    depsRef.current = deps

    const desktopFooterTab = useMemo(
      () => findShellDesktopFooterTab(options.runtimeTabs),
      [options.runtimeTabs],
    )
    const showNavMineFooter = desktopFooterTab != null
    const shellNavMineActive =
      desktopFooterTab != null && options.activeTabKey === desktopFooterTab.key

    const onShellNavMineClick = useCallback(() => {
      if (!authAccessTokenSnapshot.value) {
        void depsRef.current.promptPhoneLogin()
        return
      }
      const tab = findShellDesktopFooterTab(optionsRef.current.runtimeTabs)
      if (tab) optionsRef.current.navigateToTabKey(tab.key)
    }, [])

    const hasToken = !!authAccessTokenSnapshot.value
    const user = options.getCurrentUser()
    const userLoading = options.isCurrentUserLoading()

    const avatarSrc = resolveShellMineAvatarSrc(
      user?.avatar,
      getAuthAvatarUrlFromToken(),
      CHAT_DEFAULT_AVATAR_SRC,
    )
    const avatarText = resolveShellMineAvatarText(user, userLoading)
    const avatarFallbackSrc = CHAT_DEFAULT_AVATAR_SRC
    const avatarLoading = resolveShellMineAvatarLoading(hasToken, userLoading, user)

    const socketState = options.getImGatewaySocketState?.() ?? {
      connected: false,
      connecting: false,
    }
    const connDotOptions = {
      useMock: getUseMock(),
      hasToken,
      connected: socketState.connected,
      connecting: socketState.connecting,
    }
    const connDotState = resolveShellMineConnDotState(connDotOptions)
    const connDotTitle = resolveShellMineConnDotTitle(connDotOptions)

    const mineTabbarIconProps: ChatShellMineTabbarIconProps = {
      mineAvatarSrc: avatarSrc,
      mineAvatarText: avatarText,
      mineAvatarFallbackSrc: avatarFallbackSrc,
      mineAvatarLoading: avatarLoading,
      connDotState,
      connDotTitle,
    }

    const navMineFooterProps: ChatShellNavMineFooterProps = {
      active: shellNavMineActive,
      avatarSrc,
      avatarText,
      avatarFallbackSrc,
      loading: avatarLoading,
      connDotState,
      connDotTitle,
    }

    return {
      desktopFooterTab,
      showNavMineFooter,
      shellNavMineActive,
      onShellNavMineClick,
      mineTabbarIconProps,
      navMineFooterProps,
      isMineTabItem: isShellMineTab,
    }
  }
}