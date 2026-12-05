import type { ImRemoteAssistAcceptedPayload } from '@zengchaowu/shared/types/im-remote-assist'
import { resolveRemoteAssistIsHost } from '@zengchaowu/shared/functions/im/imRemoteAssistTargeting'
import { showMessage } from '../../../utils/appMessage'
import { readImCallText } from './imCallRuntimeConfig'
import {
  acquireScreenCaptureStream,
  applyRemoteSessionDescription,
  watchTrackEnded,
} from './imRemoteAssistWebRtc'
import {
  imRemoteAssistSession,
  isAssistParticipatingPhase,
  logRemoteAssist,
  patchSession,
  remoteAssistDebugFlags,
  statusTextOf,
} from './imRemoteAssistSessionStore'
import {
  emitSignal,
  isSameSessionDescription,
  normalizeSessionDescription,
} from './imRemoteAssistSignalEmit'
import {
  endRemoteAssist,
  ensurePeerConnection,
  flushPendingIceCandidates,
  getPeerConnection,
  getScreenStream,
  isRemoteDescriptionSet,
  isViewerAnswerInFlight,
  queueIceCandidate,
  reportAssistError,
  setRemoteDescriptionSet,
  setScreenStream,
  setViewerAnswerInFlight,
  startConnectTimeout,
} from './imRemoteAssistMedia'

/**
 * 远程协助的 SDP 协商层：Offer / Answer / ICE 与「等用户选屏后再发 Offer」的时序。
 * 依赖媒体层（连接与流）与信令发送层，不直接操作 Socket 事件绑定。
 */

/** 确保已采集屏幕流，并绑定「用户在系统层停止共享」的结束回调 */
export async function ensureScreenStream(): Promise<MediaStream> {
  const existing = getScreenStream()
  if (existing?.getVideoTracks()[0]) return existing
  const stream = await acquireScreenCaptureStream()
  setScreenStream(stream)
  bindScreenTrackEnded(stream.getVideoTracks()[0]!)
  return stream
}

function bindScreenTrackEnded(track: MediaStreamTrack): void {
  watchTrackEnded(track, () => {
    showMessage(readImCallText('chatIm.remoteAssist.toast.screenShareStopped'), 'info')
    endRemoteAssist(true, readImCallText('chatIm.remoteAssist.toast.peerStoppedShare'))
  })
}

export async function createAndSendOffer(): Promise<void> {
  if (!imRemoteAssistSession.isHost || remoteAssistDebugFlags.hostOfferInFlight) return
  if (!imRemoteAssistSession.assistId) {
    remoteAssistDebugFlags.hostOfferNeededAfterAccept = true
    return
  }
  const existing = getPeerConnection()
  if (existing) {
    const state = existing.signalingState
    if (state === 'have-local-offer' || isRemoteDescriptionSet() || remoteAssistDebugFlags.hostOfferSent) return
    if (state === 'stable' && existing.localDescription?.type === 'offer') return
  }
  remoteAssistDebugFlags.hostOfferInFlight = true
  remoteAssistDebugFlags.hostOfferNeededAfterAccept = false
  patchSession({
    phase: 'connecting',
    ...statusTextOf('chatIm.remoteAssist.status.connecting'),
  })
  startConnectTimeout()
  try {
    const pc = await ensurePeerConnection()
    if (pc.signalingState === 'have-local-offer' || remoteAssistDebugFlags.hostOfferSent) return
    const offer = await pc.createOffer({
      offerToReceiveAudio: false,
      offerToReceiveVideo: false,
    })
    await pc.setLocalDescription(offer)
    remoteAssistDebugFlags.hostOfferSent = true
    const local = pc.localDescription
    emitSignal('offer', { sdp: local ?? offer })
  } catch (error) {
    remoteAssistDebugFlags.hostOfferSent = false
    reportAssistError(error, 'chatIm.remoteAssist.toast.offerFailed')
  } finally {
    remoteAssistDebugFlags.hostOfferInFlight = false
  }
}

