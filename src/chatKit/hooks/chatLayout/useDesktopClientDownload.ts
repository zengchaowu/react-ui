import { useCallback, useMemo, useState } from 'react'
import { showApiError } from '../../../utils/appMessage'
import { useCommonChatShellText } from '../../../i18n/domains/commonChatShell'
import { readBrowserOsDisplayName } from '../../lib/browserShell'
import {
  detectDesktopClientDownloadPlatform,
  isDesktopClientDownloadTarget,
  openDesktopClientDownload,
} from '../../lib/chatDesktopClientDownload'
import { useChatLayoutViewport } from './useChatLayoutViewport'

/** 桌面客户端下载入口（宽屏悬浮 / 设置页共用），对应 Vue `useDesktopClientDownload` */
export function useDesktopClientDownload() {
  const { isBelowMd } = useChatLayoutViewport()
  const t = useCommonChatShellText()
  const [busy, setBusy] = useState(false)

  const platformLabel = useMemo(
    () =>
      detectDesktopClientDownloadPlatform()
        ? readBrowserOsDisplayName()
        : t('commonChatShell.shell.desktopLabel'),
    [t],
  )

  const showDownloadEntry = useMemo(() => isDesktopClientDownloadTarget(), [])
  const showWideScreenDownloadEntry = !isBelowMd && showDownloadEntry

  const downloadDesktopClient = useCallback(async () => {
    if (busy) return
    setBusy(true)
    try {
      await openDesktopClientDownload()
    } catch (e) {
      showApiError(e)
    } finally {
      setBusy(false)
    }
  }, [busy])

  return {
    busy,
    platformLabel,
    showWideScreenDownloadEntry,
    showDownloadEntry,
    downloadDesktopClient,
  }
}