/**
 * Electron 壳内的应用更新控制：状态机、更新横幅、手动检查与安装引导。
 * chat / ai-chat 共用同一套逻辑；差异（Electron 桥、产品名、网页版更新清单）由
 * `createElectronAppUpdate` 在应用侧注入。
 *
 * 对应 Vue `composables/chatKit/useElectronAppUpdate`：Vue 的 `ref` / `computed` 改为
 * 模块级可订阅 store，React 组件用 `useElectronAppUpdate()` 订阅。
 */
import { useEffect, useSyncExternalStore } from 'react'
import { showApiError, showConfirm, showMessage } from '../../utils/appMessage'
import {
  RELEASE_UPDATE_DISMISS_SESSION_KEY,
  readReleaseUpdateDismissedVersion,
  writeReleaseUpdateDismissedVersion,
  removeReleaseUpdateDismissedVersion,
} from '@zengchaowu/shared/functions/release/releaseUpdateDismissSession'
import {
  createReleaseUpdateClaimLock,
  resolveElectronUpdatePayloadVersion,
} from '@zengchaowu/shared/functions/release/createReleaseUpdateClaimLock'
import {
  isElectronRendererUpdate,
  resolveElectronUpdateMode,
} from '@zengchaowu/shared/functions/release/resolveElectronUpdateMode'
import { translateCwText } from '../../i18n'
// 副作用：注册 commonChatShell / electronAppUpdate 域文案（本模块不在组件内，只能走 translateCwText）
import '../../i18n/domains/commonChatShell'
import '../../i18n/domains/electronAppUpdate'

export type ElectronUpdateUiPhase = 'idle' | 'checking' | 'downloading' | 'ready' | 'applying'

export type ElectronUpdateForceStatus = 'optional' | 'required' | 'blocked'

export type ElectronUpdateStatusPayload = {
  stage: string
  mode?: 'full' | 'renderer' | 'main'
  forceStatus?: ElectronUpdateForceStatus
  updateMode?: string
  nextVersion?: string
  version?: string
  error?: string
  percent?: number | null
}

export type ElectronUpdateCheckResult = {
  ok: boolean
  hasUpdate?: boolean
  nextVersion?: string
  forceStatus?: ElectronUpdateForceStatus
  updateMode?: string
  error?: string
}

export type ElectronUpdateInstallResult = {
  ok: boolean
  installing?: boolean
  mode?: 'full' | 'renderer' | 'main'
  restartRequired?: boolean
  error?: string
}

/** 更新相关的最小 Electron 桥；各应用的 `window.zcwShell` 是其超集 */
export type ElectronUpdateApi = {
  checkForUpdates?: () => Promise<ElectronUpdateCheckResult>
  downloadUpdate?: () => Promise<{ ok: boolean; filePath?: string; version?: string; error?: string }>
  installUpdate?: () => Promise<ElectronUpdateInstallResult>
  onUpdateStatus?: (handler: (payload: ElectronUpdateStatusPayload) => void) => () => void
  reloadRendererShell?: () => Promise<{ ok: boolean; error?: string }>
}

export type ElectronUpdateCheckOptions = {
  feedbackWhenLatest?: boolean
}

/** 供更新横幅组件消费的状态（React 侧为普通值，非 Vue Ref） */
export type ElectronAppUpdateBannerState = {
  phase: ElectronUpdateUiPhase
  nextVersion: string | null
  downloadPercent: number | null
  forceStatus: ElectronUpdateForceStatus
  bannerVisible: boolean
  dismissReadyBanner: () => void
  applyElectronUpdate: () => void | Promise<void>
}

export interface ElectronAppUpdateMessages {
  /** 覆盖「下载整包」引导文案；restartOnly 表示增量包下载后重启 */
  fullPackageIntro?: (ctx: {
    version: string
    status: ElectronUpdateForceStatus
    updateMode?: string
    restartOnly: boolean
  }) => string
  fullPackageConfirmText?: string
  fullPackageCancelText?: string
  downloadingPackage?: string
}

