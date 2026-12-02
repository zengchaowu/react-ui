import {
  syncDesktopToolManifestIfNeeded as syncDesktopToolManifestIfNeededBase,
  type DesktopToolManifest,
  type DesktopToolManifestSyncDeps,
} from '@zengchaowu/shared/functions/chat/lib/desktopToolManifestSync'

export type { DesktopToolManifest }

/**
 * 桌面工具清单同步（react-ui 薄包装）：实现已下沉 shared，这里只注入浏览器 localStorage。
 * 登录后拉取 electron 工具清单；桌面端将 ESM 同步到主进程 userData，并记录 bundleRevision。
 */
export function syncDesktopToolManifestIfNeeded(
  deps: DesktopToolManifestSyncDeps,
): Promise<void> {
  return syncDesktopToolManifestIfNeededBase({
    ...deps,
    storage: deps.storage ?? globalThis.localStorage ?? null,
  })
}