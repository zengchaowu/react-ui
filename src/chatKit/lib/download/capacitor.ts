import { readCapacitorRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorRuntimeConfig'
import { loadUniShellBridge } from '../uniShellBridge'
import { executeDownloadInCapacitorAndroid } from '@zengchaowu/shared/functions/download/executeDownloadInCapacitorAndroid'
import { resolveBrowserRandomUUIDProvider } from '@zengchaowu/shared/functions/im/newImClientMessageIdFromBrowser'
import type { DownloadOptions, DownloadResult } from '@zengchaowu/shared/types/download'
import { readChatDownloadRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/download/chatDownloadRuntimeConfig'

type FilesystemPlugin = {
  mkdir: (args: { path: string; directory: unknown; recursive?: boolean }) => Promise<void>
  getUri: (args: { path: string; directory: unknown }) => Promise<{ uri: string }>
  addListener: (
    eventName: string,
    handler: (...args: unknown[]) => void,
  ) => Promise<{ remove: () => void }>
  requestPermissions: () => Promise<void>
  downloadFile: (args: {
    path: string
    directory: unknown
    url: string
    progress?: boolean
    recursive?: boolean
  }) => Promise<void>
  writeFile: (args: {
    path: string
    directory: unknown
    data: string
    recursive?: boolean
  }) => Promise<void>
}

const DOWNLOAD_DIR = 'zcw-chat/downloads'

function isUniShell(): boolean {
  return readChatDownloadRuntimeConfig().uniShell === true
}

export function isCapacitorAndroidDownloadAvailable(url: string): boolean {
  if (typeof window === 'undefined') return false
  if (!url?.trim()) return false
  if (isUniShell()) return readChatDownloadRuntimeConfig().uniPlatform !== 'ios'
  const { isNativePlatform, getPlatform } = readCapacitorRuntimeConfig()
  if (!isNativePlatform?.()) return false
  return getPlatform?.() === 'android'
}

/** Android 壳单次落盘尝试（目录由调用方决定） */
async function runCapacitorDownload(
  options: DownloadOptions,
  directory: unknown,
  Filesystem: FilesystemPlugin | undefined,
  uniShell: boolean,
): Promise<DownloadResult> {
  const uniBridge = uniShell ? await loadUniShellBridge() : null
  return executeDownloadInCapacitorAndroid(options, {
    downloadSubdir: DOWNLOAD_DIR,
    isAvailable: () => isCapacitorAndroidDownloadAvailable(options.url),
    ensureDownloadDir: async () => {
      if (uniShell) {
        await uniBridge!.callUniPlugin('ZcwFiles', 'mkdir')
        return
      }
      if (!Filesystem) return
      try {
        await Filesystem.mkdir({
          path: DOWNLOAD_DIR,
          directory,
          recursive: true,
        })
      } catch (e) {
        // 目录已存在时 @capacitor/filesystem 会抛
        // "Directory ... already exists, cannot be overwritten"（recursive 只建父级），
        // 这是下载过一次后的正常情况，继续走 downloadFile 覆盖写即可。
        const message = e instanceof Error ? e.message : String(e)
        if (!/exist/i.test(message)) throw e
      }
    },
    resolveNativeUri: async (relPath) => {
      if (uniShell) {
        const { uri } = await uniBridge!.callUniPlugin<{ uri: string }>('ZcwFiles', 'getUri', { path: relPath })
        return uri
      }
      if (!Filesystem) return relPath
      const { uri } = await Filesystem.getUri({
        path: relPath,
        directory,
      })
      return uri
    },
    addFilesystemProgressListener: async (handler) => {
      if (uniShell) {
        const off = uniBridge!.onUniPluginEvent('ZcwFiles', 'progress', (data) => {
          const event = (data ?? {}) as { url?: string; bytes?: number; contentLength?: number }
          handler({
            url: String(event.url ?? ''),
            bytes: Number(event.bytes ?? 0),
            contentLength: Number(event.contentLength ?? 0),
          })
        })
        return { remove: async () => off() }
      }
      if (!Filesystem) return { remove: async () => {} }
      const listener = await Filesystem.addListener(
        'progress',
        handler as unknown as (...args: unknown[]) => void,
      )
      return { remove: async () => Promise.resolve(listener.remove()) }
    },
    requestPermissions: () =>
      uniShell
        ? Promise.resolve()
        : Filesystem
          ? Filesystem.requestPermissions().then(() => undefined)
          : Promise.resolve(),
    downloadHttpToPath: async ({ relPath, url }) => {
      if (uniShell) {
        await uniBridge!.callUniPlugin('ZcwFiles', 'downloadFile', { path: relPath, url })
        return
      }
      if (!Filesystem) return
      await Filesystem.downloadFile({
        path: relPath,
        directory,
        url,
        progress: true,
        recursive: true,
      })
    },
    fetchInline: async (url) => {
      const res = await fetch(url)
      if (!res.ok) {
        throw new Error(`下载失败: ${res.status} ${res.statusText}`)
      }
      return res.arrayBuffer()
    },
    writeBase64ToPath: async ({ relPath, data }) => {
      if (uniShell) {
        await uniBridge!.callUniPlugin('ZcwFiles', 'writeFile', { path: relPath, data })
        return
      }
      if (!Filesystem) return
      await Filesystem.writeFile({
        path: relPath,
        directory,
        data,
        recursive: true,
      })
    },
    randomUUID: resolveBrowserRandomUUIDProvider(),
    btoa: (data) => btoa(data),
  })
}

/**
 * Android 壳：Filesystem 落盘 + 进度监听。
 *
 * 先写应用专属外部目录（`Directory.External`，无需任何存储权限）；
 * Android 10+ 分区存储下公共 `Documents` 需要 MANAGE_EXTERNAL_STORAGE，
 * 本包未申请，直接写会 EACCES。专属目录写入失败时再退回公共 Documents，
 * 兼容老系统 / 已授权设备的「文件管理器可见」体验。
 */
export async function downloadInCapacitorAndroid(
  options: DownloadOptions,
): Promise<DownloadResult> {
  const { filesystemSdk, directoryEnum } = readCapacitorRuntimeConfig()
  const Filesystem = filesystemSdk as FilesystemPlugin | undefined
  const Directory = directoryEnum as { Documents: unknown; External: unknown } | undefined
  const uniShell = isUniShell()

  const first = await runCapacitorDownload(options, Directory?.External, Filesystem, uniShell)
  if (first.ok || uniShell || !Directory) return first

  const fallback = await runCapacitorDownload(options, Directory.Documents, Filesystem, uniShell)
  return fallback.ok ? fallback : first
}