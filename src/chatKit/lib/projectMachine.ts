import {
  buildProjectMachineHeaders as buildProjectMachineHeadersBase,
  resolveProjectMachineId as resolveProjectMachineIdBase,
  resolveProjectMachineLabel as resolveProjectMachineLabelBase,
} from '@zengchaowu/shared/functions/project/buildProjectMachineHeaders'
import { getZcwChatElectronApi } from '@zengchaowu/shared/functions/chat/lib/zcwChatElectronBridge'
import {
  getCapacitorShellMachineId,
  getCapacitorShellMachineLabel,
} from './capacitorShellExec'

let cachedMachineId: string | null | undefined
let cachedMachineLabel: string | null | undefined

/** 对应 Vue `chatKit/lib/projectMachine`：Electron / Capacitor 本机标识注入 */
function projectMachineDeps() {
  const api = getZcwChatElectronApi()
  return {
    resolveElectronMachineId: api?.getMachineId
      ? async () => String((await api.getMachineId!()) ?? '').trim() || null
      : undefined,
    resolveElectronMachineLabel: api?.getMachineLabel
      ? async () => String((await api.getMachineLabel!()) ?? '').trim() || null
      : undefined,
    resolveCapacitorMachineId: getCapacitorShellMachineId,
    resolveCapacitorMachineLabel: getCapacitorShellMachineLabel,
  }
}

export async function getProjectMachineId(): Promise<string | null> {
  if (cachedMachineId !== undefined) return cachedMachineId
  try {
    cachedMachineId = await resolveProjectMachineIdBase(projectMachineDeps())
  } catch {
    cachedMachineId = null
  }
  return cachedMachineId
}

export async function getProjectMachineLabel(): Promise<string | null> {
  if (cachedMachineLabel !== undefined) return cachedMachineLabel
  try {
    cachedMachineLabel = await resolveProjectMachineLabelBase(projectMachineDeps())
  } catch {
    cachedMachineLabel = null
  }
  return cachedMachineLabel
}

/** 项目相关 HTTP 请求携带的本机标识头 */
export async function buildProjectMachineHeaders(): Promise<Record<string, string>> {
  return buildProjectMachineHeadersBase(projectMachineDeps())
}