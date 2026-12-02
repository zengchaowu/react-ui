import { useRef, useSyncExternalStore } from 'react'
import {
  createHoldToRecordWav,
  isHoldToRecordSupported,
  type HoldToRecordClip,
} from '@zengchaowu/shared/functions/audio/holdToRecordWav'
import { useCommonChatKitText as useCwText } from '../../../i18n/domains/commonChatKit'
import { translateCwText } from '../../../i18n'

/** 录音链路的环境差异由各 app 注入，避免 chat-kit 反向依赖站点实现 */
export interface HoldToRecordSessionDeps {
  acquireMicrophoneStream: (audio: MediaTrackConstraints) => Promise<MediaStream>
  formatMicrophoneAccessError: (error: unknown) => Error
  isMicrophonePermissionDeniedError: (error: unknown) => boolean
  prewarmMicrophoneAccess: () => Promise<void>
  onLevels?: (levels: number[]) => void
}

/** `'cancelled'`：录音没真正开始（松手早于 start，或已取消）；`'empty'`：没有有效声音 */
export type HoldToRecordTakeResult = HoldToRecordClip | 'empty' | 'cancelled'

export interface HoldToRecordSession {
  isListening: boolean
  start: () => Promise<void>
  takeClip: () => Promise<HoldToRecordTakeResult>
  cancel: () => Promise<void>
  prewarm: () => Promise<void>
  isSupported: () => boolean
}

/** `createHoldToRecordSession` 的返回：`isListening` 与 Vue `ref(false)` 的 `.value` 同形 */
export interface HoldToRecordSessionHandle {
  readonly isListening: { readonly value: boolean }
  subscribe: (listener: () => void) => () => void
  start: () => Promise<void>
  takeClip: () => Promise<HoldToRecordTakeResult>
  cancel: () => Promise<void>
  prewarm: () => Promise<void>
  isSupported: () => boolean
}

type ZcwElectronMicApi = {
  ensureMicrophoneAccess?: () => Promise<{ ok: boolean; error?: string }>
}

function getElectronMicApi(): ZcwElectronMicApi | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as Window & { zcwShell?: ZcwElectronMicApi }).zcwShell
}

interface HoldToRecordCoreDeps extends HoldToRecordSessionDeps {
  /** 权限被拒时的兜底文案（每次调用重新取，跟随语言切换） */
  getPermissionDeniedMessage: () => string
}

interface HoldToRecordCore {
  getIsListening: () => boolean
  subscribe: (listener: () => void) => () => void
  start: () => Promise<void>
  takeClip: () => Promise<HoldToRecordTakeResult>
  cancel: () => Promise<void>
  prewarm: () => Promise<void>
  isSupported: () => boolean
}

/**
 * 按住说话的录音会话核心：start / takeClip / cancel 的竞态处理只写一份。
 * 上层只关心拿到音频或「没开始 / 没声音」，是否转写、是否走原生壳由调用方决定。
 */
