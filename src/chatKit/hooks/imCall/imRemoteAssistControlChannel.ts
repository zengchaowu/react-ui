import type { ImRemoteAssistControlMessage } from '@zengchaowu/shared/types/im-remote-assist'
import { showMessage } from '../../../utils/appMessage'
import {
  readImCallElectronApi,
  readImCallProductName,
  readImCallText,
} from './imCallRuntimeConfig'
import {
  applyRemoteControlOnHost,
  isRemoteAssistControlMessage,
} from './imRemoteAssistControl'
import { parseControlMessage, sendControlMessage } from './imRemoteAssistWebRtc'

/**
 * 远程控制数据通道：能力协商、控制请求 / 授权与键鼠消息转发。
 * 对应 vue-ui `composables/chatKit/imRemoteAssist/imRemoteAssistControlChannel.ts`。
 *
 * React 差异：
 * - 状态写回不再直接赋值（Vue 的 `reactive` 会自动触发），改为经 `patch` 回调通知订阅者；
 * - 可见文案走 `chatIm` 域的 key（`readImCallText`），不硬编码中文。
 */

export interface RemoteAssistControlSessionLike {
  phase: string
  isHost: boolean
  hostCanInjectInput: boolean
  hostRemoteControlAvailable: boolean | null
  controlGranted: boolean
  controlPending: boolean
}

export interface CreateRemoteAssistControlChannelOptions {
  session: RemoteAssistControlSessionLike
  /** 状态写回（React 需显式通知订阅者） */
  patch: (patch: Partial<RemoteAssistControlSessionLike>) => void
  getChannel: () => RTCDataChannel | null
  setChannel: (channel: RTCDataChannel | null) => void
}

function toast(key: string, type: 'info' | 'success' | 'warning' | 'error', params?: Record<string, unknown>): void {
  const text = readImCallText(key, params)
  if (!text) return
  showMessage(text, type)
}

/**
 * 远程控制数据通道：能力协商、控制请求 / 授权与键鼠消息转发。
 */
export function createRemoteAssistControlChannel(
  opts: CreateRemoteAssistControlChannelOptions,
) {
  const { session, patch, getChannel, setChannel } = opts

  function close(): void {
    const channel = getChannel()
    if (channel) {
      try {
        channel.close()
      } catch {
        // ignore
      }
    }
    setChannel(null)
  }

  function bind(channel: RTCDataChannel): void {
    setChannel(channel)
    channel.onopen = () => {
      if (session.isHost) {
        const api = readImCallElectronApi()
        const canInjectInput = Boolean(api?.injectRemoteInput)
        patch({ hostCanInjectInput: canInjectInput })
        sendControlMessage(getChannel(), {
          type: 'host-capability',
          canInjectInput,
        })
      }
    }
    channel.onmessage = (event) => {
      const raw = typeof event.data === 'string' ? event.data : ''
      const parsed = parseControlMessage(raw)
      if (!isRemoteAssistControlMessage(parsed)) return
      void handleMessage(parsed)
    }
  }

  async function handleMessage(message: ImRemoteAssistControlMessage): Promise<void> {
    if (message.type === 'host-capability') {
      if (session.isHost) return
      patch({ hostRemoteControlAvailable: Boolean(message.canInjectInput) })
      return
    }
    if (message.type === 'control-request') {
      if (!session.isHost) return
      if (!session.hostCanInjectInput) {
        toast('chatIm.remoteAssist.toast.desktopRequired', 'warning', {
          product: readImCallProductName(),
        })
        sendControlMessage(getChannel(), {
          type: 'control-denied',
          reason: 'desktop-required',
        })
        return
      }
      patch({ controlPending: true })
      return
    }
    if (message.type === 'control-granted') {
      if (session.isHost) return
      patch({ controlGranted: true, controlPending: false })
      toast('chatIm.remoteAssist.toast.controlGranted', 'success')
      return
    }
    if (message.type === 'control-denied') {
      if (session.isHost) return
      patch({ controlGranted: false, controlPending: false })
      if (message.reason === 'desktop-required') {
        patch({ hostRemoteControlAvailable: false })
        toast('chatIm.remoteAssist.toast.controlDeniedDesktop', 'info', {
          product: readImCallProductName(),
        })
        return
      }
      toast('chatIm.remoteAssist.toast.controlDenied', 'info')
      return
    }
    if (message.type === 'control-revoked') {
      if (session.isHost) return
      patch({ controlGranted: false, controlPending: false })
      toast('chatIm.remoteAssist.toast.controlRevoked', 'info')
      return
    }
    if (session.isHost && session.controlGranted) {
      await applyRemoteControlOnHost(message)
    }
  }

  function request(): void {
    if (!session.isHost && session.phase === 'active') {
      if (session.controlGranted || session.controlPending) return
      if (session.hostRemoteControlAvailable === false) {
        toast('chatIm.remoteAssist.toast.controlUnavailable', 'info')
        return
      }
      patch({ controlPending: true })
      sendControlMessage(getChannel(), { type: 'control-request' })
    }
  }

  function grant(): void {
    if (!session.isHost || session.phase !== 'active') return
    patch({ controlGranted: true, controlPending: false })
    sendControlMessage(getChannel(), { type: 'control-granted' })
  }

  function deny(): void {
    if (!session.isHost) return
    patch({ controlGranted: false, controlPending: false })
    sendControlMessage(getChannel(), { type: 'control-denied' })
  }

  function revoke(): void {
    if (!session.isHost) return
    patch({ controlGranted: false, controlPending: false })
    sendControlMessage(getChannel(), { type: 'control-revoked' })
  }

  function send(message: ImRemoteAssistControlMessage): void {
    if (session.isHost || !session.controlGranted) return
    sendControlMessage(getChannel(), message)
  }

  return { bind, close, handleMessage, request, grant, deny, revoke, send }
}