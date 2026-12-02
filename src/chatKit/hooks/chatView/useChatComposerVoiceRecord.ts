import { useEffect, useMemo, useRef, useState } from 'react'
import { bucketFrequencyLevels } from '@zengchaowu/ui-shared/components/CwVoiceWaveform/bucketFrequencyLevels'
import { useCommonChatKitText as useCwText } from '../../../i18n/domains/commonChatKit'
import {
  acquireMicrophoneStream,
  formatMicrophoneAccessError,
  isMicrophonePermissionDeniedError,
  prewarmMicrophoneAccess,
} from '../shell/capacitor/microphonePermission'

const MIN_VOICE_DURATION_MS = 800
const BAR_COUNT = 12
const MIN_LEVEL = 0.22

const PREFERRED_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
  'audio/ogg',
]

function pickMediaRecorderMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined
  for (const mime of PREFERRED_MIME_TYPES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime
    } catch {
      // ignore
    }
  }
  return undefined
}

function extensionForMime(mime: string): string {
  const lower = mime.toLowerCase()
  if (lower.includes('mp4') || lower.includes('m4a')) return 'm4a'
  if (lower.includes('ogg')) return 'ogg'
  return 'webm'
}

type ZcwChatElectronMicApi = {
  ensureMicrophoneAccess?: () => Promise<{ ok: boolean; error?: string }>
}

function getElectronMicApi(): ZcwChatElectronMicApi | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as Window & { zcwShell?: ZcwChatElectronMicApi }).zcwShell
}

async function ensureElectronMicrophonePermission(permissionDeniedHint: string): Promise<void> {
  const electron = getElectronMicApi()
  if (!electron?.ensureMicrophoneAccess) return
  const res = await electron.ensureMicrophoneAccess()
  if (!res.ok) {
    throw new Error(res.error?.trim() || permissionDeniedHint)
  }
}

export type ChatComposerVoiceRecordResult = {
  file: File
  durationMs: number
  previewUrl: string
}

interface VoiceRecordSessionState {
  mediaRecorder: MediaRecorder | null
  mediaStream: MediaStream | null
  audioContext: AudioContext | null
  analyserNode: AnalyserNode | null
  rafId: number
  freqBuffer: Uint8Array<ArrayBuffer> | null
  smoothed: number[]
  chunks: Blob[]
  startedAt: number
  stopResolve: ((value: ChatComposerVoiceRecordResult | null) => void) | null
  startPromise: Promise<void> | null
  discardedBeforeStart: boolean
}

function createSessionState(): VoiceRecordSessionState {
  return {
    mediaRecorder: null,
    mediaStream: null,
    audioContext: null,
    analyserNode: null,
    rafId: 0,
    freqBuffer: null,
    smoothed: Array.from({ length: BAR_COUNT }, () => MIN_LEVEL),
    chunks: [],
    startedAt: 0,
    stopResolve: null,
    startPromise: null,
    discardedBeforeStart: false,
  }
}

