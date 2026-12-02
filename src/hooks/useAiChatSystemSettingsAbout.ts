import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCommonText } from '../i18n/domains/common'

/** 设置页「关于」区依赖（壳类型、版本来源与更新检查由宿主注入） */
export interface AiChatSystemSettingsAboutDeps {
  isNativeApp: boolean
  isElectronApp: boolean
  /** 整包版本兜底值（构建期注入） */
  initialAppVersion: string
  readNativeAppVersionLabels: () => Promise<{ versionLabel?: string } | null>
  /** 页面资源（OTA 热更）版本 meta */
  getOtaMeta: () => Promise<{ bundleVersion?: string } | null>
  runElectronManualUpdateCheck: (opts: { feedbackWhenLatest: boolean }) => Promise<void>
  runCapacitorManualUpdateCheck: (opts: { feedbackWhenLatest: boolean }) => Promise<void>
}

/**
 * 设置页「关于」区：版本号展示与手动检查更新（React 版）。
 *
 * 纯状态逻辑，壳能力全部由宿主注入。
 */
export function useAiChatSystemSettingsAbout(deps: AiChatSystemSettingsAboutDeps) {
  const t = useCommonText()

  const depsRef = useRef(deps)
  depsRef.current = deps

  const showAboutSection = deps.isNativeApp || deps.isElectronApp
  const [appVersion, setAppVersion] = useState(
    () => deps.initialAppVersion.trim() || '—',
  )
  /** 页面资源（OTA 热更）版本；整包版本不随热更变化，两者分开显示避免「版本停在旧号」的误解 */
  const [pageVersion, setPageVersion] = useState('')
  const [checkingUpdate, setCheckingUpdate] = useState(false)

  useEffect(() => {
    const current = depsRef.current
    if (!current.isNativeApp) return
    void current.readNativeAppVersionLabels().then((labels) => {
      const native = String(labels?.versionLabel ?? '').trim()
      if (native) setAppVersion(native)
    })
    void current
      .getOtaMeta()
      .then((meta) => {
        const v = String(meta?.bundleVersion ?? '').trim()
        if (v) setPageVersion(v)
      })
      .catch(() => {})
  }, [])

  /** 整包版本 +（若与整包不同）页面资源版本 */
  const versionLabel = useMemo(() => {
    if (!pageVersion || pageVersion === appVersion) return appVersion
    return t('common.about.versionWithPage', {
      version: appVersion,
      page: pageVersion,
    })
  }, [t, appVersion, pageVersion])

  const onCheckUpdate = useCallback(async () => {
    if (checkingUpdate) return
    setCheckingUpdate(true)
    try {
      const current = depsRef.current
      if (current.isElectronApp) {
        await current.runElectronManualUpdateCheck({ feedbackWhenLatest: true })
        return
      }
      await current.runCapacitorManualUpdateCheck({ feedbackWhenLatest: true })
    } finally {
      setCheckingUpdate(false)
    }
  }, [checkingUpdate])

  return {
    showAboutSection,
    appVersion,
    pageVersion,
    versionLabel,
    checkingUpdate,
    onCheckUpdate,
  }
}