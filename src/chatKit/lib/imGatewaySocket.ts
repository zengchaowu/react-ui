import type { ImNativeShellToolMachineIdPolicy } from '@zengchaowu/shared/functions/im/createBindImNativeShellToolBridge'

/**
 * IM 网关 Socket 的 React 侧绑定层。
 *
 * Vue 在 `composables/chatKit/im/imGatewaySocketSetup` 里直接创建 `socket.io-client` 并维护
 * 三个 `ref`；React 各 app 的建连方式不同（见 `imCallRuntimeConfig` 的说明），因此这里只提供
 * 与 Vue 同名的读写对象 + 连接编排入口，真实建连由宿主通过 `bindImGatewaySocketAccessors` 注入。
 * 未绑定时所有方法均为安全空操作，连接状态为 false。
 */
export interface ImGatewaySocketLike {
  connected?: boolean
  active?: boolean
}

export interface EnsureImGatewaySocketOptions {
  /** 原生 shell 桥在 machineId 不匹配时的策略；Electron 桥同时回包的应用传 'ignore' */
  nativeShellToolMachineIdMismatch?: ImNativeShellToolMachineIdPolicy
  /** 是否绑定桌面壳集成（工具桥 / 机器在线状态 / 桌面通知 / 桌面注册）；独立站可传 false */
  bindDesktopBridges?: boolean
}

export interface ImGatewaySocketAccessors {
  getSocket: () => ImGatewaySocketLike | null
  getConnected?: () => boolean
  getConnecting?: () => boolean
  ensureConnection?: (options?: EnsureImGatewaySocketOptions) => ImGatewaySocketLike | null
  teardown?: () => void
  emitJoinConversation?: (conversationId: string) => void
}

let accessors: ImGatewaySocketAccessors | null = null
let fallbackSocket: ImGatewaySocketLike | null = null
let fallbackConnected = false
let fallbackConnecting = false

const connectionListeners = new Set<() => void>()

function notifyConnectionListeners(): void {
  for (const listener of connectionListeners) listener()
}

/** 订阅连接状态变化（React `useSyncExternalStore` 订阅源） */
export function subscribeImGatewaySocketConnection(listener: () => void): () => void {
  connectionListeners.add(listener)
  return () => {
    connectionListeners.delete(listener)
  }
}

/** 注入宿主建连能力；返回解绑函数（解绑后回到安全空操作） */
export function bindImGatewaySocketAccessors(
  next: ImGatewaySocketAccessors | null,
): () => void {
  accessors = next
  notifyConnectionListeners()
  return () => {
    if (accessors === next) {
      accessors = null
      notifyConnectionListeners()
    }
  }
}

function readSocket(): ImGatewaySocketLike | null {
  return accessors ? accessors.getSocket() : fallbackSocket
}

function readConnected(): boolean {
  if (!accessors) return fallbackConnected
  if (accessors.getConnected) return accessors.getConnected()
  return Boolean(accessors.getSocket()?.connected)
}

function readConnecting(): boolean {
  if (!accessors) return fallbackConnecting
  if (accessors.getConnecting) return accessors.getConnecting()
  const socket = accessors.getSocket()
  return Boolean(socket && !socket.connected && socket.active)
}

/** 当前网关 Socket（与 Vue `imGatewaySocketRef.value` 同形） */
export const imGatewaySocketRef = {
  get value(): ImGatewaySocketLike | null {
    return readSocket()
  },
}

/** 是否已连接（与 Vue `imGatewaySocketConnected.value` 同形） */
export const imGatewaySocketConnected = {
  get value(): boolean {
    return readConnected()
  },
}

/** 是否正在连接（与 Vue `imGatewaySocketConnecting.value` 同形） */
export const imGatewaySocketConnecting = {
  get value(): boolean {
    return readConnecting()
  },
}

/** 创建或复用 IM Socket，并绑定生命周期（幂等）；未绑定宿主时返回 null */
export function ensureImGatewaySocketConnection(
  options: EnsureImGatewaySocketOptions = {},
): ImGatewaySocketLike | null {
  if (!accessors?.ensureConnection) return null
  const socket = accessors.ensureConnection(options)
  fallbackSocket = socket
  notifyConnectionListeners()
  return socket
}

/** 离开聊天壳布局时断开连接 */
export function teardownImGatewaySocket(): void {
  accessors?.teardown?.()
  fallbackSocket = null
  fallbackConnected = false
  fallbackConnecting = false
  notifyConnectionListeners()
}

/** 加入会话并拉取服务端 `conversation_agent_state` 快照（重连 / 切 Tab 时校准） */
export function emitImJoinConversation(conversationId: string | null | undefined): void {
  const cid = String(conversationId ?? '').trim()
  if (!cid) return
  // 本地草稿会话（如 code-workspace 的 cw-draft:）无需向服务端 join
  if (cid.startsWith('cw-draft:')) return
  accessors?.emitJoinConversation?.(cid)
}