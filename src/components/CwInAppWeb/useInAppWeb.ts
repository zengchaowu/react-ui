import { useSyncExternalStore } from 'react'
import {
  buildInAppWebUrl,
  type InAppWebAuth,
  type InAppWebTheme,
} from '@zengchaowu/shared/functions/iframeAuth/inAppWebAuth'
import { readAppTheme } from '@zengchaowu/shared/functions/browser/appThemeDom'

/** 宿主注入的登录态提供者；返回 null 表示未登录 */
export type InAppWebAuthProvider = () => InAppWebAuth | null

/**
 * 原生容器打开参数：标题与当前生效主题（主题用于首次加载时与被嵌入页对齐）
 */
export type InAppWebNativeOpenOptions = {
  title?: string
  theme?: InAppWebTheme
}

/**
 * 原生容器适配器：移动端由宿主用 Capacitor 插件实现（Android 原生 WebView）。
 * 不存在时组件走跨域 iframe（网页端/桌面端行为不变）。
 */
export type InAppWebNativeAdapter = {
  open: (url: string, auth: InAppWebAuth | null, options?: InAppWebNativeOpenOptions) => void
  close: () => void
  preload?: (
    url: string,
    auth: InAppWebAuth | null,
    options?: InAppWebNativeOpenOptions,
  ) => void
  /** 运行中同步登录态（自动刷新 / 切换账号 / 退出） */
  setAuth?: (auth: InAppWebAuth | null) => void
  /** 运行中同步主题（宿主切换浅/深色时刷新原生 UI 并通知被嵌入页） */
  setTheme?: (theme: InAppWebTheme) => void
  onClosed?: (cb: () => void) => () => void
  onTitleChanged?: (cb: (title: string) => void) => () => void
}

export type InAppWebConfig = {
  /** 是否走应用内容器（原生壳开启；浏览器/桌面保持系统新窗口） */
  enabled: boolean
  getAuth: InAppWebAuthProvider
  /** 生效主题来源；默认读宿主 `html[data-theme]`，与被嵌入页保持一致 */
  getTheme?: () => InAppWebTheme
  /**
   * 登录态变化的响应式信号源：组件在渲染期读取即可（如 `() => authAccessTokenSnapshot`）。
   * 用于自动刷新、切换账号、退出时向容器推送新 token，不触发重载。
   */
  authChangeSource?: () => unknown
  /** 原生容器适配器；存在时不再渲染 iframe */
  native?: InAppWebNativeAdapter
}

const cwInAppWebConfig: InAppWebConfig = {
  enabled: false,
  getAuth: () => null,
}

/** 配置 / 容器的变更订阅：React 组件用它触发重渲染（等价 Vue reactive）。 */
const listeners = new Set<() => void>()
let version = 0

function emitInAppWebChange(): void {
  version += 1
  for (const listener of listeners) listener()
}

function subscribeInAppWeb(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getInAppWebVersion(): number {
  return version
}

/** 组件内订阅容器配置与状态变化（含登录态 / 主题来源）。 */
export function useInAppWebVersion(): number {
  return useSyncExternalStore(subscribeInAppWeb, getInAppWebVersion, getInAppWebVersion)
}

/** 宿主应用启动时调用一次，注入环境与登录态来源 */
export function configureInAppWeb(next: Partial<InAppWebConfig>): void {
  Object.assign(cwInAppWebConfig, next)
  emitInAppWebChange()
}

export function getInAppWebConfig(): InAppWebConfig {
  return cwInAppWebConfig
}

/** 当前登录态快照；宿主/原生容器复用同一份 */
export function getInAppWebAuth(): InAppWebAuth | null {
  const auth = cwInAppWebConfig.getAuth()
  if (!auth?.token) return null
  return {
    token: auth.token,
    refreshToken: auth.refreshToken,
    expiresAt: auth.expiresAt,
  }
}

/** 当前生效主题：优先宿主注入，默认读 `html[data-theme]` */
export function getInAppWebTheme(): InAppWebTheme {
  return cwInAppWebConfig.getTheme?.() ?? readAppTheme()
}

export type CwInAppWebState = {
  visible: boolean
  /** 空串表示从未打开过，容器不渲染 iframe */
  url: string
  title: string
}

/**
 * 单例容器状态：关闭只做滑出动画、不销毁容器，
 * 再次进入直接复用（跳过 DNS/TLS/资源下载/SPA 启动）。
 */
export const cwInAppWebState: CwInAppWebState = {
  visible: false,
  url: '',
  title: '',
}

function patchInAppWebState(next: Partial<CwInAppWebState>): void {
  Object.assign(cwInAppWebState, next)
  emitInAppWebChange()
}

/** 容器内部状态写入口（原生容器事件回灌）；业务侧请用 open/close。 */
export function patchCwInAppWebState(next: Partial<CwInAppWebState>): void {
  patchInAppWebState(next)
}

/** 预热：页面空闲时先加载，用户点击时只剩滑入动画 */
export function preloadInAppWeb(url: string, idleDelayMs = 300): void {
  if (!cwInAppWebConfig.enabled || !url) return
  const run = () => {
    if (!cwInAppWebState.url) patchInAppWebState({ url })
    cwInAppWebConfig.native?.preload?.(url, getInAppWebAuth(), {
      theme: getInAppWebTheme(),
    })
  }
  if (idleDelayMs <= 0) {
    run()
    return
  }
  window.setTimeout(run, idleDelayMs)
}

/** 打开应用内网页：原生容器直接驱动原生 WebView；否则复用常驻 iframe */
export function openInAppWeb(url: string, options?: { title?: string }): void {
  if (!url) return
  if (!cwInAppWebConfig.enabled) {
    // Electron 桌面 / H5：走 window.open。token 与主题放进 URL fragment（不上行、不进 Referer），
    // 被嵌入方靠 bridge 自动登录并跟随主题。Electron 主进程 setWindowOpenHandler 会接管创建 BrowserWindow。
    const auth = getInAppWebAuth()
    const theme = getInAppWebTheme()
    const finalUrl = auth || theme ? buildInAppWebUrl(url, auth, theme) : url
    window.open(finalUrl, '_blank', 'noopener,noreferrer')
    return
  }
  patchInAppWebState({
    title: options?.title ?? '',
    ...(cwInAppWebState.url !== url ? { url } : null),
    visible: true,
  })
  cwInAppWebConfig.native?.open(url, getInAppWebAuth(), {
    title: options?.title,
    theme: getInAppWebTheme(),
  })
}

/** 关闭：滑动退出但保留容器（微信行为：返回列表，页面仍驻留） */
export function closeInAppWeb(): void {
  patchInAppWebState({ visible: false })
  cwInAppWebConfig.native?.close()
}