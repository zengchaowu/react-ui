import { buildObservabilityRuntimeContext } from '@zengchaowu/shared/functions/chat/lib/observability/context'
import { exposeObservabilityDebugBridge } from '@zengchaowu/shared/functions/chat/lib/observability/ringBuffer'
import {
  addObservabilityBreadcrumb,
  captureObservabilityException,
  syncObservabilityUserContext,
} from './report'
import { isBenignObservabilityError } from '@zengchaowu/shared/functions/observability/isBenignObservabilityError'
import { initSentryForChatApp } from './sentry'

let globalHandlersInstalled = false

function installWindowErrorHandlers(): void {
  if (globalHandlersInstalled || typeof window === 'undefined') return
  globalHandlersInstalled = true

  window.addEventListener('error', (event) => {
    if (isBenignObservabilityError(event.error ?? event.message)) {
      event.preventDefault()
      return
    }
    const err = event.error ?? new Error(event.message || 'window.error')
    captureObservabilityException(err, {
      source: 'window.error',
      filename: event.filename,
      lineno: event.lineno,
      colno: event.colno,
    }, 'unhandled')
  })

  window.addEventListener('unhandledrejection', (event) => {
    captureObservabilityException(event.reason, {
      source: 'unhandledrejection',
    }, 'unhandled')
  })

  window.addEventListener('online', () => {
    addObservabilityBreadcrumb('app', 'network:online')
  })
  window.addEventListener('offline', () => {
    addObservabilityBreadcrumb('app', 'network:offline', undefined, 'warning')
  })
}

/** 应用启动最早调用：注册 window 级监听与调试桥（须先于 configure 之后） */
export function initChatObservability(): void {
  if (typeof window === 'undefined') return
  installWindowErrorHandlers()
  exposeObservabilityDebugBridge()
  const ctx = buildObservabilityRuntimeContext()
  addObservabilityBreadcrumb('app', 'observability:init', {
    version: ctx.appVersion,
    shell: ctx.isElectron
      ? 'electron'
      : ctx.isNativeShell
        ? 'native'
        : ctx.isQiankun
          ? 'qiankun'
          : 'web',
  })
  syncObservabilityUserContext()
}

/**
 * 对应 Vue 版 `installObservabilityOnVueApp(app)`：React 没有 `app.config.errorHandler`，
 * 这里只做 Sentry 初始化与用户上下文同步；组件树内的渲染错误由 ErrorBoundary 调
 * `captureObservabilityException(err, { source: 'react.errorBoundary' }, 'react')` 上报。
 *
 * TODO(infra): React ErrorBoundary（对应 Vue `app.config.errorHandler` /
 * `wrapCreateAppForObservability`）尚未移植，待组件层补齐后在本文件接入。
 */
export function installObservabilityOnReactApp(): void {
  initSentryForChatApp()
  syncObservabilityUserContext()
}

/** 与 Vue `App` 同形的最小接口：只关心 `config.errorHandler` */
export interface ChatObservabilityAppLike {
  config?: {
    errorHandler?: ((err: unknown, instance?: unknown, info?: string) => void) | null
  } | null
}

/**
 * 对应 Vue `installObservabilityOnVueApp(app)`：Sentry 初始化 + 用户上下文同步，
 * 并在应用已有 `config.errorHandler` 时串联上报（React 侧正常用
 * `installObservabilityOnReactApp` + ErrorBoundary）。
 */
export function installObservabilityOnVueApp(app: ChatObservabilityAppLike): void {
  installObservabilityOnReactApp()
  const config = app?.config
  if (!config) return
  const previous = config.errorHandler
  config.errorHandler = (err, instance, info) => {
    captureObservabilityException(
      err,
      { source: 'app.errorHandler', info: String(info ?? '') },
      'unhandled',
    )
    previous?.(err, instance, info)
  }
}

/**
 * 对应 Vue `wrapCreateAppForObservability`：包装应用工厂，创建后自动安装可观测性。
 */
export function wrapCreateAppForObservability<TApp extends ChatObservabilityAppLike, TArgs extends unknown[]>(
  createApp: (...args: TArgs) => TApp,
): (...args: TArgs) => TApp {
  return (...args: TArgs): TApp => {
    const app = createApp(...args)
    installObservabilityOnVueApp(app)
    return app
  }
}