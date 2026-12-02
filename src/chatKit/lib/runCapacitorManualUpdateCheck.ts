import { executeCapacitorManualUpdateCheck } from '@zengchaowu/shared/functions/release/executeCapacitorManualUpdateCheck'
import type {
  CapacitorSpaShellControllers,
  CapacitorSpaShellNative,
} from '@zengchaowu/shared/functions/capacitor/spaShellTypes'
import { showMessage } from '../../utils/appMessage'

export interface NativeShellManualUpdateCheckOptions {
  feedbackWhenLatest?: boolean
}

export interface CreateRunCapacitorManualUpdateCheckDeps {
  getIdentity: () => Pick<CapacitorSpaShellNative, 'isNativePlatform' | 'getPlatform'>
  getControllers: () => CapacitorSpaShellControllers | null | undefined
  /** 首次检查时注册控制器；同步或异步均可 */
  register: () => CapacitorSpaShellControllers | Promise<CapacitorSpaShellControllers>
  /** 无网页热更产物时传 false，只做整包检查 */
  enableWebOta?: boolean
}

/**
 * 原生壳手动检查更新：整包优先，没有整包再走网页热更新（可用 enableWebOta 关闭）。
 * 各 app 只注入自己的 identity 与壳控制器注册方式。对应 Vue `chatKit/lib/runCapacitorManualUpdateCheck`。
 */
export function createRunCapacitorManualUpdateCheck(
  deps: CreateRunCapacitorManualUpdateCheckDeps,
) {
  return async function runCapacitorManualUpdateCheck(
    options?: NativeShellManualUpdateCheckOptions,
  ): Promise<void> {
    const identity = deps.getIdentity()
    if (!identity.isNativePlatform()) return
    const controllers = deps.getControllers() ?? (await deps.register())
    await executeCapacitorManualUpdateCheck({
      identity,
      controllers,
      notify: showMessage,
      feedbackWhenLatest: options?.feedbackWhenLatest,
      enableWebOta: deps.enableWebOta,
    })
  }
}