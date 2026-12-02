import { useSyncExternalStore } from 'react'
import type {
  ImCallAcceptedPayload,
  ImCallEndedPayload,
  ImCallIncomingPayload,
  ImCallInviteSentPayload,
  ImCallMedia,
  ImCallSignalEventPayload,
  ImCallSignalType,
} from '@zengchaowu/shared/types/im-call'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { prepareSessionDescriptionForRelay } from '@zengchaowu/shared/functions/im/imWebRtcRelaySdp'
import { showMessage } from '../../../utils/appMessage'
// 注册 chatIm 文案域：readImCallText / 组件侧 useChatImText 才能取到本域 key
import '../../../i18n/domains/chatIm'
import {
  ensureImCallSocketConnection,
  readImCallSocket,
  readImCallText,
  type ImCallSocketLike,
} from './imCallRuntimeConfig'
import { isImRemoteAssistSessionActive, setImCallSessionActive } from '../imRealtimeBusy'
import {
  acquireCallLocalMedia,
  acquireVideoTrack,
  attachAudioTrackToElement,
  attachVideoTrackToElement,
  closePeerConnection,
  createCallPeerConnection,
  stopMediaStream,
  watchTrackPlayback,
} from './imCallWebRtc'
import { applyRemoteSessionDescription } from './imRemoteAssistWebRtc'

/**
 * IM 通话会话（React 版）。
 *
 * 对应 vue-ui `composables/chatKit/imCall/useImCallSession.ts`，业务逻辑逐段等价移植：
 * 信令（`call_*` 事件）、WebRTC 建连 / ICE、本地采集与摄像头切换、远端轨道合流、状态回写与计时。
 *
 * 与 Vue 的差异只在框架层：
 * - Vue 的 `reactive` / `shallowRef` 换成「可变单例 + 版本号订阅」，组件用 `useImCallSession()`
 *   （`useSyncExternalStore`）取用，模块内的写回统一走 `patchSession` 触发通知；
 * - socket 用结构类型 `ImCallSocketLike`（宿主注入真实 socket.io `Socket` 实例），不引入 socket.io-client；
 * - 可见文案（状态行 / Toast）读 `chatIm` 域 key（`readImCallText`），不在组件库硬编码中文；
 *   `chatIm` 域暂未覆盖的 key 返回空串，此时不弹 Toast、状态行留空（宿主仍可用
 *   `updateImCallSession({ statusText })` 覆盖）。
 */

export type ImCallPhase = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active'

export type CallCameraFacingMode = 'user' | 'environment'

/** 视频通话：大屏展示 local 或 remote */
export type ImCallMainView = 'remote' | 'local'

export interface ImCallSessionState {
  phase: ImCallPhase
  media: ImCallMedia
  callId: string
  conversationId: string
  peerUserId: string
  peerLabel: string
  isCaller: boolean
  statusText: string
  durationSec: number
  hasLocalVideo: boolean
  hasRemoteVideo: boolean
  isMuted: boolean
  mainView: ImCallMainView
  isCameraOff: boolean
  facingMode: CallCameraFacingMode
}

function createInitialState(): ImCallSessionState {
  return {
    phase: 'idle',
    media: 'audio',
    callId: '',
    conversationId: '',
    peerUserId: '',
    peerLabel: '',
    isCaller: false,
    statusText: '',
    durationSec: 0,
    hasLocalVideo: false,
    hasRemoteVideo: false,
    isMuted: false,
    mainView: 'remote',
    isCameraOff: false,
    facingMode: 'user',
  }
}

/** 通话会话单例（字段语义与 vue-ui 的 `imCallSession` 一一对应） */
export const imCallSession: ImCallSessionState = createInitialState()

let version = 0
const listeners = new Set<() => void>()

function notify(): void {
  version += 1
  for (const listener of listeners) listener()
}

export function subscribeImCallSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getImCallSessionVersion(): number {
  return version
}

/** 组件内订阅通话会话；返回的是可变单例，读取字段即最新值。 */
export function useImCallSession(): ImCallSessionState {
  useSyncExternalStore(
    subscribeImCallSession,
    getImCallSessionVersion,
    getImCallSessionVersion,
  )
  return imCallSession
}

