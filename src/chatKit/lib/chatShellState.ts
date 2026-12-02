import { useSyncExternalStore } from 'react'

/**
 * Chat 壳层全局可视状态（对应 Vue `composables/chat/chatShellState`）。
 *
 * Vue 侧是两个 `ref`，宿主直接读写 `.value`；React 侧提供
 * - `chatShellHideMobileBottomTabbar` / `chatShellImmersiveMode`：与 `.value` 同形的读写对象，
 *   供命令式代码（壳层编排、事件回调）使用；
 * - `useChatShellHideMobileBottomTabbar()` / `useChatShellImmersiveMode()`：组件内订阅用，
 *   状态变化会触发重渲染。
 */
let hideMobileBottomTabbar = false
let immersiveMode = false

const shellStateListeners = new Set<() => void>()

function emitChatShellStateChange(): void {
  for (const listener of shellStateListeners) listener()
}

/** 订阅壳层状态变化（React `useSyncExternalStore` 订阅源） */
export function subscribeChatShellState(listener: () => void): () => void {
  shellStateListeners.add(listener)
  return () => {
    shellStateListeners.delete(listener)
  }
}

export function getChatShellHideMobileBottomTabbar(): boolean {
  return hideMobileBottomTabbar
}

/** 窄屏下 ChatView 进入会话详情、或「我的」进入设置页时置 true，ChatLayout 据此隐藏底部 Tabbar */
export function setChatShellHideMobileBottomTabbar(value: boolean): void {
  if (hideMobileBottomTabbar === value) return
  hideMobileBottomTabbar = value
  emitChatShellStateChange()
}

export function getChatShellImmersiveMode(): boolean {
  return immersiveMode
}

/** 项目房间等全屏沉浸页：隐藏 ChatLayout 侧栏 / 底栏 */
export function setChatShellImmersiveMode(value: boolean): void {
  if (immersiveMode === value) return
  immersiveMode = value
  emitChatShellStateChange()
}

/** 组件内订阅「是否隐藏窄屏底部 Tabbar」 */
export function useChatShellHideMobileBottomTabbar(): boolean {
  return useSyncExternalStore(
    subscribeChatShellState,
    getChatShellHideMobileBottomTabbar,
    getChatShellHideMobileBottomTabbar,
  )
}

/** 组件内订阅「是否处于沉浸模式」 */
export function useChatShellImmersiveMode(): boolean {
  return useSyncExternalStore(
    subscribeChatShellState,
    getChatShellImmersiveMode,
    getChatShellImmersiveMode,
  )
}

/** 与 Vue `ref.value` 同形的读写对象 */
export const chatShellHideMobileBottomTabbar = {
  get value(): boolean {
    return hideMobileBottomTabbar
  },
  set value(next: boolean) {
    setChatShellHideMobileBottomTabbar(next)
  },
}

/** 与 Vue `ref.value` 同形的读写对象 */
export const chatShellImmersiveMode = {
  get value(): boolean {
    return immersiveMode
  },
  set value(next: boolean) {
    setChatShellImmersiveMode(next)
  },
}