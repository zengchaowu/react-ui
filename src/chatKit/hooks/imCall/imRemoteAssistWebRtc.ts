import { fetchImCallIceServers } from '@zengchaowu/shared/functions/chat/api/imCall'
import { readImCallProductName, readImCallText } from './imCallRuntimeConfig'
import {
  coerceRelayedSessionDescription,
  prepareSessionDescriptionForRelay,
  sanitizeRelayedSdp,
  sanitizeSessionDescription,
  sessionDescriptionBody,
} from '@zengchaowu/shared/functions/im/imWebRtcRelaySdp'

/**
 * 远程协助的浏览器侧 WebRTC 原语（屏幕采集 / 建连 / 数据通道 / 轨道绑定）。
 * 对应 vue-ui `composables/chatKit/imRemoteAssist/imRemoteAssistWebRtc.ts`，逐行等价移植。
 * 与原实现的唯一差异：可见错误文案改为读 `chatIm` 域的 key（`readImCallText`），不硬编码中文。
 */

export type RemoteAssistPeerConnectionResult = {
  pc: RTCPeerConnection
  screenStream: MediaStream | null
  controlChannel: RTCDataChannel | null
}

const CONTROL_CHANNEL_LABEL = 'zcw-remote-assist-control'

export {
  coerceRelayedSessionDescription,
  prepareSessionDescriptionForRelay,
  sanitizeRelayedSdp,
  sanitizeSessionDescription,
  sessionDescriptionBody,
}

export async function applyRemoteSessionDescription(
  pc: RTCPeerConnection,
  input: unknown,
  fallbackType: RTCSdpType,
): Promise<RTCSessionDescriptionInit> {
  const normalized = coerceRelayedSessionDescription(input, fallbackType)
  if (!normalized) {
    throw new Error(readImCallText('chatIm.remoteAssist.toast.invalidSdp'))
  }
  await pc.setRemoteDescription(new RTCSessionDescription(normalized))
  return normalized
}

export async function acquireScreenCaptureStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getDisplayMedia) {
    throw new Error(
      readImCallText('chatIm.remoteAssist.toast.screenShareUnsupported', {
        product: readImCallProductName(),
      }),
    )
  }
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 15, max: 30 },
      },
      audio: false,
    })
    if (!stream.getVideoTracks()[0]) {
      for (const track of stream.getTracks()) track.stop()
      throw new Error(readImCallText('chatIm.remoteAssist.toast.noScreenTrack'))
    }
    return stream
  } catch (error) {
    if (error instanceof DOMException) {
      if (error.name === 'NotAllowedError') {
        throw new Error(readImCallText('chatIm.remoteAssist.toast.screenShareDenied'))
      }
      if (error.name === 'AbortError') {
        throw new Error(readImCallText('chatIm.remoteAssist.toast.screenShareCancelled'))
      }
    }
    if (error instanceof Error && error.message.trim()) {
      throw error
    }
    throw new Error(readImCallText('chatIm.remoteAssist.toast.screenShareFailed'))
  }
}

export async function createRemoteAssistPeerConnection(
  role: 'host' | 'viewer',
  screenStream?: MediaStream | null,
): Promise<RemoteAssistPeerConnectionResult> {
  const iceServers = await fetchImCallIceServers()
  const pc = new RTCPeerConnection({ iceServers })

  let controlChannel: RTCDataChannel | null = null
  if (role === 'host') {
    controlChannel = pc.createDataChannel(CONTROL_CHANNEL_LABEL, {
      ordered: true,
    })
    const track = screenStream?.getVideoTracks()[0]
    if (track && screenStream) {
      pc.addTrack(track, screenStream)
    } else {
      throw new Error(readImCallText('chatIm.remoteAssist.toast.screenTrackUnavailable'))
    }
  }

  return { pc, screenStream: screenStream ?? null, controlChannel }
}

export function bindRemoteAssistControlChannel(
  pc: RTCPeerConnection,
  onOpen: (channel: RTCDataChannel) => void,
): void {
  pc.ondatachannel = (event) => {
    if (event.channel.label !== CONTROL_CHANNEL_LABEL) return
    onOpen(event.channel)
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

export function watchTrackEnded(
  track: MediaStreamTrack,
  onEnded: () => void,
): void {
  track.onended = onEnded
}

export function sendControlMessage(
  channel: RTCDataChannel | null | undefined,
  message: unknown,
): void {
  if (!channel || channel.readyState !== 'open') return
  try {
    channel.send(JSON.stringify(message))
  } catch {
    // ignore
  }
}

export function parseControlMessage(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return null
  }
}