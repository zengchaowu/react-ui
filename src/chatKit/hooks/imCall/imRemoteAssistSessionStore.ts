import { useSyncExternalStore } from 'react'
import type {
  ImRemoteAssistControlMessage,
  ImRemoteAssistHostRole,
} from '@zengchaowu/shared/types/im-remote-assist'
import { showMessage } from '../../../utils/appMessage'
// 注册 chatIm 文案域：readImCallText 才能解析本域 key
import '../../../i18n/domains/chatIm'
import { isImCallDev, readImCallText } from './imCallRuntimeConfig'

/**
 * IM 远程协助会话的「可变单例 + 版本号订阅」层（React 版）。
 *
 * 对应 vue-ui 的 `imRemoteAssistSession` reactive 对象：所有模块内写回统一走 `patchSession`，
 * 订阅者通过 `useSyncExternalStore` 拿到最新版本号后直接读单例字段。
 * 这里只放状态与文案，不含 WebRTC / 信令逻辑。
 */

export type ImRemoteAssistPhase =
  | 'idle'
  | 'outgoing'
  | 'incoming'
  | 'connecting'
  | 'active'

export interface ImRemoteAssistSessionState {
  phase: ImRemoteAssistPhase
  assistId: string
  conversationId: string
  peerUserId: string
  peerLabel: string
  hostRole: ImRemoteAssistHostRole
  hostUserId: string
  isHost: boolean
  isCaller: boolean
  statusText: string
  durationSec: number
  hasRemoteVideo: boolean
  /** 观看方是否已获准远程控制 */
  controlGranted: boolean
  /** 观看方是否正在请求控制 */
  controlPending: boolean
  /** 共享方：等待用户点击后再采集屏幕（浏览器安全策略要求手势） */
  awaitingScreenPick: boolean
  screenPickInProgress: boolean
  /** 共享方：Electron 是否支持注入键鼠 */
  hostCanInjectInput: boolean
  /** 观看方：共享方是否支持远程控制（null=未知） */
  hostRemoteControlAvailable: boolean | null
}

/**
 * 宿主注入的远程协助能力。
 * 组件库已内置屏幕采集与 `RTCDataChannel` 实现，这里保留为可选覆盖接缝：
 * - `beginScreenShare`：宿主接管「选择屏幕并开始共享」（如 Electron 桌面采集）；
 * - `sendControlMessage`：宿主接管控制消息发送（如自定义数据通道）。
 */
export interface ImRemoteAssistHandlers {
  beginScreenShare?: () => void | Promise<void>
  sendControlMessage?: (message: ImRemoteAssistControlMessage) => void
}

export function createInitialState(): ImRemoteAssistSessionState {
  return {
    phase: 'idle',
    assistId: '',
    conversationId: '',
    peerUserId: '',
    peerLabel: '',
    hostRole: 'self',
    hostUserId: '',
    isHost: false,
    isCaller: false,
    statusText: '',
    durationSec: 0,
    hasRemoteVideo: false,
    controlGranted: false,
    controlPending: false,
    awaitingScreenPick: false,
    screenPickInProgress: false,
    hostCanInjectInput: false,
    hostRemoteControlAvailable: null,
  }
}

/** 远程协助会话单例（字段语义与 vue-ui 的 `imRemoteAssistSession` 一一对应） */
export const imRemoteAssistSession: ImRemoteAssistSessionState = createInitialState()

let handlers: ImRemoteAssistHandlers = {}

export function configureImRemoteAssistHandlers(next: ImRemoteAssistHandlers): void {
  handlers = { ...handlers, ...next }
}

export function getImRemoteAssistHandlers(): ImRemoteAssistHandlers {
  return handlers
}

let version = 0
const listeners = new Set<() => void>()

export function notify(): void {
  version += 1
  for (const listener of listeners) listener()
}

export function subscribeImRemoteAssistSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getImRemoteAssistSessionVersion(): number {
  return version
}

/** 组件内订阅远程协助会话；返回的是可变单例，读取字段即最新值。 */
export function useImRemoteAssistSession(): ImRemoteAssistSessionState {
  useSyncExternalStore(
    subscribeImRemoteAssistSession,
    getImRemoteAssistSessionVersion,
    getImRemoteAssistSessionVersion,
  )
  return imRemoteAssistSession
}

export function patchSession(patch: Partial<ImRemoteAssistSessionState>): void {
  Object.assign(imRemoteAssistSession, patch)
  notify()
}

export function showText(
  key: string,
  type: 'info' | 'success' | 'warning' | 'error',
  params?: Record<string, unknown>,
): void {
  const text = readImCallText(key, params)
  if (!text) return
  showMessage(text, type)
}

/** 状态行文案；key 尚未覆盖时返回空对象，避免把宿主写入的 `statusText` 清空 */
export function statusTextOf(
  key: string,
  params?: Record<string, unknown>,
): { statusText?: string } {
  const text = readImCallText(key, params)
  return text ? { statusText: text } : {}
}

export function isAssistParticipatingPhase(): boolean {
  const phase = imRemoteAssistSession.phase
  return phase === 'outgoing' || phase === 'incoming' || phase === 'connecting' || phase === 'active'
}

export function logRemoteAssist(
  level: 'debug' | 'warn',
  message: string,
  detail?: Record<string, unknown>,
): void {
  const payload = { ...snapshotRemoteAssistDebug(), ...detail }
  if (level === 'warn') {
    console.warn(`[ImRemoteAssist] ${message}`, payload)
    return
  }
  if (isImCallDev()) {
    console.debug(`[ImRemoteAssist] ${message}`, payload)
  }
}

/** 诊断快照的跨模块可变标记（Offer / 描述态由媒体层写入） */
export const remoteAssistDebugFlags = {
  hostOfferSent: false,
  hostOfferInFlight: false,
  hostOfferNeededAfterAccept: false,
  remoteDescriptionSet: false,
  socketConnected: false,
}

export function snapshotRemoteAssistDebug(): Record<string, unknown> {
  return {
    phase: imRemoteAssistSession.phase,
    assistId: imRemoteAssistSession.assistId,
    conversationId: imRemoteAssistSession.conversationId,
    isHost: imRemoteAssistSession.isHost,
    isCaller: imRemoteAssistSession.isCaller,
    hostRole: imRemoteAssistSession.hostRole,
    hostOfferSent: remoteAssistDebugFlags.hostOfferSent,
    hostOfferInFlight: remoteAssistDebugFlags.hostOfferInFlight,
    hostOfferNeededAfterAccept: remoteAssistDebugFlags.hostOfferNeededAfterAccept,
    remoteDescriptionSet: remoteAssistDebugFlags.remoteDescriptionSet,
    awaitingScreenPick: imRemoteAssistSession.awaitingScreenPick,
    socketConnected: remoteAssistDebugFlags.socketConnected,
  }
}