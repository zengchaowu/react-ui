import { isElectron } from '@zengchaowu/shared/functions/browser/isElectron'
import { createBrowserDownloadDepsFromGlobalThis } from '@zengchaowu/shared/functions/download/createBrowserDownloadDepsFromGlobalThis'
import { createDownloadDispatcher } from '@zengchaowu/shared/functions/download/createDownloadDispatcher'
import { mergeElectronDefaultDownloadDirectoryOptions } from '@zengchaowu/shared/functions/download/mergeElectronDefaultDownloadDirectoryOptions'
import {
  downloadInBrowser,
  triggerAnchorDownload,
} from '@zengchaowu/shared/functions/download/downloadInBrowser'
import { downloadInCapacitorAndroid, isCapacitorAndroidDownloadAvailable } from './capacitor'
import { downloadInElectron, isElectronDownloadAvailable } from '@zengchaowu/shared/functions/chat/lib/download/electron'
import { createBrowserChatDownloadDirectoryPrefAccess } from '@zengchaowu/shared/functions/chat/lib/download/createBrowserChatDownloadDirectoryPrefAccess'
import { resolveEffectiveDownloadDirectory } from '@zengchaowu/shared/functions/chat/lib/download/resolveEffectiveDownloadDirectory'
import type { DownloadOptions, DownloadResult } from '@zengchaowu/shared/types/download'

const downloadDirectoryPref = createBrowserChatDownloadDirectoryPrefAccess()

export const readDownloadDirectoryPref = () => downloadDirectoryPref.read()
export const writeDownloadDirectoryPref = (directory: string | null) =>
  downloadDirectoryPref.write(directory)

function detectElectron(): boolean {
  return isElectron({
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
  })
}

const { download, downloadByUrl } = createDownloadDispatcher(
  {
    isElectronDownloadAvailable,
    downloadInElectron,
    isCapacitorAndroidDownloadAvailable,
    downloadInCapacitorAndroid,
    mergeDefaultDownloadDirectory: (options) =>
      mergeElectronDefaultDownloadDirectoryOptions(options, {
        isElectron: detectElectron(),
        readUserPrefDirectory: readDownloadDirectoryPref,
        resolveEffectiveDirectory: resolveEffectiveDownloadDirectory,
      }),
  },
  {
    ...createBrowserDownloadDepsFromGlobalThis(),
    isElectron: detectElectron,
  },
)

export { download, downloadByUrl }

export function triggerAnchorDownloadForApp(url: string, filename?: string): void {
  triggerAnchorDownload(url, filename, createBrowserDownloadDepsFromGlobalThis())
}

export function downloadInBrowserForApp(options: DownloadOptions): DownloadResult {
  return downloadInBrowser(options, createBrowserDownloadDepsFromGlobalThis())
}