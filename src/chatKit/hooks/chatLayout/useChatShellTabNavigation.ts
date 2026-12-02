import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  buildShellMobileTabbarItems,
  buildShellNavTabbarItems,
  ShellTabsConfigError,
  filterShellTabsForRuntime,
  parseShellTabsFromDisplays,
  resolveActiveShellTabKey,
  resolveShellTabRouteTarget,
  type ChatShellTabConfig,
  type ChatShellTabbarItem,
  type ShellTabRouteTarget,
} from '@zengchaowu/shared/functions/shell/shellTabConfig'
import { translateCwText } from '../../../i18n'
import '../../../i18n/domains/commonChatShell'

/** 当前路由快照（React 无 vue-router，由宿主传入） */
export interface ChatShellTabRouteState {
  name?: string | null
  path: string
  query?: Record<string, unknown>
}

export interface UseChatShellTabNavigationOptions {
  isElectron: boolean
  /** 站点注入：读取 page-config 的 displays 字段 */
  fetchDisplays: () => Promise<unknown>
  /** 当前路由；不传时读取 `window.location` */
  route?: ChatShellTabRouteState
  /** Tab 跳转（等价 Vue `router.push`）；不传时内部 / 外链跳转不执行 */
  navigate?: (target: ShellTabRouteTarget) => void
}

function readBrowserRouteState(): ChatShellTabRouteState {
  if (typeof window === 'undefined') return { path: '/', query: {} }
  const query: Record<string, string> = {}
  new URLSearchParams(window.location.search).forEach((value, key) => {
    query[key] = value
  })
  return { path: window.location.pathname, query }
}

function readShellNavigationContext() {
  if (typeof window === 'undefined') {
    return { hostname: '127.0.0.1', protocol: 'http:' as const }
  }
  return {
    hostname: window.location.hostname,
    protocol: window.location.protocol,
  }
}

/**
 * 壳层 Tab：page-config 驱动；内部 path 走宿主路由，外链 / `${host}` 模板走嵌入页。
 * 对应 Vue `useChatShellTabNavigation`：
 * - `useRoute()` → `options.route`（缺省读 `window.location`）
 * - `useRouter().push()` → `options.navigate`
 * - Vue `provide(CHAT_SHELL_TABS_KEY)` → React 侧由宿主用 `ChatShellTabsProvider` 包裹
 */
export function useChatShellTabNavigation(options: UseChatShellTabNavigationOptions) {
  const [ready, setReady] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [shellTabs, setShellTabs] = useState<ChatShellTabConfig[]>([])

  const { fetchDisplays, isElectron } = options

  const runtimeTabs = useMemo(
    () => filterShellTabsForRuntime(shellTabs, { isElectron }),
    [shellTabs, isElectron],
  )

  const navTabbarItems = useMemo<ChatShellTabbarItem[]>(
    () => buildShellNavTabbarItems(runtimeTabs),
    [runtimeTabs],
  )
  const mobileTabbarItems = useMemo<ChatShellTabbarItem[]>(
    () => buildShellMobileTabbarItems(runtimeTabs),
    [runtimeTabs],
  )

  const loadShellTabs = useCallback(async () => {
    setLoadError(null)
    setReady(false)
    try {
      setShellTabs(parseShellTabsFromDisplays(await fetchDisplays()))
      setReady(true)
    } catch (e) {
      const message =
        e instanceof ShellTabsConfigError
          ? e.message
          : e instanceof Error
            ? e.message
            : translateCwText('commonChatShell.chatLayout.pageConfigLoadFailed')
      setLoadError(message)
      console.error('[chat] 壳层 Tab 配置加载失败', e)
    }
  }, [fetchDisplays])

  useEffect(() => {
    void loadShellTabs()
  }, [loadShellTabs])

  const route = options.route ?? readBrowserRouteState()
  const routeName = route.name ?? null
  const routePath = route.path ?? ''
  const routeQueryKey = useMemo(
    () => JSON.stringify(route.query ?? {}),
    [route],
  )
  const activeTabKey = useMemo(
    () =>
      resolveActiveShellTabKey(runtimeTabs, {
        name: routeName,
        path: routePath,
        query: route.query ?? {},
      }),
    // route 通常是宿主每次渲染新建的对象，故按字段依赖
    [routeName, routePath, routeQueryKey, runtimeTabs],
  )

  const navigateToTabKey = useCallback(
    (key: string) => {
      const tab = runtimeTabs.find((t) => t.key === key)
      if (!tab) return
      const target = resolveShellTabRouteTarget(tab, readShellNavigationContext())
      if (target) options.navigate?.(target)
    },
    [runtimeTabs, options],
  )

  const onTabbarChange = useCallback(
    (key: string) => {
      navigateToTabKey(key)
    },
    [navigateToTabKey],
  )

  return {
    ready,
    loadError,
    shellTabs,
    runtimeTabs,
    navTabbarItems,
    mobileTabbarItems,
    activeTabKey,
    navigateToTabKey,
    onTabbarChange,
    reloadShellTabs: loadShellTabs,
  }
}