export function useChatComposerVoiceRecord() {
  const t = useCwText()
  const tRef = useRef(t)
  tRef.current = t

  const [isRecording, setIsRecording] = useState(false)
  const [waveformLevels, setWaveformLevels] = useState<number[]>(() =>
    Array.from({ length: BAR_COUNT }, () => MIN_LEVEL),
  )

  const stRef = useRef<VoiceRecordSessionState | null>(null)
  if (stRef.current === null) stRef.current = createSessionState()
  const st = stRef.current

  const recordingRef = useRef(false)

  const api = useMemo(() => {
    function patchRecording(next: boolean) {
      recordingRef.current = next
      setIsRecording(next)
    }

    function resetSession() {
      st.mediaRecorder = null
      st.chunks = []
      st.startedAt = 0
      st.stopResolve = null
      patchRecording(false)
    }

    function tickAnalyser() {
      if (!st.analyserNode || !st.freqBuffer) return
      st.analyserNode.getByteFrequencyData(st.freqBuffer)
      const next = bucketFrequencyLevels(st.freqBuffer, BAR_COUNT, MIN_LEVEL, 1)
      for (let i = 0; i < BAR_COUNT; i++) {
        st.smoothed[i] = st.smoothed[i]! * 0.5 + next[i]! * 0.5
      }
      setWaveformLevels([...st.smoothed])
      st.rafId = requestAnimationFrame(tickAnalyser)
    }

    function isSupported(): boolean {
      if (typeof window === 'undefined') return false
      return (
        typeof MediaRecorder !== 'undefined' &&
        Boolean(navigator.mediaDevices?.getUserMedia) &&
        window.isSecureContext
      )
    }

    async function cleanupTracks(): Promise<void> {
      cancelAnimationFrame(st.rafId)
      st.rafId = 0
      st.mediaStream?.getTracks().forEach((track) => track.stop())
      st.mediaStream = null
      st.analyserNode = null
      st.freqBuffer = null
      if (st.audioContext) {
        try {
          await st.audioContext.close()
        } catch {
          // ignore
        }
        st.audioContext = null
      }
      st.smoothed = Array.from({ length: BAR_COUNT }, () => MIN_LEVEL)
      setWaveformLevels([...st.smoothed])
    }

    async function start(): Promise<void> {
      if (recordingRef.current) return
      if (!isSupported()) {
        throw new Error(
          typeof window !== 'undefined' && !window.isSecureContext
            ? tRef.current('commonChatKit.voice.insecureContext')
            : tRef.current('commonChatKit.voice.unsupportedDevice'),
        )
      }

      st.discardedBeforeStart = false
      const promise = (async () => {
        await ensureElectronMicrophonePermission(
          tRef.current('commonChatKit.voice.permissionDenied'),
        )
        await cleanupTracks()
        resetSession()

        try {
          st.mediaStream = await acquireMicrophoneStream(true)
          if (st.discardedBeforeStart) {
            await cleanupTracks()
            return
          }
          const audioContext = new AudioContext()
          st.audioContext = audioContext
          if (audioContext.state === 'suspended') {
            await audioContext.resume()
          }
          st.analyserNode = audioContext.createAnalyser()
          st.analyserNode.fftSize = 256
          st.analyserNode.minDecibels = -90
          st.analyserNode.maxDecibels = -10
          st.analyserNode.smoothingTimeConstant = 0.82
          const source = audioContext.createMediaStreamSource(st.mediaStream)
          source.connect(st.analyserNode)
          st.freqBuffer = new Uint8Array(st.analyserNode.frequencyBinCount)
          st.smoothed = Array.from({ length: BAR_COUNT }, () => MIN_LEVEL)
          tickAnalyser()
        } catch (error) {
          await cleanupTracks()
          if (st.discardedBeforeStart && isMicrophonePermissionDeniedError(error)) {
            return
          }
          throw formatMicrophoneAccessError(error)
        }

        const liveStream = st.mediaStream
        if (st.discardedBeforeStart || !liveStream) {
          await cleanupTracks()
          resetSession()
          return
        }

        const mimeType = pickMediaRecorderMimeType()
        st.chunks = []
        st.startedAt = Date.now()

        try {
          st.mediaRecorder = mimeType
            ? new MediaRecorder(liveStream, { mimeType })
            : new MediaRecorder(liveStream)
        } catch (error) {
          await cleanupTracks()
          throw error instanceof Error
            ? error
            : new Error(tRef.current('commonChatKit.voice.startFailed'))
        }

        st.mediaRecorder.ondataavailable = (event) => {
          if (event.data.size > 0) st.chunks.push(event.data)
        }

        st.mediaRecorder.onerror = () => {
          const resolve = st.stopResolve
          st.stopResolve = null
          void cleanupTracks()
          resetSession()
          resolve?.(null)
        }

        st.mediaRecorder.onstop = () => {
          const resolve = st.stopResolve
          st.stopResolve = null
          const durationMs = Math.max(0, Date.now() - st.startedAt)
          const blobType = st.mediaRecorder?.mimeType || mimeType || 'audio/webm'
          const blob = new Blob(st.chunks, { type: blobType })
          void cleanupTracks()
          resetSession()

          if (!resolve) return
          if (durationMs < MIN_VOICE_DURATION_MS || blob.size <= 0) {
            resolve(null)
            return
          }
          const previewUrl = URL.createObjectURL(blob)
          const file = new File(
            [blob],
            `voice-${Date.now()}.${extensionForMime(blobType)}`,
            { type: blobType },
          )
          resolve({ file, durationMs, previewUrl })
        }

        st.mediaRecorder.start()
        patchRecording(true)
      })().finally(() => {
        if (st.startPromise === promise) st.startPromise = null
      })
      st.startPromise = promise
      await promise
    }

    async function stop(): Promise<ChatComposerVoiceRecordResult | null | undefined> {
      if (st.startPromise) {
        try {
          await st.startPromise
        } catch {
          return undefined
        }
      }
      if (!recordingRef.current && !st.mediaRecorder) return undefined
      if (!st.mediaRecorder || st.mediaRecorder.state === 'inactive') {
        await cleanupTracks()
        resetSession()
        return undefined
      }

      return new Promise<ChatComposerVoiceRecordResult | null>((resolve) => {
        st.stopResolve = resolve
        try {
          st.mediaRecorder?.stop()
        } catch {
          void cleanupTracks()
          resetSession()
          resolve(null)
        }
      })
    }

    async function cancel(): Promise<void> {
      st.discardedBeforeStart = true
      const pending = st.startPromise
      st.startPromise = null
      st.stopResolve = null
      if (pending) {
        await pending.catch(() => {})
      }
      if (st.mediaRecorder && st.mediaRecorder.state !== 'inactive') {
        try {
          st.mediaRecorder.stop()
        } catch {
          // ignore
        }
      }
      st.chunks = []
      await cleanupTracks()
      resetSession()
    }

    async function prewarm(): Promise<void> {
      try {
        await ensureElectronMicrophonePermission(
          tRef.current('commonChatKit.voice.permissionDenied'),
        )
        await prewarmMicrophoneAccess()
      } catch {
        // 按住时再提示
      }
    }

    return {
      isSupported,
      start,
      stop,
      cancel,
      prewarm,
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    return () => {
      void api.cancel()
    }
  }, [api])

  return {
    isRecording,
    waveformLevels,
    start: api.start,
    stop: api.stop,
    cancel: api.cancel,
    prewarm: api.prewarm,
    isSupported: api.isSupported,
    minDurationMs: MIN_VOICE_DURATION_MS,
  }
}