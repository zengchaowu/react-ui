import { readCapacitorRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorRuntimeConfig'
import { loadUniShellBridge } from '../../../lib/uniShellBridge'
import {
  createMicrophoneStreamAccess,
  type MicrophoneConstraintInput,
} from '@zengchaowu/shared/functions/native/microphoneStream'
import {
  formatMicrophoneAccessError as formatMicrophoneAccessErrorBase,
  isMicrophonePermissionDeniedError,
} from '@zengchaowu/shared/functions/native/microphonePermissionError'
import { translateCwText } from '../../../../i18n'
// 副作用：注册 commonChatShell 域文案（本模块不在组件内，只能走 translateCwText）
import '../../../../i18n/domains/commonChatShell'
export { isMicrophonePermissionDeniedError }

/** 壳层麦克风采集适配器（uni-app 等需要走原生插件） */
export type ChatMicrophoneStreamAdapter = (
  constraints: MicrophoneConstraintInput,
) => Promise<MediaStream>

/** 麦克风权限运行时配置：替代库内直接读 import.meta.env 与 Capacitor 判断 */
export type ChatMicrophoneAccessRuntimeConfig = {
  /** 是否原生 App 壳（uni-app / Capacitor / 其它原生容器） */
  isNativeApp?: () => boolean
  /** 权限被拒时的引导文案 */
  permissionDeniedHint?: () => string
  /** 原生采集适配器；提供时优先由壳执行 getUserMedia */
  acquireAdapterStream?: ChatMicrophoneStreamAdapter
}

let microphoneRuntimeConfig: ChatMicrophoneAccessRuntimeConfig = {}

export function configureChatMicrophoneAccessRuntime(
  config: ChatMicrophoneAccessRuntimeConfig,
): void {
  microphoneRuntimeConfig = { ...microphoneRuntimeConfig, ...config }
}

function readEnvString(key: string): string {
  if (typeof import.meta === 'undefined') return ''
  const env = import.meta.env as Record<string, unknown> | undefined
  const value = env?.[key]
  return typeof value === 'string' ? value.trim() : ''
}

/** 构建时由消费方 vite 注入 `import.meta.env.VITE_PRODUCT_NAME` */
const PRODUCT_NAME = readEnvString('VITE_PRODUCT_NAME')
const uniShell = readEnvString('VITE_UNI_SHELL') === 'true'
const uniPlatform = readEnvString('VITE_UNI_PLATFORM')

export function isCapacitorNativeApp(): boolean {
  if (microphoneRuntimeConfig.isNativeApp) {
    return microphoneRuntimeConfig.isNativeApp()
  }
  const { isNativePlatform } = readCapacitorRuntimeConfig()
  return uniShell || (isNativePlatform?.() ?? false)
}

export function microphonePermissionDeniedHint(): string {
  if (microphoneRuntimeConfig.permissionDeniedHint) {
    return microphoneRuntimeConfig.permissionDeniedHint()
  }
  const app = PRODUCT_NAME || translateCwText('commonChatShell.shell.productName')
  const { getPlatform } = readCapacitorRuntimeConfig()
  if (isCapacitorNativeApp()) {
    const platform = getPlatform?.() ?? ''
    if (platform === 'android' || (uniShell && uniPlatform !== 'harmony')) {
      return `未获得麦克风权限。请在系统「设置 → 应用 → ${app} → 权限」中允许「麦克风」，然后重试。`
    }
    if (platform === 'ios') {
      return `未获得麦克风权限。请在系统「设置 → ${app}」中允许「麦克风」，然后重试。`
    }
    if (uniShell && uniPlatform === 'harmony') {
      return `未获得麦克风权限。请在系统「设置 → 应用和服务 → ${app}」中允许麦克风，然后重试。`
    }
    return '未获得麦克风权限，请在系统设置中允许应用使用麦克风后重试。'
  }
  return '麦克风权限可能被此前拒绝，浏览器不会再次弹窗。请点击地址栏左侧的锁/站点图标，将麦克风设为「允许」后刷新页面；或在系统设置中检查麦克风权限。'
}

export function formatMicrophoneAccessError(error: unknown): Error {
  return formatMicrophoneAccessErrorBase(error, {
    permissionDeniedHint: microphonePermissionDeniedHint,
  })
}

function isMicrophoneGranted(state: string): boolean {
  return state === 'granted' || state === 'limited'
}

type SpeechRecognitionPlugin = {
  checkPermissions: () => Promise<{ speechRecognition: string }>
  requestPermissions: () => Promise<{ speechRecognition: string }>
}

async function requestNativeMicrophonePermission(): Promise<void> {
  if (!isCapacitorNativeApp()) return
  if (uniShell) {
    const { callUniPlugin } = await loadUniShellBridge()
    await callUniPlugin('ZcwSpeech', 'requestPermissions')
    return
  }
  const { speechRecognitionSdk } = readCapacitorRuntimeConfig()
  const SpeechRecognition = speechRecognitionSdk as SpeechRecognitionPlugin | undefined
  if (!SpeechRecognition) return
  let status = await SpeechRecognition.checkPermissions()
  if (!isMicrophoneGranted(status.speechRecognition)) {
    status = await SpeechRecognition.requestPermissions()
  }
  if (!isMicrophoneGranted(status.speechRecognition)) {
    throw new Error(microphonePermissionDeniedHint())
  }
}

/** 原生 RECORD_AUDIO：插件缺失时不挡 getUserMedia。 */
async function ensureNativeMicrophonePermission(): Promise<void> {
  if (!isCapacitorNativeApp()) return
  try {
    await requestNativeMicrophonePermission()
  } catch (error) {
    if (error instanceof Error && error.message === microphonePermissionDeniedHint()) {
      throw error
    }
  }
}

/** 组件库只注入壳能力与文案，串行 / 回落 / 补授权重试在 shared */
const microphoneAccess = createMicrophoneStreamAccess({
  acquireAdapterStream: (constraints) => {
    const adapter = microphoneRuntimeConfig.acquireAdapterStream
    if (!adapter) throw new Error('no-shell-adapter')
    return adapter(constraints ?? true)
  },
  getUserMedia:
    typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia
      ? (constraints) =>
          navigator.mediaDevices.getUserMedia(constraints as MediaStreamConstraints)
      : undefined,
  isNativeApp: isCapacitorNativeApp,
  ensureNativePermission: ensureNativeMicrophonePermission,
  formatPermissionDeniedHint: microphonePermissionDeniedHint,
  formatError: formatMicrophoneAccessError,
  unsupportedHint: () => '当前设备不支持麦克风访问',
  wait: (ms) => new Promise<void>((resolve) => window.setTimeout(resolve, ms)),
})

/**
 * 同一时刻只发起一次 getUserMedia。
 * 先借 WebView 弹一次授权；失败后再补原生 RECORD_AUDIO 并重试，避免「允许后又 Permission denied」。
 */
export function acquireMicrophoneStream(
  audio: boolean | MediaTrackConstraints = true,
): Promise<MediaStream> {
  return microphoneAccess.acquire(
    audio as MicrophoneConstraintInput,
  ) as unknown as Promise<MediaStream>
}

/** 语音模式点击时预热，避免按住说话和系统权限弹窗抢指针。 */
export const prewarmMicrophoneAccess = microphoneAccess.prewarm

export function formatCapacitorMicrophoneAccessError(error: unknown): Error {
  return formatMicrophoneAccessError(error)
}