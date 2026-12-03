import { useSyncExternalStore } from 'react'
import type {
  ImRemoteAssistAcceptedPayload,
  ImRemoteAssistControlMessage,
  ImRemoteAssistEndedPayload,
  ImRemoteAssistHandledElsewherePayload,
  ImRemoteAssistHostRole,
  ImRemoteAssistIncomingPayload,
  ImRemoteAssistInviteSentPayload,
  ImRemoteAssistPeerMachinesPayload,
  ImRemoteAssistSignalEventPayload,
  ImRemoteAssistSignalType,
} from '@zengchaowu/shared/types/im-remote-assist'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { showMessage } from '../../../utils/appMessage'
// 注册 chatIm 文案域：readImCallText 才能解析本域 key
import '../../../i18n/domains/chatIm'
import {
  ensureImCallSocketConnection,
  isImCallDev,
  readImCallProjectMachineId,
  readImCallText,
  type ImCallSocketLike,
} from './imCallRuntimeConfig'
import {
  isImCallSessionActive,
  setImRemoteAssistSessionActive,
} from '../imRealtimeBusy'
import {
  acquireScreenCaptureStream,
  attachVideoTrackToElement,
  bindRemoteAssistControlChannel,
  closePeerConnection,
  coerceRelayedSessionDescription,
  createRemoteAssistPeerConnection,
  prepareSessionDescriptionForRelay,
  applyRemoteSessionDescription,
  sessionDescriptionBody,
  stopMediaStream,
  watchTrackEnded,
} from './imRemoteAssistWebRtc'
import { createRemoteAssistControlChannel } from './imRemoteAssistControlChannel'

/**
 * IM 远程协助会话（React 版）。
 *
 * 对应 vue-ui `composables/chatKit/imRemoteAssist/useImRemoteAssistSession.ts`，业务逻辑逐段等价移植：
 * `assist_*` 信令、WebRTC（host 发offer / viewer 应答）、屏幕共享采集、`RTCDataChannel` 远程控制、
 * 多设备定向接听（targetMachineId）、状态回写与计时。
 *
 * 与 Vue 的差异只在框架层：
 * - `reactive` / `shallowRef` → 「可变单例 + 版本号订阅」（`useImRemoteAssistSession`）；
 *   模块内写回统一走 `patchSession`，控制通道经 `patch` 回调通知订阅者；
 * - socket 用结构类型 `ImCallSocketLike`，不引入 socket.io-client；
 * - 可见文案读 `chatIm` 域 key（`readImCallText`），缺 key 时留空而不是硬编码中文；
 * - Electron 注入键鼠（`readImCallElectronApi`）与屏幕采集仍可被宿主注入覆盖。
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

function createInitialState(): ImRemoteAssistSessionState {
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

let version = 0
const listeners = new Set<() => void>()

function notify(): void {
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

function patchSession(patch: Partial<ImRemoteAssistSessionState>): void {
  Object.assign(imRemoteAssistSession, patch)
  notify()
}

function showText(
  key: string,
  type: 'info' | 'success' | 'warning' | 'error',
  params?: Record<string, unknown>,
): void {
  const text = readImCallText(key, params)
  if (!text) return
  showMessage(text, type)
}

/** 状态行文案；key 尚未覆盖时返回空对象，避免把宿主写入的 `statusText` 清空 */
function statusTextOf(
  key: string,
  params?: Record<string, unknown>,
): { statusText?: string } {
  const text = readImCallText(key, params)
  return text ? { statusText: text } : {}
}

/* ------------------------------ 模块内可变句柄 ------------------------------ */

let peerConnection: RTCPeerConnection | null = null
let screenStream: MediaStream | null = null
let mergedRemoteStream: MediaStream | null = null
let remoteVideoEl: HTMLVideoElement | null = null
let remoteVideoTrack: MediaStreamTrack | null = null
let controlChannel: RTCDataChannel | null = null
let durationTimer: ReturnType<typeof setInterval> | null = null
let connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null
const pendingIceCandidates: RTCIceCandidateInit[] = []
let remoteDescriptionSet = false
let assistClosingIntentionally = false
let hostOfferInFlight = false
let hostOfferNeededAfterAccept = false
let hostOfferSent = false
let viewerAnswerInFlight = false
let acceptInProgress = false
let cachedLocalMachineId: string | null | undefined

const CONNECT_TIMEOUT_MS = 60_000

const controlChannelApi = createRemoteAssistControlChannel({
  session: imRemoteAssistSession,
  patch: (patch) => patchSession(patch as Partial<ImRemoteAssistSessionState>),
  getChannel: () => controlChannel,
  setChannel: (channel) => {
    controlChannel = channel
  },
})

