/**
 * 附件预览 / 循环滚动等链路的调试输出（宿主适配层）。
 *
 * 逻辑在 `@zengchaowu/shared/functions/browser/cwAttachmentPreviewDebug`，
 * 这里只注入开发环境标志。
 *
 * - 开发时默认打印
 * - 或控制台: localStorage.setItem('CW_DEBUG_ATTACHMENT_PREVIEW', '1') 后刷新
 * - 关闭: localStorage.removeItem('CW_DEBUG_ATTACHMENT_PREVIEW')
 */
import { cwAttachmentPreviewDebug as debugFromShared } from '@zengchaowu/shared/functions/browser/cwAttachmentPreviewDebug'

/** 附件预览调试输出 */
export function cwAttachmentPreviewDebug(
  label: string,
  extra?: Record<string, unknown> | string | number | boolean | null,
): void {
  debugFromShared(label, extra, { isDev: Boolean(import.meta.env?.DEV) })
}