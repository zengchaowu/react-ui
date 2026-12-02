import { readCapacitorRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorRuntimeConfig'
import { loadUniShellBridge } from '../uniShellBridge'
import type { CwChatRevealLocalFileFn } from '@zengchaowu/ui-shared/components/CwChatMessageCell/types'
import { executeRevealChatLocalFile } from '@zengchaowu/shared/functions/download/executeRevealChatLocalFile'
import { getZcwChatElectronApi } from '@zengchaowu/shared/functions/chat/lib/zcwChatElectronBridge'
import { clearFileMessageLocalPath } from './chatDownloadByUrl'
import { readChatDownloadRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/download/chatDownloadRuntimeConfig'

type FileOpenerPlugin = { open: (args: { filePath: string; openWithDefault?: boolean }) => Promise<void> }

/** 在系统文件管理器中显示已下载文件；不存在则清除气泡上的本地路径状态 */
export const chatRevealLocalFile: CwChatRevealLocalFileFn = async (
  filePath,
  context,
) => {
  const uniShell = readChatDownloadRuntimeConfig().uniShell === true
  const uniBridge = uniShell ? await loadUniShellBridge() : null
  const { isNativePlatform, getPlatform, fileOpenerSdk } = readCapacitorRuntimeConfig()
  const FileOpener = fileOpenerSdk as FileOpenerPlugin | undefined
  const nativeMobile = (uniShell
    ? readChatDownloadRuntimeConfig().uniPlatform !== 'ios'
    : (isNativePlatform?.() ?? false) && getPlatform?.() === 'android') ?? false
  await executeRevealChatLocalFile({
    filePath,
    chatMessageId: context?.chatMessageId,
    isAndroidNative: nativeMobile,
    pathExists: async (path) => {
      if (uniShell) {
        const { exists } = await uniBridge!.callUniPlugin<{ exists: boolean }>('ZcwFiles', 'exists', { path })
        return exists
      }
      const api = getZcwChatElectronApi()
      if (typeof api?.pathExists !== 'function') return false
      return api.pathExists(path)
    },
    revealAndroid: async (path) => {
      if (uniShell) {
        await uniBridge!.callUniPlugin('ZcwFileOpener', 'open', { filePath: path })
        return
      }
      await FileOpener?.open({
        filePath: path,
        openWithDefault: true,
      })
    },
    revealElectron: async (path) => {
      await getZcwChatElectronApi()?.showPathInFolder?.(path)
    },
    onStalePath: clearFileMessageLocalPath,
  })
}