function createHoldToRecordCore(deps: HoldToRecordCoreDeps): HoldToRecordCore {
  let isListening = false
  const listeners = new Set<() => void>()
  const setIsListening = (next: boolean): void => {
    if (isListening === next) return
    isListening = next
    for (const listener of listeners) listener()
  }

  const recorder = createHoldToRecordWav({
    onLevels: deps.onLevels,
    requestStream: (audio) => deps.acquireMicrophoneStream(audio),
  })

  let startPromise: Promise<void> | null = null
  let sessionStarted = false
  let discardedBeforeStart = false

  async function ensureElectronMicrophonePermission(): Promise<void> {
    const electron = getElectronMicApi()
    if (!electron?.ensureMicrophoneAccess) return
    const res = await electron.ensureMicrophoneAccess()
    if (!res.ok) {
      throw new Error(res.error?.trim() || deps.getPermissionDeniedMessage())
    }
  }

  async function start(): Promise<void> {
    discardedBeforeStart = false
    sessionStarted = false
    const promise = (async () => {
      await ensureElectronMicrophonePermission()
      try {
        await recorder.start()
      } catch (error) {
        if (discardedBeforeStart && deps.isMicrophonePermissionDeniedError(error)) {
          return
        }
        throw deps.formatMicrophoneAccessError(error)
      }
      if (discardedBeforeStart) {
        await recorder.cancel()
        return
      }
      setIsListening(true)
      sessionStarted = true
    })().finally(() => {
      if (startPromise === promise) startPromise = null
    })
    startPromise = promise
    await promise
  }

  async function takeClip(): Promise<HoldToRecordTakeResult> {
    if (startPromise) {
      try {
        await startPromise
      } catch {
        sessionStarted = false
        return 'cancelled'
      }
    }
    if (!sessionStarted) return 'cancelled'
    sessionStarted = false
    const recorded = await recorder.stop()
    setIsListening(false)
    return recorded ?? 'empty'
  }

  async function cancel(): Promise<void> {
    discardedBeforeStart = true
    const pending = startPromise
    startPromise = null
    sessionStarted = false
    setIsListening(false)
    if (pending) {
      await pending.catch(() => {})
    }
    await recorder.cancel()
  }

  async function prewarm(): Promise<void> {
    try {
      await ensureElectronMicrophonePermission()
      await deps.prewarmMicrophoneAccess()
    } catch {
      // 按住时再提示
    }
  }

  return {
    getIsListening: () => isListening,
    subscribe: (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    start,
    takeClip,
    cancel,
    prewarm,
    isSupported: () => isHoldToRecordSupported(),
  }
}

/**
 * 非组件环境（命令式编排 / 测试）使用的录音会话工厂，对应 Vue `createHoldToRecordSession`。
 * React 组件内请用 `useHoldToRecordSession`。
 */
export function createHoldToRecordSession(
  deps: HoldToRecordSessionDeps,
): HoldToRecordSessionHandle {
  const core = createHoldToRecordCore({
    ...deps,
    getPermissionDeniedMessage: () => translateCwText('commonChatKit.voice.permissionDenied'),
  })
  return {
    isListening: {
      get value(): boolean {
        return core.getIsListening()
      },
    },
    subscribe: core.subscribe,
    start: core.start,
    takeClip: core.takeClip,
    cancel: core.cancel,
    prewarm: core.prewarm,
    isSupported: core.isSupported,
  }
}

/**
 * 按住说话的录音会话：start / takeClip / cancel 的竞态处理只写一份。
 * 上层只关心拿到音频或「没开始 / 没声音」，是否转写、是否走原生壳由调用方决定。
 */
export function useHoldToRecordSession(deps: HoldToRecordSessionDeps): HoldToRecordSession {
  const t = useCwText()
  const tRef = useRef(t)
  tRef.current = t

  const depsRef = useRef(deps)
  depsRef.current = deps

  const coreRef = useRef<HoldToRecordCore | null>(null)
  if (coreRef.current === null) {
    coreRef.current = createHoldToRecordCore({
      acquireMicrophoneStream: (audio) => depsRef.current.acquireMicrophoneStream(audio),
      formatMicrophoneAccessError: (error) =>
        depsRef.current.formatMicrophoneAccessError(error),
      isMicrophonePermissionDeniedError: (error) =>
        depsRef.current.isMicrophonePermissionDeniedError(error),
      prewarmMicrophoneAccess: () => depsRef.current.prewarmMicrophoneAccess(),
      onLevels: (levels) => depsRef.current.onLevels?.(levels),
      getPermissionDeniedMessage: () => tRef.current('commonChatKit.voice.permissionDenied'),
    })
  }
  const core = coreRef.current

  const isListening = useSyncExternalStore(
    core.subscribe,
    core.getIsListening,
    core.getIsListening,
  )

  return {
    isListening,
    start: core.start,
    takeClip: core.takeClip,
    cancel: core.cancel,
    prewarm: core.prewarm,
    isSupported: core.isSupported,
  }
}