async function resolveLocalMachineId(): Promise<string | null> {
  if (cachedLocalMachineId !== undefined) return cachedLocalMachineId
  try {
    cachedLocalMachineId = await readImCallProjectMachineId()
  } catch {
    cachedLocalMachineId = null
  }
  return cachedLocalMachineId
}

function shouldHandleAssistIncoming(
  payload: ImRemoteAssistIncomingPayload,
  localMachineId: string | null,
): boolean {
  const target = payload.targetMachineId?.trim()
  if (!target) {
    if (payload.hostRole === 'peer') {
      return Boolean(localMachineId)
    }
    return true
  }
  return Boolean(localMachineId && localMachineId === target)
}

function isAssistParticipatingPhase(): boolean {
  const phase = imRemoteAssistSession.phase
  return phase === 'outgoing' || phase === 'incoming' || phase === 'connecting' || phase === 'active'
}

function snapshotRemoteAssistDebug(): Record<string, unknown> {
  return {
    phase: imRemoteAssistSession.phase,
    assistId: imRemoteAssistSession.assistId,
    conversationId: imRemoteAssistSession.conversationId,
    isHost: imRemoteAssistSession.isHost,
    isCaller: imRemoteAssistSession.isCaller,
    hostRole: imRemoteAssistSession.hostRole,
    hostOfferSent,
    hostOfferInFlight,
    hostOfferNeededAfterAccept,
    remoteDescriptionSet,
    awaitingScreenPick: imRemoteAssistSession.awaitingScreenPick,
    socketConnected: Boolean(getSocket()?.connected),
  }
}

