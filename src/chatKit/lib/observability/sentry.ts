import {
  createChatSentryClient,
  isChatSentryEnabled,
  type ChatSentrySdk,
} from '@zengchaowu/shared/functions/chat/lib/observability/createChatSentryClient'
import { buildObservabilityRuntimeContext } from '@zengchaowu/shared/functions/chat/lib/observability/context'
import { readChatObservabilityRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/observability/observabilityRuntimeConfig'

/**
 * Sentry SDK 由宿主注入（`configureChatObservabilityRuntime({ loadSentrySdk })`），
 * 组件库不 import `@sentry/vue` / `@sentry/react`，避免使用方被迫为上报装依赖。
 */
const sentryClient = createChatSentryClient({
  readConfig: readChatObservabilityRuntimeConfig,
  buildRuntimeContext: buildObservabilityRuntimeContext,
  loadSdk: async () => {
    const load = readChatObservabilityRuntimeConfig().loadSentrySdk
    return load ? ((await load()) as ChatSentrySdk) : null
  },
})

export function isSentryEnabled(): boolean {
  return isChatSentryEnabled(readChatObservabilityRuntimeConfig())
}

/** 在 React 根渲染 / mount 之前调用，按需加载宿主注入的 Sentry SDK */
export function loadSentrySdkIfNeeded(): Promise<void> {
  return sentryClient.loadSdk()
}

/**
 * 在应用启动时调用；若 SDK 仍在加载则等加载完成后再 init。
 *
 * React 无 Vue `App` 实例：不传 `app` 时仅初始化 SDK（错误边界接入见 install.ts），
 * 传了也只原样透传给 SDK init 选项，保持与 Vue 版调用点兼容。
 */
export function initSentryForChatApp(app?: unknown): void {
  sentryClient.init(app)
}

export const sentryCaptureException = sentryClient.captureException
export const sentryCaptureMessage = sentryClient.captureMessage
export const sentryAddBreadcrumb = sentryClient.addBreadcrumb
export const syncSentryUserFromAuth = sentryClient.syncUser