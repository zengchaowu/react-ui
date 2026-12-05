import { setImRemoteAssistSessionActive } from '../imRealtimeBusy'
import { showMessage } from '../../../utils/appMessage'
import { readImCallText } from './imCallRuntimeConfig'
import {
  attachVideoTrackToElement,
  bindRemoteAssistControlChannel,
  closePeerConnection,
  createRemoteAssistPeerConnection,
  stopMediaStream,
} from './imRemoteAssistWebRtc'
import { createRemoteAssistControlChannel } from './imRemoteAssistControlChannel'
import {
  createInitialState,
  imRemoteAssistSession,
  logRemoteAssist,
  notify,
  patchSession,
  remoteAssistDebugFlags,
  showText,
  statusTextOf,
  type ImRemoteAssistSessionState,
} from './imRemoteAssistSessionStore'
import { emitAssist, emitSignal } from './imRemoteAssistSignalEmit'

/**
 * 远程协助的媒体与连接生命周期层：WebRTC 连接、屏幕流、远端画面元素、计时与超时。
 * 状态写回统一走 session store；信令发送走 signal emit，避免与信令绑定层互相引用。
 */

/* ------------------------------ 模块内可变句柄 ------------------------------ */

let peerConnection: RTCPeerConnection | null = null
let screenStream: MediaStream | null = null
let mergedRemoteStream: MediaStream | null = null
let imRemoteAssistRemoteStream: MediaStream | null = null
let remoteVideoEl: HTMLVideoElement | null = null
let remoteVideoTrack: MediaStreamTrack | null = null
let controlChannel: RTCDataChannel | null = null
let durationTimer: ReturnType<typeof setInterval> | null = null
let connectTimeoutTimer: ReturnType<typeof setTimeout> | null = null
const pendingIceCandidates: RTCIceCandidateInit[] = []
let assistClosingIntentionally = false
let viewerAnswerInFlight = false
let acceptInProgress = false

const CONNECT_TIMEOUT_MS = 60_000

export const controlChannelApi = createRemoteAssistControlChannel({
  session: imRemoteAssistSession,
  patch: (patch) => patchSession(patch as Partial<ImRemoteAssistSessionState>),
  getChannel: () => controlChannel,
  setChannel: (channel) => {
    controlChannel = channel
  },
})

/* -------------------------------- 句柄访问 -------------------------------- */

export function getScreenStream(): MediaStream | null {
  return screenStream
}

export function setScreenStream(stream: MediaStream | null): void {
  screenStream = stream
}

export function getPeerConnection(): RTCPeerConnection | null {
  return peerConnection
}

export function isViewerAnswerInFlight(): boolean {
  return viewerAnswerInFlight
}

export function setViewerAnswerInFlight(value: boolean): void {
  viewerAnswerInFlight = value
}

export function isAcceptInProgress(): boolean {
  return acceptInProgress
}

export function setAcceptInProgress(value: boolean): void {
  acceptInProgress = value
}

export function getControlChannel(): RTCDataChannel | null {
  return controlChannel
}

/* -------------------------------- 计时与超时 -------------------------------- */

export function clearConnectTimeout(): void {
  if (connectTimeoutTimer) {
    clearTimeout(connectTimeoutTimer)
    connectTimeoutTimer = null
  }
}

export function startConnectTimeout(): void {
  clearConnectTimeout()
  connectTimeoutTimer = setTimeout(() => {
    if (imRemoteAssistSession.phase !== 'connecting') return
    showText('chatIm.remoteAssist.toast.connectTimeout', 'error')
    endRemoteAssist(true)
  }, CONNECT_TIMEOUT_MS)
}

export function startDurationTimer(): void {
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

export function resetDurationTimer(): void {
  if (durationTimer) {
    clearInterval(durationTimer)
    durationTimer = null
  }
  imRemoteAssistSession.durationSec = 0
}

export function hasDurationTimer(): boolean {
  return durationTimer != null
}

/* -------------------------------- 连接状态 -------------------------------- */

export function markAssistActive(): void {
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

export function failAssist(message: string): void {
  logRemoteAssist('warn', 'failAssist', { reason: message })
  if (message) showMessage(message, 'error')
  endRemoteAssist(true, message)
}

export function reportAssistError(error: unknown, fallbackKey: string): void {
  const message = error instanceof Error ? error.message.trim() : ''
  failAssist(message || readImCallText(fallbackKey))
}

/* -------------------------------- 媒体清理 -------------------------------- */

export function detachPeerConnectionHandlers(pc: RTCPeerConnection | null): void {
  if (!pc) return
  pc.ontrack = null
  pc.onicecandidate = null
  pc.oniceconnectionstatechange = null
  pc.onconnectionstatechange = null
  pc.ondatachannel = null
}

export function cleanupMedia(): void {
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
  remoteAssistDebugFlags.remoteDescriptionSet = false
  assistClosingIntentionally = false
}

export function resetSession(): void {
  resetDurationTimer()
  clearConnectTimeout()
  cleanupMedia()
  Object.assign(imRemoteAssistSession, createInitialState())
  remoteAssistDebugFlags.hostOfferInFlight = false
  remoteAssistDebugFlags.hostOfferNeededAfterAccept = false
  remoteAssistDebugFlags.hostOfferSent = false
  viewerAnswerInFlight = false
  acceptInProgress = false
  setImRemoteAssistSessionActive(false)
  notify()
}

/**
 * 结束协助会话（可先通知对端）。
 *
 * @param notifyPeer 是否向对端发送 cancel / end
 * @param endMessage 结束时附带给对端的说明
 */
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

/* ------------------------------ 媒体元素与流 ------------------------------ */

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

export function bindRemoteVideoElement(el: HTMLVideoElement | null): void {
  remoteVideoEl = el
  if (remoteVideoTrack) {
    attachVideoTrackToElement(el, remoteVideoTrack)
    return
  }
  if (el && el.srcObject !== imRemoteAssistRemoteStream) {
    el.srcObject = imRemoteAssistRemoteStream
  }
}

/** 组件挂载 / 卸载时登记远端画面元素 */
export function registerImRemoteAssistVideoElement(el: HTMLVideoElement | null): void {
  bindRemoteVideoElement(el)
}

export function appendRemoteTrack(track: MediaStreamTrack): void {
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

export async function flushPendingIceCandidates(): Promise<void> {
  if (!peerConnection || !remoteAssistDebugFlags.remoteDescriptionSet) return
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

export function queueIceCandidate(candidate: RTCIceCandidateInit): void {
  pendingIceCandidates.push(candidate)
}

export function isRemoteDescriptionSet(): boolean {
  return remoteAssistDebugFlags.remoteDescriptionSet
}

export function setRemoteDescriptionSet(value: boolean): void {
  remoteAssistDebugFlags.remoteDescriptionSet = value
}

/* -------------------------------- 连接建立 -------------------------------- */

export async function ensurePeerConnection(): Promise<RTCPeerConnection> {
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