function logRemoteAssist(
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

function normalizeSessionDescription(
  sdp: unknown,
  fallbackType: RTCSdpType,
): RTCSessionDescriptionInit | null {
  return coerceRelayedSessionDescription(sdp, fallbackType)
}

function relaySessionDescription(
  desc: RTCSessionDescriptionInit | RTCSessionDescription,
  fallbackType: RTCSdpType,
): RTCSessionDescriptionInit {
  return (
    prepareSessionDescriptionForRelay(desc, fallbackType) ?? {
      type: desc.type === 'answer' ? 'answer' : 'offer',
      sdp: desc.sdp ?? '',
    }
  )
}

function isSameSessionDescription(
  a: RTCSessionDescription | RTCSessionDescriptionInit | null | undefined,
  b: RTCSessionDescriptionInit,
): boolean {
  if (!a?.sdp || !b.sdp) return false
  return a.type === b.type && sessionDescriptionBody(a.sdp) === sessionDescriptionBody(b.sdp)
}

function clearConnectTimeout(): void {
  if (connectTimeoutTimer) {
    clearTimeout(connectTimeoutTimer)
    connectTimeoutTimer = null
  }
}

function startConnectTimeout(): void {
  clearConnectTimeout()
  connectTimeoutTimer = setTimeout(() => {
    if (imRemoteAssistSession.phase !== 'connecting') return
    showText('chatIm.remoteAssist.toast.connectTimeout', 'error')
    endRemoteAssist(true)
  }, CONNECT_TIMEOUT_MS)
}

function startDurationTimer(): void {
  if (durationTimer) {
    clearInterval(durationTimer)
    durationTimer = null
  }
  imRemoteAssistSession.durationSec = 0
  notify()
  durationTimer = setInterval(() => {
    imRemoteAssistSession.durationSec += 1
    notify()
  }, 1000)
}

function resetDurationTimer(): void {
  if (durationTimer) {
    clearInterval(durationTimer)
    durationTimer = null
  }
  imRemoteAssistSession.durationSec = 0
}

function markAssistActive(): void {
  if (imRemoteAssistSession.phase === 'active') return
  clearConnectTimeout()
  patchSession({
    phase: 'active',
    ...statusTextOf(
      imRemoteAssistSession.isHost
        ? 'chatIm.remoteAssist.status.sharing'
        : 'chatIm.remoteAssist.status.viewing',
    ),
  })
  startDurationTimer()
  void remoteVideoEl?.play().catch(() => {})
}

function failAssist(message: string): void {
  logRemoteAssist('warn', 'failAssist', { reason: message })
  if (message) showMessage(message, 'error')
  endRemoteAssist(true, message)
}

function reportAssistError(error: unknown, fallbackKey: string): void {
  const message = error instanceof Error ? error.message.trim() : ''
  failAssist(message || readImCallText(fallbackKey))
}

function getSocket(): ImCallSocketLike | null {
  return ensureImCallSocketConnection()
}

function emitAssist(event: string, payload: Record<string, unknown>): void {
  const socket = getSocket()
  if (!socket?.connected) {
    logRemoteAssist('warn', 'emit skipped: socket disconnected', { event, payload })
    showText('chatIm.remoteAssist.toast.socketDisconnected', 'warning')
    return
  }
  logRemoteAssist('debug', `emit ${event}`, { event, payload })
  socket.emit(event, payload)
}

function detachPeerConnectionHandlers(pc: RTCPeerConnection | null): void {
  if (!pc) return
  pc.ontrack = null
  pc.onicecandidate = null
  pc.oniceconnectionstatechange = null
  pc.onconnectionstatechange = null
  pc.ondatachannel = null
}

function cleanupMedia(): void {
  assistClosingIntentionally = true
  if (screenStream) {
    for (const track of screenStream.getTracks()) {
      track.onended = null
    }
  }
  stopMediaStream(screenStream)
  stopMediaStream(mergedRemoteStream)
  screenStream = null
  mergedRemoteStream = null
  imRemoteAssistRemoteStream = null
  remoteVideoTrack = null
  if (remoteVideoEl) remoteVideoEl.srcObject = null
  controlChannelApi.close()
  detachPeerConnectionHandlers(peerConnection)
  closePeerConnection(peerConnection)
  peerConnection = null
  pendingIceCandidates.length = 0
  remoteDescriptionSet = false
  assistClosingIntentionally = false
}

function resetSession(): void {
  resetDurationTimer()
  clearConnectTimeout()
  cleanupMedia()
  Object.assign(imRemoteAssistSession, createInitialState())
  hostOfferInFlight = false
  hostOfferNeededAfterAccept = false
  hostOfferSent = false
  viewerAnswerInFlight = false
  acceptInProgress = false
  setImRemoteAssistSessionActive(false)
  notify()
}

/* ------------------------------ 媒体元素与流 ------------------------------ */

let imRemoteAssistRemoteStream: MediaStream | null = null

/** 宿主注入远端共享画面（对应 Vue 的 `imRemoteAssistRemoteStream`） */
export function setImRemoteAssistRemoteStream(stream: MediaStream | null): void {
  imRemoteAssistRemoteStream = stream
  imRemoteAssistSession.hasRemoteVideo = Boolean(stream?.getVideoTracks().length)
  if (stream) {
    if (remoteVideoEl && remoteVideoEl.srcObject !== stream) remoteVideoEl.srcObject = stream
    void remoteVideoEl?.play().catch(() => {})
  } else if (remoteVideoEl) {
    remoteVideoEl.srcObject = null
  }
  notify()
}

export function getImRemoteAssistRemoteStream(): MediaStream | null {
  return imRemoteAssistRemoteStream
}

function bindRemoteVideoElement(el: HTMLVideoElement | null): void {
  remoteVideoEl = el
  if (remoteVideoTrack) {
    attachVideoTrackToElement(el, remoteVideoTrack)
    return
  }
  if (el && el.srcObject !== imRemoteAssistRemoteStream) {
    el.srcObject = imRemoteAssistRemoteStream
  }
}

export function registerImRemoteAssistVideoElement(el: HTMLVideoElement | null): void {
  bindRemoteVideoElement(el)
}

function appendRemoteTrack(track: MediaStreamTrack): void {
  if (!mergedRemoteStream) {
    mergedRemoteStream = new MediaStream()
  }
  if (mergedRemoteStream.getTracks().some((t) => t.id === track.id)) return
  mergedRemoteStream.addTrack(track)
  imRemoteAssistRemoteStream = mergedRemoteStream

  if (track.kind === 'video') {
    remoteVideoTrack = track
    imRemoteAssistSession.hasRemoteVideo = true
    attachVideoTrackToElement(remoteVideoEl, track)
  }
  notify()
  markAssistActive()
}

async function flushPendingIceCandidates(): Promise<void> {
  if (!peerConnection || !remoteDescriptionSet) return
  while (pendingIceCandidates.length > 0) {
    const candidate = pendingIceCandidates.shift()
    if (!candidate) continue
    try {
      await peerConnection.addIceCandidate(candidate)
    } catch {
      // ignore
    }
  }
}

async function ensurePeerConnection(): Promise<RTCPeerConnection> {
  if (peerConnection) return peerConnection

  const role = imRemoteAssistSession.isHost ? 'host' : 'viewer'
  if (role === 'host' && !screenStream?.getVideoTracks()[0]) {
    throw new Error(readImCallText('chatIm.remoteAssist.status.pickScreen'))
  }

  const created = await createRemoteAssistPeerConnection(role, screenStream)
  peerConnection = created.pc
  if (created.controlChannel) {
    controlChannelApi.bind(created.controlChannel)
  }
  bindRemoteAssistControlChannel(peerConnection, controlChannelApi.bind)

  peerConnection.ontrack = (event) => {
    if (event.track) {
      appendRemoteTrack(event.track)
      return
    }
    const [stream] = event.streams
    if (stream) {
      for (const t of stream.getTracks()) {
        appendRemoteTrack(t)
      }
    }
  }

  peerConnection.onicecandidate = (event) => {
    if (!event.candidate || !imRemoteAssistSession.assistId) return
    emitSignal('ice-candidate', { candidate: event.candidate.toJSON() })
  }

  peerConnection.oniceconnectionstatechange = () => {
    const state = peerConnection?.iceConnectionState
    if (state === 'connected' || state === 'completed') {
      markAssistActive()
    } else if (state === 'failed') {
      failAssist(readImCallText('chatIm.remoteAssist.toast.mediaConnectionFailed'))
    }
  }

  peerConnection.onconnectionstatechange = () => {
    if (assistClosingIntentionally) return
    const state = peerConnection?.connectionState
    if (state === 'connected') {
      markAssistActive()
    } else if (state === 'failed') {
      failAssist(readImCallText('chatIm.remoteAssist.toast.connectionFailed'))
    } else if (state === 'disconnected') {
      if (imRemoteAssistSession.phase === 'active') {
        patchSession(statusTextOf('chatIm.remoteAssist.status.unstable'))
      }
    }
  }

  return peerConnection
}

function emitSignal(
  type: ImRemoteAssistSignalType,
  extra?: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit },
): void {
  const phase = imRemoteAssistSession.phase
  if (!imRemoteAssistSession.assistId || phase === 'idle' || phase === 'outgoing' || phase === 'incoming') {
    return
  }
  emitAssist('assist_signal', {
    assistId: imRemoteAssistSession.assistId,
    type,
    ...(extra?.sdp
      ? {
          sdp: relaySessionDescription(
            extra.sdp,
            extra.sdp.type === 'answer' ? 'answer' : 'offer',
          ),
        }
      : {}),
    ...(extra?.candidate ? { candidate: extra.candidate } : {}),
  })
}

