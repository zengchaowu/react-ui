import { detectElectronReleaseBrowserPlatform } from '@zengchaowu/shared/functions/release/detectElectronReleaseBrowserTarget'
import {
  isDesktopClientDownloadTarget as isDesktopClientDownloadTargetBase,
} from '@zengchaowu/shared/functions/release/clientDownloadTargets'
import { openElectronDesktopClientDownload } from '@zengchaowu/shared/functions/release/openElectronDesktopClientDownload'
import type { FetchFunction } from '@zengchaowu/shared/references/fetch'
import { readBrowserReleaseFetchDeps } from '@zengchaowu/shared/functions/release/createReleaseManifestFetchDeps'
import { readChatReleaseUpdateCheckRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/chatReleaseUpdateCheckRuntimeConfig'
import { isNonNativeBrowserShell, readBrowserDetectDeps } from './browserShell'

/** 对应 Vue `chatKit/lib/chatDesktopClientDownload`（桌面客户端下载入口的三件套判断 / 打开） */
export function detectDesktopClientDownloadPlatform() {
  return detectElectronReleaseBrowserPlatform(readBrowserDetectDeps())
}

/** 当前环境可获取桌面客户端安装包（桌面 OS 浏览器） */
export function isDesktopClientDownloadTarget(): boolean {
  return isDesktopClientDownloadTargetBase({
    isNonNativeBrowserShell,
    browserDetectDeps: readBrowserDetectDeps(),
  })
}

export async function openDesktopClientDownload(): Promise<void> {
  const releaseFetchDeps = readBrowserReleaseFetchDeps()
  await openElectronDesktopClientDownload({
    manifestUrlEnv: readChatReleaseUpdateCheckRuntimeConfig().updateManifestUrl,
    pageHref: releaseFetchDeps?.pageHref,
    fetchFn: releaseFetchDeps?.fetch as FetchFunction | undefined,
    browserDetectDeps: readBrowserDetectDeps(),
    openUrl: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
  })
}