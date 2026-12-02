/**
 * IM 实时会话互斥（通话 / 远程协助），避免会话模块互相依赖。
 * 对应 vue-ui `composables/chatKit/imRealtimeBusy.ts`，语义完全一致。
 */
let callActive = false
let assistActive = false

export function setImCallSessionActive(active: boolean): void {
  callActive = active
}

export function setImRemoteAssistSessionActive(active: boolean): void {
  assistActive = active
}

export function isImCallSessionActive(): boolean {
  return callActive
}

export function isImRemoteAssistSessionActive(): boolean {
  return assistActive
}