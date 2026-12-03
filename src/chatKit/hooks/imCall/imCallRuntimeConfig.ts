import type { ImRemoteAssistControlMessage } from '@zengchaowu/shared/types/im-remote-assist'
import { translateCwText } from '../../../i18n'
// 副作用：注册 commonChatShell 域文案（本模块不在组件内，只能走 translateCwText）
import '../../../i18n/domains/commonChatShell'

/** app 侧 `lib/zcwChatElectron.getZcwChatElectronApi()` 的结构子集（仅远程协助用到的能力） */
export type ImRemoteAssistElectronApi = {
  injectRemoteInput?: (
    message: ImRemoteAssistControlMessage,
  ) => Promise<{ ok: true } | { ok: false; error?: string }>
}

/**
 * socket.io-client `Socket` 的结构子集（vue-ui 直接用 `import type { Socket }`）。
 * react-ui 未安装 socket.io-client，且不允许为纯类型引用新增依赖，故以结构类型承载同样语义：
 * 宿主传入的真实 `Socket` 实例可直接赋值。
 *
 * 信令绑定需要 `on` / `off`（`once` 可选）；`emit` 的 payload 允许省略，兼容无参事件。
 */
export type ImCallSocketHandler = (...args: any[]) => void

export type ImCallSocketLike = {
  connected: boolean
  emit: (event: string, payload?: Record<string, unknown>) => void
  on: (event: string, handler: ImCallSocketHandler) => unknown
  off: (event: string, handler?: ImCallSocketHandler) => unknown
  once?: (event: string, handler: ImCallSocketHandler) => unknown
}

/**
 * IM 通话 / 远程协助运行时配置：替代 app 侧的 `imGatewaySocketSetup`（各 app 分叉，不迁）、
 * `PRODUCT_NAME` 文案常量、`lib/projectMachine`、`lib/zcwChatElectron` 与 `import.meta.env.DEV`。
 * 由消费 app 在入口（main.ts）调用 `configureImCallRuntime` 注入。
 */
export type ImCallRuntimeConfig = {
  /** 确保 IM 网关 Socket 已建连（替代 app 侧 ensureImGatewaySocketConnection） */
  ensureSocketConnection?: () => ImCallSocketLike | null
  /** 读取当前 IM 网关 Socket（替代 app 侧 imGatewaySocketRef） */
  getSocket?: () => ImCallSocketLike | null
  /** 产品名（替代 app 侧 PRODUCT_NAME，用于屏幕共享不支持的提示文案） */
  productName?: string
  /** 开发构建标记（替代 import.meta.env.DEV，用于调试日志门控） */
  isDev?: boolean
  /** 本机项目机器 ID（替代 app 侧 lib/projectMachine.getProjectMachineId） */
  getProjectMachineId?: () => Promise<string | null>
  /** Electron 桥（替代 app 侧 lib/zcwChatElectron.getZcwChatElectronApi） */
  getZcwChatElectronApi?: () => ImRemoteAssistElectronApi | undefined
}

let runtimeConfig: ImCallRuntimeConfig = {}

export function configureImCallRuntime(config: ImCallRuntimeConfig): void {
  runtimeConfig = { ...runtimeConfig, ...config }
}

export function readImCallRuntimeConfig(): ImCallRuntimeConfig {
  return runtimeConfig
}

/** 未注入时返回 null（等价于 app 侧「无 token / mock」时的静默跳过） */
export function ensureImCallSocketConnection(): ImCallSocketLike | null {
  return runtimeConfig.ensureSocketConnection?.() ?? null
}

export function readImCallSocket(): ImCallSocketLike | null {
  return runtimeConfig.getSocket?.() ?? null
}

export function readImCallProductName(): string {
  if (runtimeConfig.productName) return runtimeConfig.productName
  return translateCwText('commonChatShell.shell.productName')
}

export function isImCallDev(): boolean {
  return Boolean(runtimeConfig.isDev)
}

/** 未注入时返回 null，与 app 侧解析失败时的行为一致 */
export async function readImCallProjectMachineId(): Promise<string | null> {
  const fn = runtimeConfig.getProjectMachineId
  if (!fn) return null
  return fn()
}

export function readImCallElectronApi(): ImRemoteAssistElectronApi | undefined {
  return runtimeConfig.getZcwChatElectronApi?.()
}

/**
 * 通话 / 远程协助的可见文案（状态行与 Toast）。
 *
 * Vue 版把这些中文直接写在 composable 里；React 侧不下沉硬编码文案，统一按
 * `chatIm` 域的 key 读取（`translateCwText`）。key 尚未在 `chatIm` 域补齐时返回空串，
 * 由调用方跳过 Toast / 保持 `statusText` 为空，绝不把裸 key 展示给用户。
 */
export function readImCallText(
  key: string,
  params?: Record<string, unknown>,
): string {
  const text = translateCwText(key, params)
  return text === key ? '' : text
}