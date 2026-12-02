import type {
  WelfareAdTicket,
  WelfareCheckinResult,
  WelfareHome,
  WelfareTaskItem,
} from '@zengchaowu/shared/types/welfare'

/** 站点注入的福利中心接口能力 */
export interface WelfareRuntimeApi {
  getHome: () => Promise<WelfareHome>
  checkin: () => Promise<WelfareCheckinResult>
  claimTask: (taskKey: string) => Promise<{ reward_points: number }>
  issueAdTicket: () => Promise<WelfareAdTicket>
  claimAd: (ticketId: string) => Promise<{ reward_points: number }>
}

/** 激励视频结果（站点原生壳 / 浏览器降级自行实现） */
export type WelfareRewardedAdResult =
  | { ok: true }
  | { ok: false; reason: string }

export interface WelfareRuntime {
  api: WelfareRuntimeApi
  showRewardedAd: () => Promise<WelfareRewardedAdResult>
  /** 游戏中心地址 */
  gamesUrl: string
}

let welfareRuntime: WelfareRuntime | null = null

export function configureWelfareRuntime(runtime: WelfareRuntime): void {
  welfareRuntime = runtime
}

export function readWelfareRuntime(): WelfareRuntime {
  if (!welfareRuntime) {
    throw new Error('[chat-kit] welfare runtime 未配置，请在应用启动时调用 configureWelfareRuntime')
  }
  return welfareRuntime
}

export type { WelfareHome, WelfareTaskItem }