/** 模块内状态写回（Vue 侧直接赋值即触发，React 需显式通知） */
function patchSession(patch: Partial<ImCallSessionState>): void {
  Object.assign(imCallSession, patch)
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
let localStream: MediaStream | null = null
let mergedRemoteStream: MediaStream | null = null
let localPreviewPromise: Promise<void> | null = null
let remoteAudioEl: HTMLMediaElement | null = null
let remoteVideoEl: HTMLVideoElement | null = null
let localVideoEl: HTMLVideoElement | null = null
let remoteVideoTrack: MediaStreamTrack | null = null
let remoteAudioTrack: MediaStreamTrack | null = null
let durationTimer: ReturnType<typeof setInterval> | null = null
let connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null
const pendingIceCandidates: RTCIceCandidateInit[] = []
let remoteDescriptionSet = false
let listenOnlyMode = false
let videoSender: RTCRtpSender | null = null

const CONNECT_TIMEOUT_MS = 45_000

function clearConnectTimeout(): void {
  if (connectTimeoutTimer) {
    clearTimeout(connectTimeoutTimer)
    connectTimeoutTimer = null
  }
}

function startConnectTimeout(): void {
  clearConnectTimeout()
  connectTimeoutTimer = setTimeout(() => {
    if (imCallSession.phase !== 'connecting') return
    showText('chatIm.call.toast.connectTimeout', 'error')
    hangUpCall(true)
  }, CONNECT_TIMEOUT_MS)
}

function startDurationTimer(): void {
  if (durationTimer) {
    clearInterval(durationTimer)
    durationTimer = null
  }
  imCallSession.durationSec = 0
  notify()
  durationTimer = setInterval(() => {
    imCallSession.durationSec += 1
    notify()
  }, 1000)
}

function resetDurationTimer(): void {
  if (durationTimer) {
    clearInterval(durationTimer)
    durationTimer = null
  }
  imCallSession.durationSec = 0
}

function markCallActive(): void {
  if (imCallSession.phase === 'active') return
  clearConnectTimeout()
  patchSession({
    phase: 'active',
    ...statusTextOf(
      listenOnlyMode
        ? imCallSession.media === 'video'
          ? 'chatIm.call.status.activeListenOnlyVideo'
          : 'chatIm.call.status.activeListenOnlyAudio'
        : 'chatIm.call.status.active',
    ),
  })
  startDurationTimer()
  void remoteAudioEl?.play().catch(() => {})
  void remoteVideoEl?.play().catch(() => {})
}

function failCall(message: string): void {
  if (message) showMessage(message, 'error')
  hangUpCall(true)
}

function reportCallError(error: unknown, fallbackKey: string): void {
  const message = error instanceof Error ? error.message.trim() : ''
  failCall(message || readImCallText(fallbackKey))
}

function getSocket(): ImCallSocketLike | null {
  return ensureImCallSocketConnection()
}

function emitCall(event: string, payload: Record<string, unknown>): void {
  const socket = getSocket()
  if (!socket?.connected) {
    showText('chatIm.call.toast.socketDisconnected', 'warning')
    return
  }
  socket.emit(event, payload)
}

function detachPeerConnectionHandlers(pc: RTCPeerConnection | null): void {
  if (!pc) return
  pc.ontrack = null
  pc.onicecandidate = null
  pc.oniceconnectionstatechange = null
  pc.onconnectionstatechange = null
}

function cleanupMedia(): void {
  stopMediaStream(localStream)
  stopMediaStream(mergedRemoteStream)
  localStream = null
  mergedRemoteStream = null
  imCallRemoteStream = null
  imCallLocalStream = null
  localPreviewPromise = null
  remoteVideoTrack = null
  remoteAudioTrack = null
  if (remoteAudioEl) remoteAudioEl.srcObject = null
  if (remoteVideoEl) remoteVideoEl.srcObject = null
  if (localVideoEl) localVideoEl.srcObject = null
  detachPeerConnectionHandlers(peerConnection)
  closePeerConnection(peerConnection)
  peerConnection = null
  videoSender = null
  pendingIceCandidates.length = 0
  remoteDescriptionSet = false
}

function resetSession(): void {
  resetDurationTimer()
  clearConnectTimeout()
  cleanupMedia()
  Object.assign(imCallSession, createInitialState())
  listenOnlyMode = false
  setImCallSessionActive(false)
  notify()
}

/* ------------------------------ 媒体元素与流 ------------------------------ */

let imCallRemoteStream: MediaStream | null = null
let imCallLocalStream: MediaStream | null = null

function attachStreamToElement(
  el: HTMLMediaElement | null,
  stream: MediaStream | null,
): void {
  if (!el) return
  if (el.srcObject !== stream) el.srcObject = stream
}

function bindRemoteAudioElement(el: HTMLMediaElement | null): void {
  remoteAudioEl = el
  if (remoteAudioTrack) {
    attachAudioTrackToElement(el, remoteAudioTrack)
    return
  }
  attachStreamToElement(el, imCallRemoteStream)
}

function bindRemoteVideoElement(el: HTMLVideoElement | null): void {
  remoteVideoEl = el
  if (remoteVideoTrack) {
    attachVideoTrackToElement(el, remoteVideoTrack)
    return
  }
  attachStreamToElement(el, imCallRemoteStream)
}

function bindLocalVideoElement(el: HTMLVideoElement | null): void {
  localVideoEl = el
  const videoTrack = localStream?.getVideoTracks()[0]
  if (videoTrack && imCallSession.hasLocalVideo) {
    attachVideoTrackToElement(el, videoTrack)
    return
  }
  attachStreamToElement(el, null)
}

function syncLocalPreview(): void {
  imCallLocalStream = localStream
  const videoTrack = localStream?.getVideoTracks()[0] ?? null
  const hasVideo =
    Boolean(videoTrack) && videoTrack!.enabled && !imCallSession.isCameraOff
  imCallSession.hasLocalVideo = hasVideo
  if (!hasVideo) {
    if (localVideoEl) localVideoEl.srcObject = null
    notify()
    return
  }
  attachVideoTrackToElement(localVideoEl, videoTrack)
  watchTrackPlayback(videoTrack!, () => {
    attachVideoTrackToElement(localVideoEl, videoTrack)
  })
  notify()
}

/** 宿主注入本地流（对应 Vue 内部维护的 `localStream`） */
export function setImCallLocalStream(stream: MediaStream | null): void {
  localStream = stream
  syncLocalPreview()
}

/** 宿主注入远端合流（对应 Vue 内部维护的 `mergedRemoteStream`） */
export function setImCallRemoteStream(stream: MediaStream | null): void {
  mergedRemoteStream = stream
  imCallRemoteStream = stream
  imCallSession.hasRemoteVideo = Boolean(stream?.getVideoTracks().length)
  bindRemoteAudioElement(remoteAudioEl)
  bindRemoteVideoElement(remoteVideoEl)
  notify()
}

export function getImCallRemoteStream(): MediaStream | null {
  return imCallRemoteStream
}

export function getImCallLocalStream(): MediaStream | null {
  return imCallLocalStream
}

function appendRemoteTrack(track: MediaStreamTrack): void {
  if (!mergedRemoteStream) {
    mergedRemoteStream = new MediaStream()
  }
  if (mergedRemoteStream.getTracks().some((t) => t.id === track.id)) return
  mergedRemoteStream.addTrack(track)
  imCallRemoteStream = mergedRemoteStream

  if (track.kind === 'video') {
    remoteVideoTrack = track
    imCallSession.hasRemoteVideo = true
    attachVideoTrackToElement(remoteVideoEl, track)
    watchTrackPlayback(track, () => {
      attachVideoTrackToElement(remoteVideoEl, track)
    })
  } else if (track.kind === 'audio') {
    remoteAudioTrack = track
    attachAudioTrackToElement(remoteAudioEl, track)
    watchTrackPlayback(track, () => {
      attachAudioTrackToElement(remoteAudioEl, track)
    })
  }
  notify()
  markCallActive()
}

async function prepareLocalVideoPreview(): Promise<void> {
  if (imCallSession.media !== 'video') return
  if (localStream) return
  if (localPreviewPromise) return localPreviewPromise
  localPreviewPromise = (async () => {
    const stream = await acquireCallLocalMedia('video', imCallSession.facingMode)
    if (!stream) {
      patchSession(statusTextOf('chatIm.call.status.noCamera'))
      return
    }
    localStream = stream
    syncLocalPreview()
  })()
  return localPreviewPromise
}

async function ensureLocalVideoPreviewReady(): Promise<void> {
  if (imCallSession.media !== 'video') return
  await prepareLocalVideoPreview()
}

async function flushPendingIceCandidates(): Promise<void> {
  if (!peerConnection || !remoteDescriptionSet) return
  while (pendingIceCandidates.length > 0) {
    const candidate = pendingIceCandidates.shift()
    if (!candidate) continue
    try {
      await peerConnection.addIceCandidate(candidate)
    } catch {
      // ignore invalid candidate ordering
    }
  }
}

async function ensurePeerConnection(): Promise<RTCPeerConnection> {
  if (peerConnection) return peerConnection
  await ensureLocalVideoPreviewReady()
  const created = await createCallPeerConnection(imCallSession.media, localStream)
  peerConnection = created.pc
  localStream = created.localStream
  listenOnlyMode = created.listenOnly
  videoSender = created.videoSender
  syncLocalPreview()

  peerConnection.ontrack = (event) => {
    if (event.track) {
      appendRemoteTrack(event.track)
      return
    }
    const [stream] = event.streams
    if (stream) {
      for (const track of stream.getTracks()) {
        appendRemoteTrack(track)
      }
    }
  }

  peerConnection.onicecandidate = (event) => {
    if (!event.candidate || !imCallSession.callId) return
    emitSignal('ice-candidate', { candidate: event.candidate.toJSON() })
  }

  peerConnection.oniceconnectionstatechange = () => {
    const state = peerConnection?.iceConnectionState
    if (state === 'connected' || state === 'completed') {
      markCallActive()
      return
    }
    if (state === 'failed') {
      failCall(readImCallText('chatIm.call.toast.mediaConnectionFailed'))
    }
  }

  peerConnection.onconnectionstatechange = () => {
    const state = peerConnection?.connectionState
    if (state === 'connected') {
      markCallActive()
    } else if (state === 'failed') {
      failCall(readImCallText('chatIm.call.toast.connectionFailed'))
    } else if (state === 'disconnected') {
      if (imCallSession.phase === 'active') {
        patchSession(statusTextOf('chatIm.call.status.unstable'))
      }
    } else if (state === 'closed') {
      if (imCallSession.phase !== 'idle') {
        hangUpCall(false)
      }
    }
  }

  return peerConnection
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

function emitSignal(
  type: ImCallSignalType,
  extra?: { sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit },
): void {
  if (!imCallSession.callId || imCallSession.phase === 'idle') return
  emitCall('call_signal', {
    callId: imCallSession.callId,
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
  patchSession({ phase: 'connecting', ...statusTextOf('chatIm.call.status.connecting') })
  startConnectTimeout()
  try {
    const pc = await ensurePeerConnection()
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    const local = pc.localDescription
    emitSignal('offer', { sdp: local ?? offer })
  } catch (error) {
    reportCallError(error, 'chatIm.call.toast.offerFailed')
  }
}

async function handleRemoteOffer(sdp: unknown): Promise<void> {
  patchSession({ phase: 'connecting', ...statusTextOf('chatIm.call.status.connecting') })
  startConnectTimeout()
  try {
    await ensureLocalVideoPreviewReady()
    const pc = await ensurePeerConnection()
    await applyRemoteSessionDescription(pc, sdp, 'offer')
    remoteDescriptionSet = true
    await flushPendingIceCandidates()
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    const local = pc.localDescription
    emitSignal('answer', { sdp: local ?? answer })
  } catch (error) {
    reportCallError(error, 'chatIm.call.toast.answerFailed')
  }
}

async function handleRemoteAnswer(sdp: unknown): Promise<void> {
  if (!peerConnection) return
  try {
    await applyRemoteSessionDescription(peerConnection, sdp, 'answer')
    remoteDescriptionSet = true
    await flushPendingIceCandidates()
  } catch (error) {
    reportCallError(error, 'chatIm.call.toast.handshakeFailed')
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

/* -------------------------------- 对外动作 -------------------------------- */

export function startCall(options: {
  conversationId: string
  peerLabel: string
  media: ImCallMedia
}): void {
  if (imCallSession.phase !== 'idle') {
    showText('chatIm.call.toast.alreadyInCall', 'warning')
    return
  }
  if (isImRemoteAssistSessionActive()) {
    showText('chatIm.call.toast.endAssistFirst', 'warning')
    return
  }
  const conversationId = options.conversationId.trim()
  if (!conversationId) return

  patchSession({
    media: options.media,
    phase: 'outgoing',
    conversationId,
    peerLabel: options.peerLabel.trim() || readImCallText('chatIm.call.peerFallback'),
    isCaller: true,
    ...statusTextOf('chatIm.call.status.calling'),
  })

  emitCall('call_invite', { conversationId, media: options.media })

  setImCallSessionActive(true)

  if (options.media === 'video') {
    void prepareLocalVideoPreview()
  }
}

export function startVoiceCall(options: {
  conversationId: string
  peerLabel: string
}): void {
  startCall({ ...options, media: 'audio' })
}

export function startVideoCall(options: {
  conversationId: string
  peerLabel: string
}): void {
  startCall({ ...options, media: 'video' })
}

export function acceptIncomingCall(): void {
  if (imCallSession.phase !== 'incoming' || !imCallSession.callId) return
  emitCall('call_accept', { callId: imCallSession.callId })
  patchSession({ phase: 'connecting', ...statusTextOf('chatIm.call.status.connecting') })
  startConnectTimeout()
  void ensureLocalVideoPreviewReady()
}

export function rejectIncomingCall(): void {
  if (imCallSession.phase !== 'incoming' || !imCallSession.callId) return
  emitCall('call_reject', { callId: imCallSession.callId })
  resetSession()
}

export function cancelOutgoingCall(): void {
  if (imCallSession.phase !== 'outgoing') return
  if (imCallSession.callId) {
    emitCall('call_cancel', { callId: imCallSession.callId })
  }
  resetSession()
}

export function hangUpCall(notifyPeer = true): void {
  const callId = imCallSession.callId
  const phase = imCallSession.phase
  if (notifyPeer && callId && phase !== 'idle') {
    if (phase === 'outgoing') {
      emitCall('call_cancel', { callId })
    } else {
      emitCall('call_end', { callId })
    }
  }
  resetSession()
}

export function toggleCallMainView(): void {
  if (imCallSession.media !== 'video') return
  patchSession({ mainView: imCallSession.mainView === 'remote' ? 'local' : 'remote' })
}

async function replaceLocalVideoTrack(track: MediaStreamTrack | null): Promise<void> {
  const oldTrack = localStream?.getVideoTracks()[0]
  if (oldTrack) {
    localStream?.removeTrack(oldTrack)
    oldTrack.stop()
  }
  if (track) {
    if (!localStream) {
      const audioTrack = (await acquireCallLocalMedia('audio'))?.getAudioTracks()[0]
      localStream = audioTrack
        ? new MediaStream([audioTrack, track])
        : new MediaStream([track])
    } else {
      localStream.addTrack(track)
    }
  }
  if (videoSender) {
    await videoSender.replaceTrack(track)
  }
  syncLocalPreview()
}

export async function toggleCallCamera(): Promise<void> {
  if (imCallSession.media !== 'video') return
  if (imCallSession.isCameraOff) {
    const track = await acquireVideoTrack(imCallSession.facingMode)
    if (!track) {
      showText('chatIm.call.toast.cameraOpenFailed', 'warning')
      return
    }
    patchSession({ isCameraOff: false })
    await replaceLocalVideoTrack(track)
    return
  }
  patchSession({ isCameraOff: true })
  await replaceLocalVideoTrack(null)
}

export async function switchCallCamera(): Promise<void> {
  if (imCallSession.media !== 'video') return
  const next: CallCameraFacingMode =
    imCallSession.facingMode === 'user' ? 'environment' : 'user'
  patchSession({ facingMode: next })
  if (imCallSession.isCameraOff) return
  const track = await acquireVideoTrack(next)
  if (!track) {
    showText('chatIm.call.toast.cameraSwitchFailed', 'warning')
    patchSession({ facingMode: next === 'user' ? 'environment' : 'user' })
    return
  }
  await replaceLocalVideoTrack(track)
}

export function toggleCallMute(): void {
  const track = localStream?.getAudioTracks()[0]
  if (!track) {
    showText('chatIm.call.toast.muteUnavailable', 'warning')
    return
  }
  track.enabled = !track.enabled
  patchSession({ isMuted: !track.enabled })
}

/* ------------------------------ 媒体元素注册 ------------------------------ */

export function registerImCallRemoteAudioElement(el: HTMLMediaElement | null): void {
  bindRemoteAudioElement(el)
}

export function registerImCallRemoteVideoElement(el: HTMLVideoElement | null): void {
  bindRemoteVideoElement(el)
}

export function registerImCallLocalVideoElement(el: HTMLVideoElement | null): void {
  bindLocalVideoElement(el)
}

/** 宿主回写会话状态（信令 / WebRTC 侧驱动或业务 i18n 覆盖 statusText）；`active` 期间自动累计通话时长。 */
export function updateImCallSession(patch: Partial<ImCallSessionState>): void {
  const prevPhase = imCallSession.phase
  Object.assign(imCallSession, patch)
  const phase = imCallSession.phase
  if (phase === 'active' && !durationTimer) startDurationTimer()
  if (phase !== 'active' && prevPhase === 'active') {
    resetDurationTimer()
  }
  notify()
}

export function resetImCallSession(): void {
  resetSession()
}

/* -------------------------------- 信令绑定 -------------------------------- */

const imCallSignalingBound = new WeakSet<ImCallSocketLike>()

export function bindImCallSignaling(socket: ImCallSocketLike): void {
  if (imCallSignalingBound.has(socket)) return
  imCallSignalingBound.add(socket)

  socket.on('call_error', (payload: { message?: string }) => {
    const message = payload.message?.trim()
    const text = message || readImCallText('chatIm.call.toast.callFailed')
    if (text) showMessage(text, 'error')
    resetSession()
  })

  socket.on('call_invite_sent', (payload: ImCallInviteSentPayload) => {
    patchSession({
      callId: payload.callId,
      conversationId: payload.conversationId,
      media: payload.media ?? 'audio',
      phase: 'outgoing',
      ...statusTextOf('chatIm.call.status.calling'),
    })
    setImCallSessionActive(true)
  })

  socket.on('call_incoming', (payload: ImCallIncomingPayload) => {
    if (imCallSession.phase !== 'idle' || isImRemoteAssistSessionActive()) {
      emitCall('call_reject', { callId: payload.callId })
      return
    }
    setImCallSessionActive(true)
    patchSession({
      phase: 'incoming',
      media: payload.media ?? 'audio',
      callId: payload.callId,
      conversationId: payload.conversationId,
      peerUserId: payload.callerId,
      peerLabel: imMessageShortId(payload.callerId),
      isCaller: false,
      ...statusTextOf(
        payload.media === 'video'
          ? 'chatIm.call.status.incomingVideo'
          : 'chatIm.call.status.incomingAudio',
      ),
    })
    if (payload.media === 'video') {
      void prepareLocalVideoPreview()
    }
  })

  socket.on('call_accepted', (payload: ImCallAcceptedPayload) => {
    if (payload.callId !== imCallSession.callId) return
    if (imCallSession.isCaller) {
      void createAndSendOffer()
    } else {
      patchSession({ phase: 'connecting', ...statusTextOf('chatIm.call.status.connecting') })
      startConnectTimeout()
    }
  })

  socket.on('call_signal', (payload: ImCallSignalEventPayload) => {
    if (payload.callId !== imCallSession.callId) return
    if (payload.type === 'offer' && payload.sdp) {
      void handleRemoteOffer(payload.sdp)
      return
    }
    if (payload.type === 'answer' && payload.sdp) {
      void handleRemoteAnswer(payload.sdp)
      return
    }
    if (payload.type === 'ice-candidate' && payload.candidate) {
      void handleRemoteIceCandidate(payload.candidate)
    }
  })

  const onRemoteCallEnded = (payload: ImCallEndedPayload) => {
    if (payload.callId !== imCallSession.callId) return
    const reason = payload.reason
    resetSession()
    if (reason === 'rejected') {
      showText('chatIm.call.toast.rejected', 'info')
    } else if (reason === 'cancelled') {
      showText('chatIm.call.toast.cancelled', 'info')
    } else if (reason === 'ended') {
      showText('chatIm.call.toast.ended', 'info')
    }
  }

  socket.on('call_rejected', onRemoteCallEnded)
  socket.on('call_cancelled', onRemoteCallEnded)
  socket.on('call_ended', onRemoteCallEnded)
}

/** 用当前已注入的 IM Socket 绑定一次信令（幂等；宿主也可直接调 `bindImCallSignaling`） */
export function setupImCallSignaling(): void {
  const socket = readImCallSocket()
  if (socket) bindImCallSignaling(socket)
}