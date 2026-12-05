import type {
  ImRemoteAssistAcceptedPayload,
  ImRemoteAssistEndedPayload,
  ImRemoteAssistHandledElsewherePayload,
  ImRemoteAssistIncomingPayload,
  ImRemoteAssistInviteSentPayload,
  ImRemoteAssistSignalEventPayload,
} from '@zengchaowu/shared/types/im-remote-assist'
import { shouldHandleRemoteAssistIncoming } from '@zengchaowu/shared/functions/im/imRemoteAssistTargeting'
import { imMessageShortId } from '@zengchaowu/shared/functions/im/imMessageDisplayMap'
import { showMessage } from '../../../utils/appMessage'
import { isImCallSessionActive, setImRemoteAssistSessionActive } from '../imRealtimeBusy'
import {
  readImCallProjectMachineId,
  readImCallText,
  type ImCallSocketLike,
} from './imCallRuntimeConfig'
import {
  imRemoteAssistSession,
  isAssistParticipatingPhase,
  logRemoteAssist,
  patchSession,
  showText,
  statusTextOf,
} from './imRemoteAssistSessionStore'
import { emitAssist, getSocket } from './imRemoteAssistSignalEmit'
import { resetSession } from './imRemoteAssistMedia'
import {
  applyAssistAccepted,
  handleRemoteAnswer,
  handleRemoteIceCandidate,
  handleRemoteOffer,
  scheduleHostOfferIfNeeded,
  syncAssistRole,
} from './imRemoteAssistHandshake'

/**
 * 远程协助的 Socket 事件绑定层：把 `assist_*` 事件翻译成 store 写回与协商动作。
 * 每个 socket 只绑定一次（WeakSet 去重），宿主也可直接调用 `bindImRemoteAssistSignaling`。
 */

let cachedLocalMachineId: string | null | undefined

async function resolveLocalMachineId(): Promise<string | null> {
  if (cachedLocalMachineId !== undefined) return cachedLocalMachineId
  try {
    cachedLocalMachineId = await readImCallProjectMachineId()
  } catch {
    cachedLocalMachineId = null
  }
  return cachedLocalMachineId
}

function registerAssistErrorHandler(socket: ImCallSocketLike): void {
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
}

function registerInviteSentHandler(socket: ImCallSocketLike): void {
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
}

function registerIncomingHandler(socket: ImCallSocketLike): void {
  socket.on('assist_incoming', (payload: ImRemoteAssistIncomingPayload) => {
    void resolveLocalMachineId().then((localMachineId) => {
      if (!shouldHandleRemoteAssistIncoming(payload, localMachineId)) {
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
}

function registerHandledElsewhereHandler(socket: ImCallSocketLike): void {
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
}

function registerSignalHandler(socket: ImCallSocketLike): void {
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
}

function registerRemoteEndedHandlers(socket: ImCallSocketLike): void {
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

const imRemoteAssistSignalingBound = new WeakSet<ImCallSocketLike>()

export function bindImRemoteAssistSignaling(socket: ImCallSocketLike): void {
  if (imRemoteAssistSignalingBound.has(socket)) return
  imRemoteAssistSignalingBound.add(socket)
  void resolveLocalMachineId()

  registerAssistErrorHandler(socket)
  registerInviteSentHandler(socket)
  registerIncomingHandler(socket)
  registerHandledElsewhereHandler(socket)
  socket.on('assist_accepted', (payload: ImRemoteAssistAcceptedPayload) => {
    applyAssistAccepted(payload)
  })
  registerSignalHandler(socket)
  registerRemoteEndedHandlers(socket)
}

/** 用当前已注入的 IM Socket 绑定一次信令（幂等；宿主也可直接调 `bindImRemoteAssistSignaling`） */
export function setupImRemoteAssistSignaling(): void {
  const socket = getSocket()
  if (socket) bindImRemoteAssistSignaling(socket)
}