async function createAndSendOffer(): Promise<void> {
  if (!imRemoteAssistSession.isHost || hostOfferInFlight) return
  if (!imRemoteAssistSession.assistId) {
    hostOfferNeededAfterAccept = true
    return
  }
  if (peerConnection) {
    const state = peerConnection.signalingState
    if (state === 'have-local-offer' || remoteDescriptionSet || hostOfferSent) return
    if (state === 'stable' && peerConnection.localDescription?.type === 'offer') return
  }
  hostOfferInFlight = true
  hostOfferNeededAfterAccept = false
  patchSession({
    phase: 'connecting',
    ...statusTextOf('chatIm.remoteAssist.status.connecting'),
  })
  startConnectTimeout()
  try {
    const pc = await ensurePeerConnection()
    if (pc.signalingState === 'have-local-offer' || hostOfferSent) return
    const offer = await pc.createOffer({
      offerToReceiveAudio: false,
      offerToReceiveVideo: false,
    })
    await pc.setLocalDescription(offer)
    hostOfferSent = true
    const local = pc.localDescription
    emitSignal('offer', { sdp: local ?? offer })
  } catch (error) {
    hostOfferSent = false
    reportAssistError(error, 'chatIm.remoteAssist.toast.offerFailed')
  } finally {
    hostOfferInFlight = false
  }
}

function bindScreenTrackEnded(track: MediaStreamTrack): void {
  watchTrackEnded(track, () => {
    showText('chatIm.remoteAssist.toast.screenShareStopped', 'info')
    endRemoteAssist(true, readImCallText('chatIm.remoteAssist.toast.peerStoppedShare'))
  })
}

