import { useCallback, useRef, useState } from 'react'
import {
  createHoldToRecordWav,
  isHoldToRecordSupported,
  type HoldToRecordClip,
} from '@zengchaowu/shared/functions/audio/holdToRecordWav'
import { useCommonChatKitText as useCwText } from '../../../i18n/domains/commonChatKit'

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

type ZcwElectronMicApi = {
  ensureMicrophoneAccess?: () => Promise<{ ok: boolean; error?: string }>
}

function getElectronMicApi(): ZcwElectronMicApi | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as Window & { zcwShell?: ZcwElectronMicApi }).zcwShell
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

  const [isListening, setIsListening] = useState(false)

  const recorderRef = useRef<ReturnType<typeof createHoldToRecordWav> | null>(null)
  if (recorderRef.current === null) {
    recorderRef.current = createHoldToRecordWav({
      onLevels: (levels) => depsRef.current.onLevels?.(levels),
      requestStream: (audio) =>
        depsRef.current.acquireMicrophoneStream(audio as unknown as MediaTrackConstraints),
    })
  }

  const startPromiseRef = useRef<Promise<void> | null>(null)
  const sessionStartedRef = useRef(false)
  const discardedBeforeStartRef = useRef(false)

  const ensureElectronMicrophonePermission = useCallback(async (): Promise<void> => {
    const electron = getElectronMicApi()
    if (!electron?.ensureMicrophoneAccess) return
    const res = await electron.ensureMicrophoneAccess()
    if (!res.ok) {
      throw new Error(
        res.error?.trim() || tRef.current('commonChatKit.voice.permissionDenied'),
      )
    }
  }, [])

  const start = useCallback(async (): Promise<void> => {
    discardedBeforeStartRef.current = false
    sessionStartedRef.current = false
    const promise = (async () => {
      await ensureElectronMicrophonePermission()
      try {
        await recorderRef.current!.start()
      } catch (error) {
        if (
          discardedBeforeStartRef.current &&
          depsRef.current.isMicrophonePermissionDeniedError(error)
        ) {
          return
        }
        throw depsRef.current.formatMicrophoneAccessError(error)
      }
      if (discardedBeforeStartRef.current) {
        await recorderRef.current!.cancel()
        return
      }
      setIsListening(true)
      sessionStartedRef.current = true
    })().finally(() => {
      if (startPromiseRef.current === promise) startPromiseRef.current = null
    })
    startPromiseRef.current = promise
    await promise
  }, [ensureElectronMicrophonePermission])

  const takeClip = useCallback(async (): Promise<HoldToRecordTakeResult> => {
    if (startPromiseRef.current) {
      try {
        await startPromiseRef.current
      } catch {
        sessionStartedRef.current = false
        return 'cancelled'
      }
    }
    if (!sessionStartedRef.current) return 'cancelled'
    sessionStartedRef.current = false
    const recorded = await recorderRef.current!.stop()
    setIsListening(false)
    return recorded ?? 'empty'
  }, [])

  const cancel = useCallback(async (): Promise<void> => {
    discardedBeforeStartRef.current = true
    const pending = startPromiseRef.current
    startPromiseRef.current = null
    sessionStartedRef.current = false
    setIsListening(false)
    if (pending) {
      await pending.catch(() => {})
    }
    await recorderRef.current!.cancel()
  }, [])

  const prewarm = useCallback(async (): Promise<void> => {
    try {
      await ensureElectronMicrophonePermission()
      await depsRef.current.prewarmMicrophoneAccess()
    } catch {
      // 按住时再提示
    }
  }, [ensureElectronMicrophonePermission])

  return {
    isListening,
    start,
    takeClip,
    cancel,
    prewarm,
    isSupported: () => isHoldToRecordSupported(),
  }
}