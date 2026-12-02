/**
 * 原生壳工具桥（react-ui 薄包装）：协议实现已下沉 shared，
 * 这里注入 react-ui 的 Capacitor shell exec 与 machineId 读取。
 * 对应 Vue `composables/chatKit/im/imNativeShellToolBridge`。
 */
import type { ImBridgeSocket } from '@zengchaowu/shared/functions/im/imBridgeSocket'
import {
  createBindImNativeShellToolBridge,
  NATIVE_SHELL_EXEC_TOOL_NAME,
  type BindImNativeShellToolBridge,
} from '@zengchaowu/shared/functions/im/createBindImNativeShellToolBridge'
import {
  execCapacitorShellCommand,
  isCapacitorShellExecAvailable,
} from '../../chatKit/lib/capacitorShellExec'
import { getProjectMachineId } from '../../chatKit/lib/projectMachine'

export { NATIVE_SHELL_EXEC_TOOL_NAME }
export type {
  BindImNativeShellToolBridgeOptions,
  ImNativeShellToolMachineIdPolicy,
  ShellExecToolArguments,
} from '@zengchaowu/shared/functions/im/createBindImNativeShellToolBridge'

const bindImNativeShellToolBridgeBase = createBindImNativeShellToolBridge({
  isShellExecAvailable: isCapacitorShellExecAvailable,
  execShellCommand: async (options) =>
    (await execCapacitorShellCommand(options)) as unknown as Record<string, unknown>,
  getProjectMachineId,
})

/**
 * Capacitor 私有构建：处理 IM desktop_tool_invoke（shell_exec）。
 * Electron 客户端仍走 imDesktopToolBridge；其它 toolName 不消费。
 */
export const bindImNativeShellToolBridge: BindImNativeShellToolBridge = (socket, options) =>
  bindImNativeShellToolBridgeBase(socket as unknown as ImBridgeSocket, options)