async function pickScreenAndStartOffer(): Promise<void> {
  if (!imRemoteAssistSession.isHost || imRemoteAssistSession.screenPickInProgress) return
  if (!imRemoteAssistSession.assistId) {
    hostOfferNeededAfterAccept = true
    patchSession({
      awaitingScreenPick: true,
      ...statusTextOf('chatIm.remoteAssist.status.pickScreen'),
    })
    return
  }

  patchSession({ screenPickInProgress: true, awaitingScreenPick: false })
  try {
    if (!screenStream?.getVideoTracks()[0]) {
      screenStream = await acquireScreenCaptureStream()
      bindScreenTrackEnded(screenStream.getVideoTracks()[0]!)
    }
    await createAndSendOffer()
  } catch (error) {
    patchSession({
      awaitingScreenPick: true,
      ...statusTextOf('chatIm.remoteAssist.status.pickScreen'),
    })
    const message = error instanceof Error ? error.message.trim() : ''
    const text = message || readImCallText('chatIm.remoteAssist.toast.screenShareFailed')
    if (text) showMessage(text, 'error')
  } finally {
    patchSession({ screenPickInProgress: false })
  }
}

function promptHostScreenPick(): void {
  if (!imRemoteAssistSession.isHost) return
  patchSession({
    awaitingScreenPick: true,
    ...statusTextOf('chatIm.remoteAssist.status.pickScreen'),
  })
}

function scheduleHostOfferIfNeeded(): void {
  if (!imRemoteAssistSession.isHost || !hostOfferNeededAfterAccept) return
  if (imRemoteAssistSession.phase === 'connecting' || imRemoteAssistSession.phase === 'active') {
    return
  }
  if (screenStream?.getVideoTracks()[0]) {
    void createAndSendOffer()
    return
  }
  promptHostScreenPick()
}

async function handleRemoteOffer(sdp: unknown): Promise<void> {
  if (imRemoteAssistSession.isHost) return
  const normalized = normalizeSessionDescription(sdp, 'offer')
  if (!normalized) return
  if (viewerAnswerInFlight) return

  patchSession({
    phase: 'connecting',
    ...statusTextOf('chatIm.remoteAssist.status.connecting'),
  })
  startConnectTimeout()
  try {
    const pc = await ensurePeerConnection()
    if (pc.localDescription?.type === 'answer') return
    if (
      remoteDescriptionSet &&
      pc.signalingState === 'stable' &&
      isSameSessionDescription(pc.remoteDescription, normalized)
    ) {
      return
    }
    viewerAnswerInFlight = true
    await applyRemoteSessionDescription(pc, sdp, 'offer')
    remoteDescriptionSet = true
    await flushPendingIceCandidates()
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    if (imRemoteAssistSession.isHost) {
      logRemoteAssist('warn', 'blocked answer emit: local is host')
      return
    }
    const local = pc.localDescription
    emitSignal('answer', { sdp: local ?? answer })
  } catch (error) {
    reportAssistError(error, 'chatIm.remoteAssist.toast.answerFailed')
  } finally {
    viewerAnswerInFlight = false
  }
}

async function handleRemoteAnswer(sdp: unknown): Promise<void> {
  if (!imRemoteAssistSession.isHost || !peerConnection) return
  const normalized = normalizeSessionDescription(sdp, 'answer')
  if (!normalized) return

  const state = peerConnection.signalingState
  if (state === 'stable') {
    if (
      remoteDescriptionSet &&
      isSameSessionDescription(peerConnection.remoteDescription, normalized)
    ) {
      return
    }
    return
  }
  if (state !== 'have-local-offer') return
  if (isSameSessionDescription(peerConnection.remoteDescription, normalized)) return

  try {
    await applyRemoteSessionDescription(peerConnection, sdp, 'answer')
    remoteDescriptionSet = true
    await flushPendingIceCandidates()
  } catch (error) {
    reportAssistError(error, 'chatIm.remoteAssist.toast.handshakeFailed')
  }
}

async function handleRemoteIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
  if (!peerConnection || !remoteDescriptionSet) {
    pendingIceCandidates.push(candidate)
    return
  }
  try {
    await peerConnection.addIceCandidate(candidate)
  } catch {
    pendingIceCandidates.push(candidate)
  }
}

function syncAssistRole(hostUserId?: string): void {
  const patch: Partial<ImRemoteAssistSessionState> = {}
  if (hostUserId) {
    patch.hostUserId = hostUserId
  }
  // 不依赖 localUserId：hostRole=self → 发起方共享；hostRole=peer → 被邀请方共享
  patch.isHost =
    imRemoteAssistSession.hostRole === 'self'
      ? imRemoteAssistSession.isCaller
      : !imRemoteAssistSession.isCaller
  patchSession(patch)
}

