export type {
  DownloadBrowserMode,
  DownloadByUrlHandler,
  DownloadOptions,
  DownloadProgress,
  DownloadResult,
} from '@zengchaowu/shared/types/download'

export { applyDefaultDownloadDirectory } from '@zengchaowu/shared/functions/chat/lib/download/applyDefaultDownloadDirectory'
export {
  peekEffectiveDownloadDirectory,
  resolveEffectiveDownloadDirectory,
  warmDownloadDirectoryCache,
} from '@zengchaowu/shared/functions/chat/lib/download/resolveEffectiveDownloadDirectory'
export { downloadInBrowser, triggerAnchorDownload } from '@zengchaowu/shared/functions/download/downloadInBrowser'
export {
  downloadInCapacitorAndroid,
  isCapacitorAndroidDownloadAvailable,
} from './capacitor'
export {
  downloadInElectron,
  isElectronDownloadAvailable,
  subscribeElectronDownloadProgress,
} from '@zengchaowu/shared/functions/chat/lib/download/electron'
export { download, downloadByUrl } from './chatDownloadRuntime'
export {
  readDownloadDirectoryPref,
  writeDownloadDirectoryPref,
  triggerAnchorDownloadForApp,
  downloadInBrowserForApp,
} from './chatDownloadRuntime'