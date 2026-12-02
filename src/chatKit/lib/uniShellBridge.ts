/**
 * uni-app 壳桥接库懒加载。
 *
 * 与 Vue 版（`packages/vue-ui/src/chatKit/lib/uniShellBridge.ts`）行为一致：
 * 桥接库由宿主通过 `configureCapacitorRuntime({ loadUniBridge })` 注入，组件库不 import
 * `zcw-uniapp-bridge`；宿主注入时建议用构建期常量（`VITE_UNI_SHELL === 'true'`）做条件，
 * Rollup 才能把该模块从非 uni 产物中整段剔除。
 */
import { readCapacitorRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorRuntimeConfig'

/** 桥接库中本库实际使用的最小契约（与 `zcw-uniapp-bridge` 的导出结构一致） */
export interface UniShellBridge {
  callUniPlugin: <T>(
    plugin: string,
    method: string,
    args?: unknown,
    options?: { timeoutMs?: number },
  ) => Promise<T>
  onUniPluginEvent: (
    plugin: string,
    event: string,
    listener: (data?: unknown) => void,
  ) => () => void
  clearUniPluginEvents: (plugin: string) => void
  isUniAppShellBuild: () => boolean
}

export async function loadUniShellBridge(): Promise<UniShellBridge> {
  const load = readCapacitorRuntimeConfig().loadUniBridge
  if (!load) throw new Error('当前构建未启用 uni-app 壳桥接：宿主未注入 loadUniBridge')
  return (await load()) as UniShellBridge
}