function applyAssistAccepted(payload: ImRemoteAssistAcceptedPayload): void {
  const acceptedId = String(payload.assistId ?? '').trim()
  if (!acceptedId) return
  if (!isAssistParticipatingPhase()) {
    logRemoteAssist('debug', 'assist_accepted ignored on idle duplicate tab', { acceptedId })
    return
  }
  if (
    imRemoteAssistSession.assistId &&
    imRemoteAssistSession.assistId !== acceptedId
  ) {
    return
  }
  patchSession({
    assistId: acceptedId,
    ...(payload.conversationId ? { conversationId: payload.conversationId } : {}),
  })
  syncAssistRole(payload.hostUserId)
  if (imRemoteAssistSession.isHost) {
    hostOfferNeededAfterAccept = true
    if (
      screenStream?.getVideoTracks()[0] &&
      (imRemoteAssistSession.phase === 'connecting' ||
        imRemoteAssistSession.phase === 'active')
    ) {
      return
    }
    promptHostScreenPick()
    return
  }
  if (imRemoteAssistSession.phase !== 'connecting' && imRemoteAssistSession.phase !== 'active') {
    patchSession({
      phase: 'connecting',
      ...statusTextOf('chatIm.remoteAssist.status.connecting'),
    })
    startConnectTimeout()
  }
}

/* -------------------------------- 对外动作 -------------------------------- */

/** 保留 API；角色已由 hostRole + isCaller 判定 */
export function setRemoteAssistLocalUserId(_userId: string): void {
  // no-op
}

export function startRemoteAssist(options: {
  conversationId: string
  peerLabel: string
  hostRole: ImRemoteAssistHostRole
  targetMachineId?: string
}): void {
  if (imRemoteAssistSession.phase !== 'idle') {
    showText('chatIm.remoteAssist.toast.alreadyActive', 'warning')
    return
  }
  if (isImCallSessionActive()) {
    showText('chatIm.remoteAssist.toast.endCallFirst', 'warning')
    return
  }
  const conversationId = options.conversationId.trim()
  if (!conversationId) return

  patchSession({
    hostRole: options.hostRole,
    phase: 'outgoing',
    conversationId,
    peerLabel: options.peerLabel.trim() || readImCallText('chatIm.remoteAssist.peerFallback'),
    isCaller: true,
    ...statusTextOf(
      options.hostRole === 'self'
        ? 'chatIm.remoteAssist.status.waitingAcceptSelf'
        : 'chatIm.remoteAssist.status.waitingAcceptPeer',
    ),
  })
  syncAssistRole()

  setImRemoteAssistSessionActive(true)
  emitAssist('assist_invite', {
    conversationId,
    hostRole: options.hostRole,
    ...(options.targetMachineId?.trim()
      ? { targetMachineId: options.targetMachineId.trim() }
      : {}),
  })
}

export function fetchAssistPeerMachines(
  conversationId: string,
): Promise<ImRemoteAssistPeerMachinesPayload | null> {
  const cid = conversationId.trim()
  if (!cid) return Promise.resolve(null)
  const socket = getSocket()
  if (!socket?.connected) {
    showText('chatIm.remoteAssist.toast.peerMachinesUnavailable', 'warning')
    return Promise.resolve(null)
  }

  return new Promise((resolve) => {
    let settled = false
    const finish = (payload: ImRemoteAssistPeerMachinesPayload | null) => {
      if (settled) return
      settled = true
      socket.off('assist_peer_machines', onResult)
      socket.off('assist_error', onError)
      resolve(payload)
    }
    const onResult = (payload: ImRemoteAssistPeerMachinesPayload) => {
      finish(payload)
    }
    const onError = (payload: { event?: string }) => {
      if (payload.event !== 'assist_peer_machines') return
      finish(null)
    }

    socket.on('assist_peer_machines', onResult)
    socket.on('assist_error', onError)
    socket.emit('assist_peer_machines', { conversationId: cid })

    setTimeout(() => finish(null), 12_000)
  })
}

export async function acceptIncomingRemoteAssist(): Promise<void> {
  if (imRemoteAssistSession.phase !== 'incoming' || !imRemoteAssistSession.assistId) return
  if (acceptInProgress) return
  acceptInProgress = true

  try {
    if (imRemoteAssistSession.isHost) {
      patchSession({ screenPickInProgress: true, awaitingScreenPick: false })
      try {
        screenStream = await acquireScreenCaptureStream()
        bindScreenTrackEnded(screenStream.getVideoTracks()[0]!)
      } catch (error) {
        patchSession({
          awaitingScreenPick: true,
          ...statusTextOf('chatIm.remoteAssist.status.pickScreen'),
        })
        const message = error instanceof Error ? error.message.trim() : ''
        const text = message || readImCallText('chatIm.remoteAssist.toast.screenShareFailed')
        if (text) showMessage(text, 'error')
        return
      } finally {
        patchSession({ screenPickInProgress: false })
      }
    }

    emitAssist('assist_accept', { assistId: imRemoteAssistSession.assistId })
    patchSession({
      phase: 'connecting',
      ...statusTextOf('chatIm.remoteAssist.status.connecting'),
    })
    startConnectTimeout()

    if (imRemoteAssistSession.isHost) {
      hostOfferNeededAfterAccept = true
      void createAndSendOffer()
    }
  } finally {
    acceptInProgress = false
  }
}

