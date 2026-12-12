import type { ShowLoginDialogResult } from './types'

/** 当前打开的登录弹窗的 settle 句柄（同一时刻只可能有一个） */
let activeSettle: ((value: ShowLoginDialogResult | 'cancel') => void) | null = null

/**
 * 注册登录弹窗 settle，供外部关闭弹窗；
 * 返回注销函数，弹窗自己结束时调用，避免关闭到已失效的实例。
 */
export function registerActiveLoginDialogSettle(
  settle: (value: ShowLoginDialogResult | 'cancel') => void,
): () => void {
  activeSettle = settle
  return () => {
    if (activeSettle === settle) activeSettle = null
  }
}

/**
 * 外部已经拿到登录态（如桌面端经 zcwchat:// 回传）时关闭当前登录弹窗，
 * 避免弹窗停留在等待验证码/扫码的旧流程上。
 * 不传 result 视为用户取消。
 */
export function dismissActiveLoginDialog(result?: ShowLoginDialogResult): void {
  activeSettle?.(result ?? 'cancel')
}