export interface ElectronAppUpdateDeps {
  /** 同源窗口可能未注入 preload，应用侧可自行回退到 opener */
  getElectronApi: () => ElectronUpdateApi | undefined
  /** 品牌名，用于更新确认弹窗标题 */
  productName?: string
  /** 无 Electron 主进程时走网页版发布清单检查 */
  runRendererReleaseUpdateCheck?: (options?: ElectronUpdateCheckOptions) => Promise<void>
  /** 手动检查发现新版本时绕过跨窗口去重（默认 true） */
  manualCheckForce?: boolean
  /** 挂载时直接处理 checkForUpdates 返回值，避免仅依赖 onUpdateStatus 事件（默认 false） */
  processCheckResultOnMount?: boolean
  /** 覆盖更新引导文案，供各产品保持原有措辞 */
  messages?: ElectronAppUpdateMessages
}

export interface ElectronAppUpdateController {
  /** 组件内订阅更新横幅状态（内部用 `useSyncExternalStore`） */
  useElectronAppUpdate: () => ElectronAppUpdateBannerState
  /** 当前横幅状态快照（命令式读取） */
  getElectronUpdateBannerState: () => ElectronAppUpdateBannerState
  /** 订阅状态变化，返回取消订阅函数 */
  subscribe: (listener: () => void) => () => void
  dismissReadyBanner: () => void
  runElectronManualUpdateCheck: (options?: ElectronUpdateCheckOptions) => Promise<void>
}

const DISMISS_KEY = RELEASE_UPDATE_DISMISS_SESSION_KEY

// 复用 shared 的单飞锁（TTL 120s），避免主进程 / renderer / 跨窗口各写一份漂移
const claimUpdateUi = createReleaseUpdateClaimLock()

function readDismissedVersion(): string | null {
  return readReleaseUpdateDismissedVersion(DISMISS_KEY)
}

function writeDismissedVersion(v: string) {
  writeReleaseUpdateDismissedVersion(DISMISS_KEY, v)
}

function clearDismissedVersion() {
  removeReleaseUpdateDismissedVersion(DISMISS_KEY)
}

function resolvePayloadVersion(payload: ElectronUpdateStatusPayload): string | undefined {
  return resolveElectronUpdatePayloadVersion(payload)
}

/**
 * 与主进程 updater 的 `effectiveUpdateMode` 保持一致：
 * 仅 renderer 走界面 OTA；main / combined 下载增量包后重启。
 */
function effectiveUpdateMode(mode?: string): string {
  return resolveElectronUpdateMode(mode)
}

function isRendererStyleUpdate(updateMode?: string): boolean {
  return isElectronRendererUpdate(updateMode)
}

/** 多窗口 / 事件+返回值 去重：同一版本短时间只由一个窗口处理 */
function tryClaimUpdateUi(version: string): boolean {
  return claimUpdateUi(version)
}

interface ElectronAppUpdateInternalState {
  phase: ElectronUpdateUiPhase
  nextVersion: string | null
  downloadPercent: number | null
  forceStatus: ElectronUpdateForceStatus
  dismissedVersion: string | null
}

