import { getZcwChatElectronApi } from '@zengchaowu/shared/functions/chat/lib/zcwChatElectronBridge'
import { CHAT_SHELL_FULLSCREEN_QUERY_KEY } from './chatShellFullscreenQuery'

/** Electron 选项目窗口默认尺寸 */
export const PROJECTS_PICKER_WINDOW_SIZE = {
  width: 800,
  height: 600,
  minWidth: 640,
  minHeight: 480,
} as const

/** 应用内路由目标（React 侧不绑定 vue-router 的 `RouteLocationRaw`） */
export interface ChatRouteWindowTarget {
  path: string
  query?: Record<string, string | number | boolean | null | undefined>
  hash?: string
}

export type OpenChatRouteWindowOptions = {
  /** Electron：关闭当前窗口（如选项目窗） */
  closeOpener?: boolean
  /** Electron：新窗口打开后最大化 */
  maximize?: boolean
  /** 由宿主路由把目标解析成 href；缺省按 `path?query#hash` 拼接 */
  resolveHref?: (target: ChatRouteWindowTarget) => string
}

function buildDefaultHref(target: ChatRouteWindowTarget): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(target.query ?? {})) {
    if (value === undefined || value === null || value === '') continue
    params.set(key, String(value))
  }
  const query = params.toString()
  const hash = target.hash ? `#${target.hash.replace(/^#/, '')}` : ''
  return `${target.path}${query ? `?${query}` : ''}${hash}`
}

export async function applyProjectsPickerWindowSize(): Promise<void> {
  const api = getZcwChatElectronApi()
  if (!api?.windowSetSize) return
  await api.windowSetSize({ ...PROJECTS_PICKER_WINDOW_SIZE })
}

/**
 * 在新窗口打开应用内路由（同源、与当前页共享登录态存储）。
 * Electron 下可走主进程开窗（支持关闭当前窗、最大化新窗）；浏览器仍用 `<a target="_blank">`。
 * 对应 Vue `chatKit/lib/openChatRouteWindow`：Vue 的 `router.resolve` 改为 `resolveHref` 注入。
 */
export async function openChatRouteInNewWindow(
  target: ChatRouteWindowTarget,
  options?: OpenChatRouteWindowOptions,
): Promise<void> {
  const withFullscreen: ChatRouteWindowTarget = {
    path: target.path,
    query: { ...target.query, [CHAT_SHELL_FULLSCREEN_QUERY_KEY]: '1' },
    hash: target.hash,
  }
  const href = (options?.resolveHref ?? buildDefaultHref)(withFullscreen)
  const absoluteUrl =
    typeof window !== 'undefined' ? new URL(href, window.location.href).href : href

  const api = getZcwChatElectronApi()
  if (api?.openRouteWindow && (options?.closeOpener || options?.maximize)) {
    const res = await api.openRouteWindow({
      url: absoluteUrl,
      closeOpener: options?.closeOpener === true,
      maximize: options?.maximize !== false,
    })
    if (res?.ok) return
  }

  const el = document.createElement('a')
  el.href = href
  el.target = '_blank'
  el.rel = 'noopener noreferrer'
  document.body.appendChild(el)
  el.click()
  document.body.removeChild(el)
}