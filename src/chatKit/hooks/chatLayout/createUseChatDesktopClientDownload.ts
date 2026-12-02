import { useCallback, useMemo, useRef, useState } from 'react'
import { showApiError } from '../../../utils/appMessage'
import { useCommonChatShellText } from '../../../i18n/domains/commonChatShell'

/** 视口信号与下载能力由各站点注入，避免 chat-kit 绑定单一 app 的实现 */
export interface ChatDesktopClientDownloadDeps {
  /** 组件渲染期调用，返回当前是否窄视口（对应 Vue `getIsBelowMd()` 的 Ref） */
  getIsBelowMd: () => boolean
  readBrowserOsDisplayName: () => string
  detectDesktopClientDownloadPlatform: () => unknown
  isDesktopClientDownloadTarget: () => boolean
  openDesktopClientDownload: () => Promise<void>
}

/**
 * 桌面客户端下载入口（宽屏悬浮 / 设置页共用）。
 * 对应 Vue `createUseChatDesktopClientDownload`：`computed` → `useMemo`，
 * 硬编码「桌面版」改为 `commonChatShell.shell.desktopLabel`。
 */
export function createUseChatDesktopClientDownload(
  deps: ChatDesktopClientDownloadDeps,
) {
  return function useChatDesktopClientDownload() {
    const t = useCommonChatShellText()
    const depsRef = useRef(deps)
    depsRef.current = deps

    const [busy, setBusy] = useState(false)
    const busyRef = useRef(false)

    const platformLabel = useMemo(() => {
      if (!deps.detectDesktopClientDownloadPlatform()) {
        return t('commonChatShell.shell.desktopLabel')
      }
      return deps.readBrowserOsDisplayName()
    }, [deps, t])

    const showWideScreenDownloadEntry =
      !deps.getIsBelowMd() && deps.isDesktopClientDownloadTarget()

    const showSettingsDownloadEntry = deps.isDesktopClientDownloadTarget()

    const downloadDesktopClient = useCallback(async () => {
      if (busyRef.current) return
      busyRef.current = true
      setBusy(true)
      try {
        await depsRef.current.openDesktopClientDownload()
      } catch (e) {
        showApiError(e)
      } finally {
        busyRef.current = false
        setBusy(false)
      }
    }, [])

    return {
      busy,
      platformLabel,
      showWideScreenDownloadEntry,
      showSettingsDownloadEntry,
      downloadDesktopClient,
    }
  }
}