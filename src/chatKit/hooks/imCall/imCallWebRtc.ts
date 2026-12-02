import type { ImCallMedia } from '@zengchaowu/shared/types/im-call'
import { fetchImCallIceServers } from '@zengchaowu/shared/functions/chat/api/imCall'

/**
 * IM 通话的浏览器侧 WebRTC 原语（采集 / 建连 / 轨道绑定）。
 * 对应 vue-ui `composables/chatKit/imCall/imCallWebRtc.ts`，逐行等价移植：
 * 只依赖浏览器全局 API（`RTCPeerConnection` / `navigator.mediaDevices` / `MediaStream`），无框架依赖。
 */

export type CallPeerConnectionResult = {
  pc: RTCPeerConnection
  localStream: MediaStream | null
  listenOnly: boolean
  videoSender: RTCRtpSender | null
}

export type CallCameraFacingMode = 'user' | 'environment'

const VIDEO_CAPTURE_ATTEMPTS: MediaStreamConstraints[] = [
  { audio: true, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } } },
  { audio: true, video: true },
  { audio: false, video: { facingMode: 'user' } },
  { audio: false, video: true },
]

async function getUserMediaSafe(
  constraints: MediaStreamConstraints,
): Promise<MediaStream | null> {
  if (!navigator.mediaDevices?.getUserMedia) return null
  try {
    return await navigator.mediaDevices.getUserMedia(constraints)
  } catch {
    return null
  }
}

export async function acquireVideoTrack(
  facingMode: CallCameraFacingMode = 'user',
): Promise<MediaStreamTrack | null> {
  const attempts: MediaStreamConstraints[] = [
    {
      audio: false,
      video: {
        facingMode: { ideal: facingMode },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    },
    { audio: false, video: { facingMode: { ideal: facingMode } } },
    { audio: false, video: true },
  ]
  for (const constraints of attempts) {
    const stream = await getUserMediaSafe(constraints)
    const track = stream?.getVideoTracks()[0]
    if (track) {
      stream?.getAudioTracks().forEach((t) => t.stop())
      return track
    }
    stream?.getTracks().forEach((t) => t.stop())
  }
  return null
}

export async function acquireCallLocalMedia(
  media: ImCallMedia,
  facingMode: CallCameraFacingMode = 'user',
): Promise<MediaStream | null> {
  if (media === 'audio') {
    return getUserMediaSafe({ audio: true, video: false })
  }
  const videoTrack = await acquireVideoTrack(facingMode)
  if (videoTrack) {
    const audioStream = await getUserMediaSafe({ audio: true, video: false })
    const audioTrack = audioStream?.getAudioTracks()[0]
    if (audioTrack) {
      return new MediaStream([audioTrack, videoTrack])
    }
    return new MediaStream([videoTrack])
  }
  for (const constraints of VIDEO_CAPTURE_ATTEMPTS) {
    const stream = await getUserMediaSafe(constraints)
    if (stream?.getVideoTracks().length) return stream
    stream?.getTracks().forEach((t) => t.stop())
  }
  return getUserMediaSafe({ audio: true, video: false })
}

async function bindSenderTrack(
  transceiver: RTCRtpTransceiver,
  track: MediaStreamTrack | undefined,
  recvOnlyIfMissing: boolean,
): Promise<boolean> {
  if (track) {
    await transceiver.sender.replaceTrack(track)
    transceiver.direction = 'sendrecv'
    return true
  }
  if (recvOnlyIfMissing) {
    transceiver.direction = 'recvonly'
  }
  return false
}

export async function createCallPeerConnection(
  media: ImCallMedia,
  existingLocalStream?: MediaStream | null,
): Promise<CallPeerConnectionResult> {
  const iceServers = await fetchImCallIceServers()
  const pc = new RTCPeerConnection({ iceServers })

  if (media === 'audio') {
    const localStream = existingLocalStream ?? (await acquireCallLocalMedia('audio'))
    const audioTrack = localStream?.getAudioTracks()[0]
    if (audioTrack && localStream) {
      pc.addTrack(audioTrack, localStream)
      return { pc, localStream, listenOnly: false, videoSender: null }
    }
    pc.addTransceiver('audio', { direction: 'recvonly' })
    return { pc, localStream: null, listenOnly: true, videoSender: null }
  }

  const localStream = existingLocalStream ?? (await acquireCallLocalMedia('video'))
  const audioTransceiver = pc.addTransceiver('audio', { direction: 'sendrecv' })
  const videoTransceiver = pc.addTransceiver('video', { direction: 'sendrecv' })

  const hasAudio = await bindSenderTrack(
    audioTransceiver,
    localStream?.getAudioTracks()[0],
    true,
  )
  await bindSenderTrack(videoTransceiver, localStream?.getVideoTracks()[0], true)

  return {
    pc,
    localStream,
    listenOnly: !hasAudio,
    videoSender: videoTransceiver.sender,
  }
}

export function attachVideoTrackToElement(
  el: HTMLVideoElement | null | undefined,
  track: MediaStreamTrack | null | undefined,
): void {
  if (!el || !track || track.kind !== 'video') return
  el.srcObject = new MediaStream([track])
  void el.play().catch(() => {})
}

export function attachAudioTrackToElement(
  el: HTMLMediaElement | null | undefined,
  track: MediaStreamTrack | null | undefined,
): void {
  if (!el || !track || track.kind !== 'audio') return
  el.srcObject = new MediaStream([track])
  void el.play().catch(() => {})
}

export function attachMediaStreamToElement(
  el: HTMLMediaElement | null | undefined,
  stream: MediaStream | null,
): void {
  if (!el || !stream) return
  const videoTrack = stream.getVideoTracks()[0]
  const audioTrack = stream.getAudioTracks()[0]
  if (el instanceof HTMLVideoElement && videoTrack) {
    attachVideoTrackToElement(el, videoTrack)
    return
  }
  if (audioTrack) {
    attachAudioTrackToElement(el, audioTrack)
  } else {
    el.srcObject = stream
    void el.play().catch(() => {})
  }
}

export function stopMediaStream(stream: MediaStream | null | undefined): void {
  if (!stream) return
  for (const track of stream.getTracks()) {
    track.stop()
  }
}

export function closePeerConnection(pc: RTCPeerConnection | null | undefined): void {
  if (!pc) return
  try {
    pc.close()
  } catch {
    // ignore
  }
}

export function watchTrackPlayback(
  track: MediaStreamTrack,
  onReady: () => void,
): void {
  const notify = () => onReady()
  track.onunmute = notify
  track.onended = notify
  if (!track.muted) notify()
}