/** 共享方在用户点击时选择屏幕并开始 WebRTC 协商（须由 click 等手势触发） */
export function beginHostScreenShare(): void {
  const injected = handlers.beginScreenShare
  if (injected) {
    patchSession({ awaitingScreenPick: false, screenPickInProgress: true })
    void Promise.resolve(injected())
      .catch(() => {})
      .finally(() => {
        patchSession({ screenPickInProgress: false })
      })
    return
  }
  void pickScreenAndStartOffer()
}

export function rejectIncomingRemoteAssist(): void {
  if (imRemoteAssistSession.phase !== 'incoming' || !imRemoteAssistSession.assistId) return
  emitAssist('assist_reject', { assistId: imRemoteAssistSession.assistId })
  resetSession()
}

export function cancelOutgoingRemoteAssist(): void {
  if (imRemoteAssistSession.phase !== 'outgoing') return
  if (imRemoteAssistSession.assistId) {
    emitAssist('assist_cancel', { assistId: imRemoteAssistSession.assistId })
  }
  resetSession()
}

export function endRemoteAssist(notifyPeer = true, endMessage?: string): void {
  const assistId = imRemoteAssistSession.assistId
  const phase = imRemoteAssistSession.phase
  logRemoteAssist('debug', 'endRemoteAssist', { notifyPeer, endMessage, assistId, phase })
  if (notifyPeer && assistId && phase !== 'idle') {
    if (phase === 'outgoing') {
      emitAssist('assist_cancel', { assistId })
    } else {
      emitAssist('assist_end', {
        assistId,
        ...(endMessage?.trim() ? { message: endMessage.trim() } : {}),
      })
    }
  }
  resetSession()
}

export function requestRemoteControl(): void {
  controlChannelApi.request()
}

export function grantRemoteControl(): void {
  controlChannelApi.grant()
}

export function denyRemoteControl(): void {
  controlChannelApi.deny()
}

export function revokeRemoteControl(): void {
  controlChannelApi.revoke()
}

export function sendRemoteControlMessage(message: ImRemoteAssistControlMessage): void {
  if (!controlChannel) {
    handlers.sendControlMessage?.(message)
    return
  }
  controlChannelApi.send(message)
}

/** 宿主回写会话状态（信令 / WebRTC 侧驱动或业务 i18n 覆盖 statusText）；`active` 期间自动累计协助时长。 */
export function updateImRemoteAssistSession(
  patch: Partial<ImRemoteAssistSessionState>,
): void {
  const prevPhase = imRemoteAssistSession.phase
  Object.assign(imRemoteAssistSession, patch)
  const phase = imRemoteAssistSession.phase
  if (phase === 'active' && !durationTimer) startDurationTimer()
  if (phase !== 'active' && prevPhase === 'active') {
    resetDurationTimer()
  }
  notify()
}

export function resetImRemoteAssistSession(): void {
  resetSession()
}

/* -------------------------------- 信令绑定 -------------------------------- */

const imRemoteAssistSignalingBound = new WeakSet<ImCallSocketLike>()

