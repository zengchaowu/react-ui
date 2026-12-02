import { createObservabilityReporter } from '@zengchaowu/shared/functions/observability/createObservabilityReporter'
import { buildObservabilityRuntimeContext } from '@zengchaowu/shared/functions/chat/lib/observability/context'
import { readChatObservabilityRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/observability/observabilityRuntimeConfig'
import { pushObservabilityBreadcrumb } from '@zengchaowu/shared/functions/chat/lib/observability/ringBuffer'
import {
  isSentryEnabled,
  sentryAddBreadcrumb,
  sentryCaptureException,
  sentryCaptureMessage,
  syncSentryUserFromAuth,
} from './sentry'

/** 组件库只做输出端（console / Sentry / analytics）装配，流程编排在 shared */
const reporter = createObservabilityReporter({
  isDev: () => readChatObservabilityRuntimeConfig().isDev ?? false,
  buildRuntimeContext: buildObservabilityRuntimeContext,
  pushBreadcrumb: pushObservabilityBreadcrumb,
  log: (level, category, message, data) => {
    const prefix = `[chat-obs][${category}]`
    const payload = data ? [message, data] : [message]
    if (level === 'error') console.error(prefix, ...payload)
    else if (level === 'warning') console.warn(prefix, ...payload)
    else console.info(prefix, ...payload)
  },
  sentry: {
    isEnabled: isSentryEnabled,
    addBreadcrumb: sentryAddBreadcrumb,
    captureException: sentryCaptureException,
    captureMessage: sentryCaptureMessage,
    syncUserContext: syncSentryUserFromAuth,
  },
  captureAnalyticsException: (kind, error, context) => {
    readChatObservabilityRuntimeConfig().captureAnalyticsException?.(kind, error, context)
  },
})

export const addObservabilityBreadcrumb = reporter.addObservabilityBreadcrumb
export const captureObservabilityException = reporter.captureObservabilityException
export const captureObservabilityMessage = reporter.captureObservabilityMessage
export const reportApiFailure = reporter.reportApiFailure
export const reportImSocketEvent = reporter.reportImSocketEvent
export const syncObservabilityUserContext = reporter.syncObservabilityUserContext