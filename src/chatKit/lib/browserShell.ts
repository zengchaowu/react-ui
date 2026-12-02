import { readCapacitorRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorRuntimeConfig'
import { readBrowserDetectDepsFromWindow } from '@zengchaowu/shared/functions/browser/readBrowserDetectDeps'
import { isNonNativeBrowserShellFromWindow } from '@zengchaowu/shared/functions/browser/isNonNativeBrowserShell'
import {
  readBrowserOsDisplayName,
  readBrowserOsPlatform,
} from '@zengchaowu/shared/functions/browser/readBrowserOsInfo'

/** 对应 Vue `chatKit/lib/browserShell`（同一套 shared 检测能力，注入浏览器 window 依赖） */
export function readBrowserDetectDeps() {
  return readBrowserDetectDepsFromWindow()
}

/** 非 Electron / 非 Capacitor 原生壳的浏览器环境 */
export function isNonNativeBrowserShell(): boolean {
  if (typeof window === 'undefined') return false
  return isNonNativeBrowserShellFromWindow({
    isCapacitorNativePlatform: () => readCapacitorRuntimeConfig().isNativePlatform?.() ?? false,
  })
}

export { readBrowserOsDisplayName, readBrowserOsPlatform }