export function bindImRemoteAssistSignaling(socket: ImCallSocketLike): void {
  if (imRemoteAssistSignalingBound.has(socket)) return
  imRemoteAssistSignalingBound.add(socket)
  void resolveLocalMachineId()

  socket.on('assist_error', (payload: { message?: string; event?: string; assistId?: string }) => {
    const rawMessage = payload.message?.trim()
    const isSessionGone = Boolean(rawMessage && /不存在或已结束/.test(rawMessage))
    logRemoteAssist('warn', 'assist_error from server', {
      serverMessage: rawMessage,
      serverEvent: payload.event,
      serverAssistId: payload.assistId,
      isSessionGone,
    })
    const text = isSessionGone
      ? readImCallText('chatIm.remoteAssist.toast.sessionGone')
      : rawMessage || readImCallText('chatIm.remoteAssist.toast.assistFailed')
    if (text) showMessage(text, 'error')
    resetSession()
  })

  socket.on('assist_invite_sent', (payload: ImRemoteAssistInviteSentPayload) => {
    patchSession({
      assistId: payload.assistId,
      conversationId: payload.conversationId,
      hostRole: payload.hostRole ?? 'self',
    })
    syncAssistRole(payload.hostUserId)
    if (
      imRemoteAssistSession.phase !== 'connecting' &&
      imRemoteAssistSession.phase !== 'active'
    ) {
      patchSession({
        phase: 'outgoing',
        ...statusTextOf(
          payload.hostRole === 'self'
            ? 'chatIm.remoteAssist.status.waitingAcceptSelf'
            : 'chatIm.remoteAssist.status.waitingAcceptPeer',
        ),
      })
    }
    setImRemoteAssistSessionActive(true)
    scheduleHostOfferIfNeeded()
  })

  socket.on('assist_incoming', (payload: ImRemoteAssistIncomingPayload) => {
    void resolveLocalMachineId().then((localMachineId) => {
      if (!shouldHandleAssistIncoming(payload, localMachineId)) {
        logRemoteAssist('debug', 'assist_incoming ignored for this device', {
          targetMachineId: payload.targetMachineId,
          localMachineId,
          hostRole: payload.hostRole,
        })
        return
      }
      if (imRemoteAssistSession.phase !== 'idle' || isImCallSessionActive()) {
        emitAssist('assist_reject', { assistId: payload.assistId })
        return
      }
      const peerLabel = imMessageShortId(payload.callerId)
      patchSession({
        phase: 'incoming',
        assistId: payload.assistId,
        conversationId: payload.conversationId,
        hostRole: payload.hostRole ?? 'self',
        peerUserId: payload.callerId,
        peerLabel,
        isCaller: false,
        ...statusTextOf(
          payload.hostRole === 'self'
            ? 'chatIm.remoteAssist.status.incomingRequestAssist'
            : 'chatIm.remoteAssist.status.incomingAssistYou',
          { name: peerLabel },
        ),
      })
      syncAssistRole(payload.hostUserId)
      setImRemoteAssistSessionActive(true)
    })
  })

  socket.on(
    'assist_handled_elsewhere',
    (payload: ImRemoteAssistHandledElsewherePayload) => {
      if (imRemoteAssistSession.phase !== 'incoming') return
      if (payload.assistId !== imRemoteAssistSession.assistId) return
      const label = payload.machineLabel?.trim()
      resetSession()
      if (label) {
        showText('chatIm.remoteAssist.toast.handledElsewhere', 'info', { label })
        return
      }
      showText('chatIm.remoteAssist.toast.handledElsewhereGeneric', 'info')
    },
  )

  socket.on('assist_accepted', (payload: ImRemoteAssistAcceptedPayload) => {
    applyAssistAccepted(payload)
  })

  socket.on('assist_signal', (payload: ImRemoteAssistSignalEventPayload) => {
    if (!isAssistParticipatingPhase()) return
    if (payload.assistId !== imRemoteAssistSession.assistId) return
    if (payload.type === 'offer' && payload.sdp) {
      if (imRemoteAssistSession.isHost) return
      void handleRemoteOffer(payload.sdp)
      return
    }
    if (payload.type === 'answer' && payload.sdp) {
      if (!imRemoteAssistSession.isHost) return
      void handleRemoteAnswer(payload.sdp)
      return
    }
    if (payload.type === 'ice-candidate' && payload.candidate) {
      void handleRemoteIceCandidate(payload.candidate)
    }
  })

  const onRemoteEnded = (payload: ImRemoteAssistEndedPayload) => {
    if (payload.assistId !== imRemoteAssistSession.assistId) return
    const reason = payload.reason
    const peerMessage = payload.message?.trim()
    resetSession()
    if (peerMessage) {
      showMessage(peerMessage, 'info')
      return
    }
    if (reason === 'rejected') {
      showText('chatIm.remoteAssist.toast.rejected', 'info')
    } else if (reason === 'cancelled') {
      showText('chatIm.remoteAssist.toast.cancelled', 'info')
    } else if (reason === 'ended') {
      showText('chatIm.remoteAssist.toast.ended', 'info')
    }
  }

  socket.on('assist_rejected', onRemoteEnded)
  socket.on('assist_cancelled', onRemoteEnded)
  socket.on('assist_ended', onRemoteEnded)
}

/** 用当前已注入的 IM Socket 绑定一次信令（幂等；宿主也可直接调 `bindImRemoteAssistSignaling`） */
export function setupImRemoteAssistSignaling(): void {
  const socket = getSocket()
  if (socket) bindImRemoteAssistSignaling(socket)
}