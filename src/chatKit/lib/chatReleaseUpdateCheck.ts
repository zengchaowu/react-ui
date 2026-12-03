import type { FetchFunction } from '@zengchaowu/shared/references/fetch'
import { executeRendererReleaseUpdateCheck } from '@zengchaowu/shared/functions/release/executeRendererReleaseUpdateCheck'
import { readBrowserReleaseFetchDeps } from '@zengchaowu/shared/functions/release/createReleaseManifestFetchDeps'
import {
  readReleaseUpdateDismissedVersion,
  RELEASE_UPDATE_DISMISS_SESSION_KEY,
  writeReleaseUpdateDismissedVersion,
} from '@zengchaowu/shared/functions/release/releaseUpdateDismissSession'
import { readBrowserDetectDepsFromWindow } from '@zengchaowu/shared/functions/browser/readBrowserDetectDeps'
import { readChatReleaseUpdateCheckRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/chatReleaseUpdateCheckRuntimeConfig'
import { showApiError, showConfirm, showMessage } from '../../utils/appMessage'
import { translateCwText } from '../../i18n'
// 副作用：注册 electronAppUpdate 域文案（本模块不在组件内，只能走 translateCwText）
import '../../i18n/domains/electronAppUpdate'

export type ChatReleaseUpdateCheckOptions = {
  feedbackWhenLatest?: boolean
}

/**
 * 渲染进程拉取 Electron 发布清单（与主进程 updater 同源），用于网页版与无 IPC 的壳。
 * 若存在 `zcwShell.checkForUpdates` 应由调用方优先走主进程（可下载/安装）。
 * 对应 Vue `chatKit/lib/chatReleaseUpdateCheck`。
 */
export async function runRendererReleaseUpdateCheck(
  options?: ChatReleaseUpdateCheckOptions,
): Promise<void> {
  if (typeof window === 'undefined') return

  const config = readChatReleaseUpdateCheckRuntimeConfig()
  const releaseFetchDeps = readBrowserReleaseFetchDeps()

  await executeRendererReleaseUpdateCheck({
    manifestUrlEnv: config.updateManifestUrl,
    appVersionEnv: config.appVersion,
    pageHref: releaseFetchDeps?.pageHref,
    fetchFn: releaseFetchDeps?.fetch as FetchFunction | undefined,
    readBrowserDetectDeps: readBrowserDetectDepsFromWindow,
    readDismissedVersion: readReleaseUpdateDismissedVersion,
    writeDismissedVersion: writeReleaseUpdateDismissedVersion,
    dismissSessionKey: RELEASE_UPDATE_DISMISS_SESSION_KEY,
    feedbackWhenLatest: options?.feedbackWhenLatest,
    feedback: {
      whenNoManifestUrl: () => showMessage(translateCwText('electronAppUpdate.noManifestUrl'), 'info'),
      whenLatest: () => showMessage(translateCwText('electronAppUpdate.alreadyLatest'), 'success'),
      onError: (e) => showApiError(e),
    },
    ui: {
      confirm: (prompt) =>
        showConfirm(prompt.intro, prompt.title, prompt.confirmLabel, prompt.cancelLabel),
      showBlockedNotice: (message) => showMessage(message, 'error'),
      openPackageUrl: (url) => window.open(url, '_blank', 'noopener,noreferrer'),
      reloadPage: () => window.location.reload(),
    },
  })
}