export function createElectronAppUpdate(
  deps: ElectronAppUpdateDeps,
): ElectronAppUpdateController {
  const {
    getElectronApi,
    productName = '',
    runRendererReleaseUpdateCheck,
    manualCheckForce = true,
    processCheckResultOnMount = false,
    messages,
  } = deps

  let state: ElectronAppUpdateInternalState = {
    phase: 'idle',
    nextVersion: null,
    downloadPercent: null,
    forceStatus: 'optional',
    dismissedVersion: readDismissedVersion(),
  }

  const listeners = new Set<() => void>()
  let cachedBannerState: ElectronAppUpdateBannerState | null = null

  function resolveBannerVisible(): boolean {
    const v = state.nextVersion
    if (!v) return false
    if (state.phase === 'ready' && state.dismissedVersion === v) return false
    return state.phase === 'downloading' || state.phase === 'ready'
  }

  function getElectronUpdateBannerState(): ElectronAppUpdateBannerState {
    if (!cachedBannerState) {
      cachedBannerState = {
        phase: state.phase,
        nextVersion: state.nextVersion,
        downloadPercent: state.downloadPercent,
        forceStatus: state.forceStatus,
        bannerVisible: resolveBannerVisible(),
        dismissReadyBanner,
        applyElectronUpdate,
      }
    }
    return cachedBannerState
  }

  function patchState(patch: Partial<ElectronAppUpdateInternalState>): void {
    state = { ...state, ...patch }
    cachedBannerState = null
    for (const listener of listeners) listener()
  }

  function subscribe(listener: () => void): () => void {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }

  function dismissReadyBanner() {
    const v = state.nextVersion
    if (!v) return
    writeDismissedVersion(v)
    patchState({ dismissedVersion: v })
  }

  /**
   * renderer 增量已落盘 → 让主进程重新加载界面。
   * reload 成功会销毁当前上下文（下面的提示自然消失）；失败则把界面停在可重试的 ready 状态。
   */
  function reloadShellAfterRendererUpdate() {
    window.setTimeout(async () => {
      const shell = getElectronApi()
      if (!shell?.reloadRendererShell) {
        window.location.reload()
        return
      }
      try {
        const reloaded = await shell.reloadRendererShell()
        if (reloaded?.ok === false) {
          showMessage(
            translateCwText('electronAppUpdate.refreshFailed', {
              reason:
                reloaded.error ||
                translateCwText('electronAppUpdate.unknownReason'),
            }),
            'error',
          )
          patchState({ phase: 'ready' })
        }
      } catch (e) {
        showApiError(e, 'error')
        patchState({ phase: 'ready' })
      }
    }, 400)
  }

  async function applyElectronUpdate() {
    const api = getElectronApi()
    const version = state.nextVersion
    if (!api?.installUpdate || !version) return
    if (state.phase === 'applying') return

    patchState({ phase: 'applying' })
    try {
      const ins = await api.installUpdate()
      if (!ins?.ok) {
        const msg = ins?.error?.trim()
        if (msg) showMessage(msg, 'error')
        patchState({ phase: 'ready' })
        return
      }
      if (!ins.installing && ins.mode === 'renderer') {
        showMessage(translateCwText('electronAppUpdate.updating'), 'success')
        reloadShellAfterRendererUpdate()
        return
      }
      if (ins.installing && (ins.mode === 'main' || ins.mode === 'full')) {
        showMessage(
          ins.mode === 'main'
            ? translateCwText('electronAppUpdate.mainUpdated')
            : translateCwText('electronAppUpdate.installerOpening'),
          'success',
        )
        patchState({ phase: 'idle' })
        return
      }
      patchState({ phase: 'idle' })
    } catch (e) {
      showApiError(e, 'error')
      patchState({ phase: 'ready' })
    }
  }

  async function offerFullPackageDownloadAndInstall(
    version: string,
    status: ElectronUpdateForceStatus = 'optional',
    updateMode?: string,
  ) {
    if (pendingFullOfferByVersion.has(version)) return
    pendingFullOfferByVersion.add(version)
    try {
      const api = getElectronApi()
      if (!api?.downloadUpdate || !api?.installUpdate) return

      if (status === 'blocked') {
        showMessage(
          translateCwText('electronAppUpdate.versionUnavailable'),
          'error',
        )
        return
      }

      // main / combined 下载的是增量包，最后重启应用即可，不会拉起安装向导。
      const restartOnly =
        effectiveUpdateMode(updateMode) === 'main' ||
        effectiveUpdateMode(updateMode) === 'combined'
      let intro = restartOnly
        ? translateCwText('electronAppUpdate.newVersionIncremental', { version })
        : translateCwText('electronAppUpdate.newVersionInstaller', { version })
      if (status === 'required') {
        intro = restartOnly
          ? translateCwText('electronAppUpdate.newVersionUrgentIncremental', {
              version,
            })
          : translateCwText('electronAppUpdate.newVersionUrgentInstaller', {
              version,
            })
      }

      const resolvedIntro =
        messages?.fullPackageIntro?.({
          version,
          status,
          updateMode,
          restartOnly,
        }) ?? intro
      const ok = await showConfirm(
        resolvedIntro,
        translateCwText('commonChatShell.shell.updateTitle', {
          productName:
            productName || translateCwText('commonChatShell.shell.productName'),
        }),
        messages?.fullPackageConfirmText ??
          translateCwText('electronAppUpdate.downloadPackage'),
        messages?.fullPackageCancelText ??
          translateCwText('electronAppUpdate.later'),
      )
      if (!ok) {
        writeDismissedVersion(version)
        patchState({ dismissedVersion: version })
        return
      }

      patchState({ nextVersion: version, forceStatus: status, phase: 'downloading', downloadPercent: null })

      showMessage(
        messages?.downloadingPackage ??
          translateCwText('electronAppUpdate.downloadingPackage'),
        'info',
      )
      try {
        const dl = await api.downloadUpdate()
        if (!dl?.ok) {
          const msg = dl?.error?.trim()
          if (msg) showMessage(msg, 'error')
          patchState({ phase: 'idle' })
          return
        }
        const ins = await api.installUpdate()
        if (!ins?.ok) {
          const msg = ins?.error?.trim()
          if (msg) showMessage(msg, 'error')
          patchState({ phase: 'idle' })
          return
        }
        if (ins.installing && (ins.mode === 'main' || ins.mode === 'full')) {
          showMessage(
            ins.mode === 'main'
              ? translateCwText('electronAppUpdate.mainUpdated')
              : translateCwText('electronAppUpdate.installerOpening'),
            'success',
          )
        }
      } catch (e) {
        showApiError(e, 'error')
        patchState({ phase: 'idle' })
      }
    } finally {
      pendingFullOfferByVersion.delete(version)
    }
  }

  async function beginRendererBackgroundDownload(
    version: string,
    status: ElectronUpdateForceStatus = 'optional',
  ) {
    if (state.phase === 'ready' && state.nextVersion === version) {
      // 已下载但界面还没切过去（用户关掉了 banner）→ 主动检查时重新露出入口
      clearDismissedVersion()
      patchState({ dismissedVersion: '' })
      return
    }
    if (pendingDownloadByVersion.has(version)) return
    pendingDownloadByVersion.add(version)

    const api = getElectronApi()
    if (!api?.downloadUpdate) {
      pendingDownloadByVersion.delete(version)
      return
    }

    patchState({
      nextVersion: version,
      forceStatus: status,
      dismissedVersion: readDismissedVersion(),
      phase: 'downloading',
      downloadPercent: null,
    })

    try {
      const dl = await api.downloadUpdate()
      if (!dl?.ok) {
        const msg = dl?.error?.trim()
        if (msg) showMessage(msg, 'error')
        if (state.phase === 'downloading' && state.nextVersion === version) {
          patchState({ phase: 'idle', nextVersion: null })
        }
        return
      }
      patchState({ phase: 'ready' })
    } catch (e) {
      showApiError(e, 'error')
      if (state.phase === 'downloading' && state.nextVersion === version) {
        patchState({ phase: 'idle', nextVersion: null })
      }
    } finally {
      pendingDownloadByVersion.delete(version)
    }
  }

  function handleUpdateAvailable(
    version: string,
    updateMode?: string,
    status: ElectronUpdateForceStatus = 'optional',
    options?: { force?: boolean },
  ) {
    if (!options?.force && !tryClaimUpdateUi(version)) return
    if (status === 'blocked') {
      showMessage(
        translateCwText('electronAppUpdate.versionUnavailable'),
        'error',
      )
      return
    }
    if (isRendererStyleUpdate(updateMode)) {
      void beginRendererBackgroundDownload(version, status)
      return
    }
    void offerFullPackageDownloadAndInstall(version, status, updateMode)
  }

  function onUpdateStatus(payload: ElectronUpdateStatusPayload) {
    if (payload.stage === 'checking') {
      patchState({ phase: 'checking' })
      return
    }
    if (payload.stage === 'up-to-date') {
      if (state.phase === 'checking') patchState({ phase: 'idle' })
      return
    }
    if (payload.stage === 'update-available' && payload.nextVersion) {
      handleUpdateAvailable(
        payload.nextVersion,
        payload.updateMode,
        payload.forceStatus || 'optional',
      )
      return
    }
    if (payload.stage === 'downloading') {
      if (payload.mode === 'renderer') {
        const v = resolvePayloadVersion(payload)
        patchState({
          phase: 'downloading',
          ...(v ? { nextVersion: v } : {}),
        })
      }
      return
    }
    if (payload.stage === 'download-progress') {
      if (payload.mode === 'renderer' || payload.mode === 'main') {
        const p = payload.percent
        patchState({
          downloadPercent: typeof p === 'number' && Number.isFinite(p) ? p : null,
        })
      }
      return
    }
    if (payload.stage === 'downloaded' && payload.mode === 'renderer') {
      const v = resolvePayloadVersion(payload)
      patchState({
        ...(v ? { nextVersion: v } : {}),
        phase: 'ready',
        downloadPercent: null,
        dismissedVersion: readDismissedVersion(),
      })
      return
    }
    if (payload.stage === 'download-failed') {
      if (payload.error) showMessage(payload.error, 'error')
      if (state.phase === 'downloading') {
        patchState({ phase: 'idle', downloadPercent: null })
      }
      return
    }
    if (payload.stage === 'install-failed' && payload.error) {
      showMessage(payload.error, 'error')
    }
  }

  const pendingDownloadByVersion = new Set<string>()
  const pendingFullOfferByVersion = new Set<string>()

  /** Electron 手动检查更新（设置页） */
  async function runElectronManualUpdateCheck(
    options?: ElectronUpdateCheckOptions,
  ): Promise<void> {
    const api = getElectronApi()
    if (!api?.checkForUpdates) {
      await runRendererReleaseUpdateCheck?.(options)
      return
    }

    if (state.phase === 'ready' && state.nextVersion) {
      await applyElectronUpdate()
      return
    }
    if (state.phase === 'downloading') {
      if (options?.feedbackWhenLatest) {
        showMessage(
          translateCwText('electronAppUpdate.fetchingInBackground'),
          'info',
        )
      }
      return
    }

    try {
      const r = await api.checkForUpdates()
      if (r?.ok === true && r.hasUpdate === true && r.nextVersion) {
        handleUpdateAvailable(r.nextVersion, r.updateMode, r.forceStatus, {
          force: manualCheckForce,
        })
        return
      }
      if (r?.ok === true) {
        if (options?.feedbackWhenLatest) {
          showMessage(translateCwText('electronAppUpdate.alreadyLatest'), 'success')
        }
        return
      }
      if (options?.feedbackWhenLatest) {
        const msg = r?.error?.trim()
        if (msg) showMessage(msg, 'error')
      }
    } catch (e) {
      if (options?.feedbackWhenLatest) {
        showApiError(e, 'error')
      }
    }
  }

  /**
   * Electron 壳内：监听主进程更新状态，并在发现新版本时引导下载/安装。
   * 对应 Vue `useElectronAppUpdate`：`onMounted` / `onUnmounted` 改为 `useEffect`。
   */
  function useElectronAppUpdate(): ElectronAppUpdateBannerState {
    const snapshot = useSyncExternalStore(
      subscribe,
      getElectronUpdateBannerState,
      getElectronUpdateBannerState,
    )

    useEffect(() => {
      const api = getElectronApi()
      if (!api?.onUpdateStatus || !api.checkForUpdates) return
      const off = api.onUpdateStatus(onUpdateStatus)
      const check = api.checkForUpdates()
      if (processCheckResultOnMount) {
        void check.then((r) => {
          if (r?.ok === true && r.hasUpdate === true && r.nextVersion) {
            handleUpdateAvailable(r.nextVersion, r.updateMode, r.forceStatus)
          }
        })
      } else {
        void check
      }
      return () => {
        off?.()
      }
      // 只在挂载 / 卸载时绑定，与 Vue onMounted 行为一致
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    return snapshot
  }

  return {
    useElectronAppUpdate,
    getElectronUpdateBannerState,
    subscribe,
    dismissReadyBanner,
    runElectronManualUpdateCheck,
  }
}