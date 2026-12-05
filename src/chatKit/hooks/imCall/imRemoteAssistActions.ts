import type {
  ImRemoteAssistControlMessage,
  ImRemoteAssistHostRole,
  ImRemoteAssistPeerMachinesPayload,
} from '@zengchaowu/shared/types/im-remote-assist'
import { isImCallSessionActive } from '../imRealtimeBusy'
import { setImRemoteAssistSessionActive } from '../imRealtimeBusy'
import { showMessage } from '../../../utils/appMessage'
import { readImCallText } from './imCallRuntimeConfig'
import {
  getImRemoteAssistHandlers,
  imRemoteAssistSession,
  notify,
  patchSession,
  showText,
  statusTextOf,
  type ImRemoteAssistSessionState,
} from './imRemoteAssistSessionStore'
import { emitAssist, getSocket } from './imRemoteAssistSignalEmit'
import {
  controlChannelApi,
  getControlChannel,
  hasDurationTimer,
  isAcceptInProgress,
  resetDurationTimer,
  resetSession,
  setAcceptInProgress,
  startDurationTimer,
  startConnectTimeout,
} from './imRemoteAssistMedia'
import {
  createAndSendOffer,
  ensureScreenStream,
  pickScreenAndStartOffer,
  syncAssistRole,
} from './imRemoteAssistHandshake'

/**
 * 远程协助的对外动作层：发起 / 接听 / 拒绝 / 取消 / 结束、设备列表查询与远程控制开关。
 * 只做参数校验与状态编排，媒体与协商细节交给 lower 层。
 */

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
  if (isAcceptInProgress()) return
  setAcceptInProgress(true)

  try {
    if (imRemoteAssistSession.isHost) {
      patchSession({ screenPickInProgress: true, awaitingScreenPick: false })
      try {
        await ensureScreenStream()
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
      await createAndSendOffer()
    }
  } finally {
    setAcceptInProgress(false)
  }
}

/** 共享方在用户点击时选择屏幕并开始 WebRTC 协商（须由 click 等手势触发） */
export function beginHostScreenShare(): void {
  const injected = getImRemoteAssistHandlers().beginScreenShare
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
  if (!getControlChannel()) {
    getImRemoteAssistHandlers().sendControlMessage?.(message)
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
  if (phase === 'active' && !hasDurationTimer()) startDurationTimer()
  if (phase !== 'active' && prevPhase === 'active') {
    resetDurationTimer()
  }
  notify()
}

export function resetImRemoteAssistSession(): void {
  resetSession()
}