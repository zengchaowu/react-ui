import type { ImRemoteAssistSignalType } from '@zengchaowu/shared/types/im-remote-assist'
import {
  coerceRelayedSessionDescription,
  prepareSessionDescriptionForRelay,
  sessionDescriptionBody,
} from './imRemoteAssistWebRtc'
import { ensureImCallSocketConnection, type ImCallSocketLike } from './imCallRuntimeConfig'
import {
  imRemoteAssistSession,
  logRemoteAssist,
  remoteAssistDebugFlags,
  showText,
} from './imRemoteAssistSessionStore'

/**
 * 远程协助的信令发送层：Socket 取用 + `assist_*` 事件派发 + SDP 归一化。
 * 单独成模块，供媒体层与信令绑定层共用，避免两者互相引用。
 */

export function getSocket(): ImCallSocketLike | null {
  const socket = ensureImCallSocketConnection()
  remoteAssistDebugFlags.socketConnected = Boolean(socket?.connected)
  return socket
}

export function emitAssist(event: string, payload: Record<string, unknown>): void {
  const socket = getSocket()
  if (!socket?.connected) {
    logRemoteAssist('warn', 'emit skipped: socket disconnected', { event, payload })
    showText('chatIm.remoteAssist.toast.socketDisconnected', 'warning')
    return
  }
  logRemoteAssist('debug', `emit ${event}`, { event, payload })
  socket.emit(event, payload)
}

export function normalizeSessionDescription(
  sdp: unknown,
  fallbackType: RTCSdpType,
): RTCSessionDescriptionInit | null {
  return coerceRelayedSessionDescription(sdp, fallbackType)
}

export function relaySessionDescription(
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

export function isSameSessionDescription(
  a: RTCSessionDescription | RTCSessionDescriptionInit | null | undefined,
  b: RTCSessionDescriptionInit,
): boolean {
  if (!a?.sdp || !b.sdp) return false
  return a.type === b.type && sessionDescriptionBody(a.sdp) === sessionDescriptionBody(b.sdp)
}

export function emitSignal(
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