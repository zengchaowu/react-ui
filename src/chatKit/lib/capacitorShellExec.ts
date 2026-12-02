import { readCapacitorRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorRuntimeConfig'
import {
  createCapacitorShellExecRuntime,
  type CapacitorShellExecPluginModule,
  type CapacitorShellExecRunOptions,
  type CapacitorShellExecRunResult,
} from '@zengchaowu/shared/functions/capacitor/createCapacitorShellExecRuntime'
import { readCapacitorShellExecRuntimeConfig } from '@zengchaowu/shared/functions/chat/lib/capacitorShellExecRuntimeConfig'

/** 组件库只注入平台判定与插件加载器读取，加载编排在 shared；插件本身由宿主注入 */
const shellExecRuntime = createCapacitorShellExecRuntime({
  readRuntimeConfig: readCapacitorShellExecRuntimeConfig,
  isCapacitorNativePlatform: () => readCapacitorRuntimeConfig().isNativePlatform?.() ?? false,
  loadCapacitorModule: async () => {
    const load = readCapacitorShellExecRuntimeConfig().loadCapacitorModule
    return load ? ((await load()) as CapacitorShellExecPluginModule) : null
  },
  loadUniModule: async () => {
    const load = readCapacitorShellExecRuntimeConfig().loadUniModule
    return load ? ((await load()) as CapacitorShellExecPluginModule) : null
  },
})

/** 构建注入；与原生 CAPACITOR_SHELL_EXEC 对齐，App Store 构建保持 false */
export const isCapacitorShellExecBuildEnabled = shellExecRuntime.isBuildEnabled

/** 运行时：JS 开关 + 原生编译开关均须为 true */
export const isCapacitorShellExecAvailable = shellExecRuntime.isAvailable

export async function execCapacitorShellCommand(
  options: CapacitorShellExecRunOptions,
): Promise<CapacitorShellExecRunResult> {
  return (await shellExecRuntime.exec(options)) as CapacitorShellExecRunResult
}

export const getCapacitorShellMachineId = shellExecRuntime.getMachineId
export const getCapacitorShellMachineLabel = shellExecRuntime.getMachineLabel