import {
  createBindImDesktopToolBridge,
  type BindImDesktopToolBridge,
  type ImDesktopToolElectronApi,
} from '@zengchaowu/shared/functions/im/createBindImDesktopToolBridge'
import type { DesktopToolInvokePayload } from '@zengchaowu/shared/types/im-desktop-tool'
import { readImCallElectronApi, readImCallProjectMachineId } from '../hooks/imCall/imCallRuntimeConfig'

export type { DesktopToolInvokePayload }

const bindImDesktopToolBridgeBase = createBindImDesktopToolBridge({
  getElectronApi: () => readImCallElectronApi() as ImDesktopToolElectronApi | undefined,
  getProjectMachineId: readImCallProjectMachineId,
  setTimeout: (handler, timeoutMs) => setTimeout(handler, timeoutMs),
  clearTimeout: (handle) => clearTimeout(handle as Parameters<typeof clearTimeout>[0]),
})

/**
 * IM Socket 收到服务端派发的桌面工具调用（对应 vue `bindImDesktopToolBridge`）。
 * 规则：凡带合法 invokeId 的事件必须回 desktop_tool_result（含忽略/超时）。
 */
export const bindImDesktopToolBridge: BindImDesktopToolBridge = (socket) =>
  bindImDesktopToolBridgeBase(socket)