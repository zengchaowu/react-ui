/**
 * 实体导出标记：库构建（preserveModules）会把纯 re-export 的聚合入口
 * treeshake 成空 chunk 而不产出 index.js，导致 exports 目录映射 404。
 */
export const CHAT_OBSERVABILITY_ENTRY_MARKER = 'chat-kit-observability'

export type {
  ApiFailureReport,
  ImSocketEventReport,
  ObservabilityBreadcrumb,
  ObservabilityCategory,
  ObservabilityLevel,
  ObservabilityRuntimeContext,
} from '@zengchaowu/shared/functions/chat/lib/observability/types'
export {
  configureChatObservabilityRuntime,
  readChatObservabilityRuntimeConfig,
} from '@zengchaowu/shared/functions/chat/lib/observability/observabilityRuntimeConfig'
export type { ChatObservabilityRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/observability/observabilityRuntimeConfig'
export { buildObservabilityRuntimeContext } from '@zengchaowu/shared/functions/chat/lib/observability/context'
// 直接从定义处导出：经中间模块二次转出的值在 preserveModules 下会被摇掉
export { sanitizeApiPath } from '@zengchaowu/shared/functions/observability/sanitizeApiPath'
export { getObservabilityBreadcrumbs } from '@zengchaowu/shared/functions/chat/lib/observability/ringBuffer'
export {
  addObservabilityBreadcrumb,
  captureObservabilityException,
  captureObservabilityMessage,
  reportApiFailure,
  reportImSocketEvent,
  syncObservabilityUserContext,
} from './report'
export { initSentryForChatApp, isSentryEnabled, loadSentrySdkIfNeeded } from './sentry'
export {
  initChatObservability,
  installObservabilityOnReactApp,
} from './install'