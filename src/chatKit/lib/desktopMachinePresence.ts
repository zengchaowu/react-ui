import { useSyncExternalStore } from 'react'
import type { WorkCodeRepo } from '@zengchaowu/shared/functions/chat/api/im'

/**
 * IM Socket 的最小订阅能力。
 * 只做纯类型约束，避免 React 侧为一个类型引入 `socket.io-client` 依赖。
 */
export interface DesktopMachinePresenceSocket {
  on: (event: string, handler: (payload: unknown) => void) => unknown
}

/**
 * 桌面机器在线态（对应 Vue `useDesktopMachinePresence`）：
 * IM Socket 推送 `desktop_machines_snapshot` / `desktop_machine_presence`，合并进项目 `machineBindings`。
 *
 * Vue 侧 `desktopMachinePresenceEpoch` 是 ref；React 侧保留同名读写对象 + `useDesktopMachinePresenceEpoch()`。
 */
const onlineByMachineId = new Map<string, boolean>()
const boundPresenceSockets = new WeakSet<DesktopMachinePresenceSocket>()
const presenceListeners = new Set<() => void>()

let presenceEpoch = 0

function bumpPresenceEpoch(): void {
  presenceEpoch += 1
  for (const listener of presenceListeners) listener()
}

function applySnapshot(raw: unknown) {
  if (raw == null || typeof raw !== 'object') return
  const machines = (raw as { machines?: unknown }).machines
  if (!Array.isArray(machines)) return
  for (const item of machines) {
    if (item == null || typeof item !== 'object') continue
    const machineId = String((item as { machineId?: unknown }).machineId ?? '').trim()
    if (!machineId) continue
    onlineByMachineId.set(machineId, !!(item as { online?: unknown }).online)
  }
  bumpPresenceEpoch()
}

function applyPresence(raw: unknown) {
  if (raw == null || typeof raw !== 'object') return
  const machineId = String((raw as { machineId?: unknown }).machineId ?? '').trim()
  if (!machineId) return
  onlineByMachineId.set(machineId, !!(raw as { online?: unknown }).online)
  bumpPresenceEpoch()
}

/** IM Socket：桌面机器在线态快照与增量推送 */
export function bindDesktopMachinePresence(socket: DesktopMachinePresenceSocket): void {
  if (boundPresenceSockets.has(socket)) return
  boundPresenceSockets.add(socket)
  socket.on('desktop_machines_snapshot', applySnapshot)
  socket.on('desktop_machine_presence', applyPresence)
}

export function isDesktopMachineOnline(machineId: string): boolean | undefined {
  const id = machineId.trim()
  if (!id) return undefined
  if (!onlineByMachineId.has(id)) return undefined
  return onlineByMachineId.get(id) ?? false
}

/** 将 Socket 推送的在线态合并进项目 machineBindings（HTTP 快照为初值） */
export function mergeMachinePresenceIntoProject(project: WorkCodeRepo): WorkCodeRepo {
  if (!project.machineBindings?.length) return project
  let changed = false
  const machineBindings = project.machineBindings.map((b) => {
    const live = isDesktopMachineOnline(b.machineId)
    if (live === undefined || live === b.online) return b
    changed = true
    return { ...b, online: live }
  })
  return changed ? { ...project, machineBindings } : project
}

export function mergeMachinePresenceIntoProjects(projects: WorkCodeRepo[]): WorkCodeRepo[] {
  return projects.map(mergeMachinePresenceIntoProject)
}

/** 订阅在线态版本号（React `useSyncExternalStore` 订阅源） */
export function subscribeDesktopMachinePresence(listener: () => void): () => void {
  presenceListeners.add(listener)
  return () => {
    presenceListeners.delete(listener)
  }
}

export function getDesktopMachinePresenceEpoch(): number {
  return presenceEpoch
}

/** 组件内订阅版本号：变化说明在线上线态更新，可据此重算项目列表 */
export function useDesktopMachinePresenceEpoch(): number {
  return useSyncExternalStore(
    subscribeDesktopMachinePresence,
    getDesktopMachinePresenceEpoch,
    getDesktopMachinePresenceEpoch,
  )
}

/** 与 Vue `ref.value` 同形的只读对象（递增以驱动项目列表合并在线态） */
export const desktopMachinePresenceEpoch = {
  get value(): number {
    return presenceEpoch
  },
}