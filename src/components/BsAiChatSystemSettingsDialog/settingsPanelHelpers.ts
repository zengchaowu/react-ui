import type { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatShellModuleItem, AiChatSystemSettingsDeps } from './types'

/** 桌面端 v2ray 模块运行态 */
export type V2rayModuleState = 'stopped' | 'starting' | 'running' | 'error'

/** 设置页文案函数（`useAiChatUserText()` 的返回类型） */
export type SettingsTextFn = ReturnType<typeof useAiChatUserText>

/**
 * 桌面端 v2ray 的运行态直接取模块列表里的 status（主进程实时维护），
 * 不再等设置页打开后单独异步拉一次，避免开关先「关」后「开」闪一下。
 *
 * @param item 壳模块项
 * @returns 归一化后的运行态
 */
export function readV2rayModuleState(item: AiChatShellModuleItem): V2rayModuleState {
  const state = item.status.state
  if (state === 'starting' || state === 'running' || state === 'error') return state
  return item.status.active === true ? 'running' : 'stopped'
}

/**
 * 壳模块的状态说明文案
 *
 * @param item 壳模块项
 * @param deps 宿主注入的产品依赖
 * @param t 文案函数
 * @returns 状态说明
 */
export function buildShellModuleStatusText(
  item: AiChatShellModuleItem,
  deps: AiChatSystemSettingsDeps,
  t: SettingsTextFn,
): string {
  if (item.id === 'v2ray') {
    const state = readV2rayModuleState(item)
    if (state === 'running') return t('aiChatUser.settings.connectedForward')
    if (state === 'starting') return t('aiChatUser.settings.connecting')
    if (state === 'error') return deps.v2rayError || t('aiChatUser.settings.startFailed')
    return deps.v2rayError
      ? t('aiChatUser.settings.moduleOffWithError', { error: deps.v2rayError })
      : t('aiChatUser.settings.moduleOff')
  }
  if (item.status.available === false) {
    return item.status.error || t('aiChatUser.settings.unavailable')
  }
  // agent 类模块没有 enable/disable，用 running 表达常驻进程状态
  if (typeof item.status.running === 'boolean') {
    return item.status.running
      ? t('aiChatUser.settings.running')
      : t('aiChatUser.settings.notRunning')
  }
  return item.status.enabled
    ? t('aiChatUser.settings.enabled')
    : t('aiChatUser.settings.notEnabled')
}

/**
 * 是否展示行内开关
 *
 * fridaStore 管的是「一个个可安装的 Frida 模块」，开关需要 module_key，
 * 统一在 /frida-store 页面里逐模块启停，这里不提供总开关。
 *
 * @param item 壳模块项
 * @returns 是否显示开关
 */
export function isShellModuleSwitchShown(item: AiChatShellModuleItem): boolean {
  if (item.id === 'fridaStore') return false
  return (
    item.id === 'v2ray' ||
    Boolean(item.actions.includes('enable') && item.actions.includes('disable'))
  )
}

/**
 * 开关当前是否开启
 *
 * @param item 壳模块项
 * @returns 开关值
 */
export function isShellModuleSwitchOn(item: AiChatShellModuleItem): boolean {
  return item.id === 'v2ray'
    ? readV2rayModuleState(item) === 'running'
    : Boolean(item.status.enabled)
}

/**
 * 开关是否禁用
 *
 * @param item 壳模块项
 * @param deps 宿主注入的产品依赖
 * @returns 是否禁用
 */
export function isShellModuleSwitchDisabled(
  item: AiChatShellModuleItem,
  deps: AiChatSystemSettingsDeps,
): boolean {
  return item.id === 'v2ray'
    ? deps.v2rayBusy
    : item.status.available === false || deps.shellModuleBusyId === item.id
}

/**
 * 行内开关回调：v2ray 走宿主的网络加速能力，其余模块走 enable/disable action
 *
 * @param item 壳模块项
 * @param next 目标开关值
 * @param deps 宿主注入的产品依赖
 */
export function applyShellModuleSwitch(
  item: AiChatShellModuleItem,
  next: boolean,
  deps: AiChatSystemSettingsDeps,
): void {
  if (item.id === 'v2ray') deps.setV2rayEnabled(next)
  else deps.setShellModuleEnabled(item, next)
}