export async function pickScreenAndStartOffer(): Promise<void> {
  if (!imRemoteAssistSession.isHost || imRemoteAssistSession.screenPickInProgress) return
  if (!imRemoteAssistSession.assistId) {
    remoteAssistDebugFlags.hostOfferNeededAfterAccept = true
    patchSession({
      awaitingScreenPick: true,
      ...statusTextOf('chatIm.remoteAssist.status.pickScreen'),
    })
    return
  }

  patchSession({ screenPickInProgress: true, awaitingScreenPick: false })
  try {
    await ensureScreenStream()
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

export function promptHostScreenPick(): void {
  if (!imRemoteAssistSession.isHost) return
  patchSession({
    awaitingScreenPick: true,
    ...statusTextOf('chatIm.remoteAssist.status.pickScreen'),
  })
}

export function scheduleHostOfferIfNeeded(): void {
  if (!imRemoteAssistSession.isHost || !remoteAssistDebugFlags.hostOfferNeededAfterAccept) return
  if (imRemoteAssistSession.phase === 'connecting' || imRemoteAssistSession.phase === 'active') {
    return
  }
  if (getScreenStream()?.getVideoTracks()[0]) {
    void createAndSendOffer()
    return
  }
  promptHostScreenPick()
}

export async function handleRemoteOffer(sdp: unknown): Promise<void> {
  if (imRemoteAssistSession.isHost) return
  const normalized = normalizeSessionDescription(sdp, 'offer')
  if (!normalized) return
  if (isViewerAnswerInFlight()) return

  patchSession({
    phase: 'connecting',
    ...statusTextOf('chatIm.remoteAssist.status.connecting'),
  })
  startConnectTimeout()
  try {
    const pc = await ensurePeerConnection()
    if (pc.localDescription?.type === 'answer') return
    if (
      isRemoteDescriptionSet() &&
      pc.signalingState === 'stable' &&
      isSameSessionDescription(pc.remoteDescription, normalized)
    ) {
      return
    }
    setViewerAnswerInFlight(true)
    await applyRemoteSessionDescription(pc, sdp, 'offer')
    setRemoteDescriptionSet(true)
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
    setViewerAnswerInFlight(false)
  }
}

export async function handleRemoteAnswer(sdp: unknown): Promise<void> {
  const pc = getPeerConnection()
  if (!imRemoteAssistSession.isHost || !pc) return
  const normalized = normalizeSessionDescription(sdp, 'answer')
  if (!normalized) return

  const state = pc.signalingState
  if (state === 'stable') {
    if (isRemoteDescriptionSet() && isSameSessionDescription(pc.remoteDescription, normalized)) {
      return
    }
    return
  }
  if (state !== 'have-local-offer') return
  if (isSameSessionDescription(pc.remoteDescription, normalized)) return

  try {
    await applyRemoteSessionDescription(pc, sdp, 'answer')
    setRemoteDescriptionSet(true)
    await flushPendingIceCandidates()
  } catch (error) {
    reportAssistError(error, 'chatIm.remoteAssist.toast.handshakeFailed')
  }
}

export async function handleRemoteIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
  const pc = getPeerConnection()
  if (!pc || !isRemoteDescriptionSet()) {
    queueIceCandidate(candidate)
    return
  }
  try {
    await pc.addIceCandidate(candidate)
  } catch {
    queueIceCandidate(candidate)
  }
}

export function syncAssistRole(hostUserId?: string): void {
  const patch: Partial<typeof imRemoteAssistSession> = {}
  if (hostUserId) {
    patch.hostUserId = hostUserId
  }
  // 不依赖 localUserId：hostRole=self → 发起方共享；hostRole=peer → 被邀请方共享
  patch.isHost = resolveRemoteAssistIsHost(
    imRemoteAssistSession.hostRole,
    imRemoteAssistSession.isCaller,
  )
  patchSession(patch)
}

export function applyAssistAccepted(payload: ImRemoteAssistAcceptedPayload): void {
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
    remoteAssistDebugFlags.hostOfferNeededAfterAccept = true
    if (
      getScreenStream()?.getVideoTracks()[0] &&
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