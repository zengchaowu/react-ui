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