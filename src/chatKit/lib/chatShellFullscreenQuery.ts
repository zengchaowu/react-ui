/** 与 `ChatLayout` 一致：新开窗口携带此 query 时隐藏主导航，主区域占满 */
export const CHAT_SHELL_FULLSCREEN_QUERY_KEY = 'fullscreen' as const

/**
 * 是否为独立全屏窗口（`?fullscreen=1|true`，query 值可能是数组）。
 * 对应 Vue `chatKit/lib/openChatRouteWindow` 的同名函数，React 侧不绑定 vue-router 的 `LocationQuery`。
 */
export function chatShellIsStandaloneFullscreenQuery(
  query: Record<string, unknown> | null | undefined,
): boolean {
  const value = query?.[CHAT_SHELL_FULLSCREEN_QUERY_KEY]
  if (Array.isArray(value)) {
    return value.some((item) => item === '1' || item === 'true')
  }
  return value === '1' || value === 'true'
}