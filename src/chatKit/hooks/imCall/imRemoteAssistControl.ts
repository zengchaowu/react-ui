import type { ImRemoteAssistControlMessage } from '@zengchaowu/shared/types/im-remote-assist'
import { readImCallElectronApi } from './imCallRuntimeConfig'

/** 指针坐标归一化到共享画面（0–1），与 vue-ui 的同名实现保持一致。 */
export function normalizePointerEvent(
  event: MouseEvent,
  rect: DOMRectReadOnly,
): { x: number; y: number } {
  const x = rect.width > 0 ? clamp01((event.clientX - rect.left) / rect.width) : 0
  const y = rect.height > 0 ? clamp01((event.clientY - rect.top) / rect.height) : 0
  return { x, y }
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0
  return Math.min(1, Math.max(0, v))
}

export function mouseEventToControlMessage(
  type: 'mousemove' | 'mousedown' | 'mouseup' | 'wheel',
  event: MouseEvent | WheelEvent,
  rect: DOMRectReadOnly,
): ImRemoteAssistControlMessage | null {
  const { x, y } = normalizePointerEvent(event, rect)
  if (type === 'wheel' && event instanceof WheelEvent) {
    return { type: 'wheel', x, y, deltaX: event.deltaX, deltaY: event.deltaY }
  }
  if (type === 'mousemove') {
    return { type: 'mousemove', x, y }
  }
  if (type === 'mousedown') {
    return { type: 'mousedown', x, y, button: event.button }
  }
  if (type === 'mouseup') {
    return { type: 'mouseup', x, y, button: event.button }
  }
  return null
}

export function keyboardEventToControlMessage(
  type: 'keydown' | 'keyup',
  event: KeyboardEvent,
): ImRemoteAssistControlMessage {
  return {
    type,
    key: event.key,
    code: event.code,
    ctrlKey: event.ctrlKey,
    shiftKey: event.shiftKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
  }
}

export function isRemoteAssistControlMessage(
  v: unknown,
): v is ImRemoteAssistControlMessage {
  if (v == null || typeof v !== 'object') return false
  const type = (v as { type?: string }).type
  return typeof type === 'string'
}

/** 共享方（桌面客户端）把控制消息注入本机键鼠 */
export async function applyRemoteControlOnHost(
  message: ImRemoteAssistControlMessage,
): Promise<void> {
  const api = readImCallElectronApi()
  if (!api?.injectRemoteInput) return
  await api.injectRemoteInput(message)
}