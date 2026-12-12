import {
  POINTS_PER_CNY,
  usePointsApi,
} from '@zengchaowu/shared/functions/points/usePointsApi'
import { useWalletApi } from '@zengchaowu/shared/functions/chat/api/wallet'
import type { AiChatPointsRechargeDeps } from '../aiChat/types'

/** 宿主侧刷新 / 跳转能力：各产品注入自己的余额状态与弹窗编排 */
export interface CreateAiChatPointsRechargeDepsOptions {
  /** 购买成功后刷新宿主侧积分余额 */
  refreshPoints: () => Promise<void>
  /** 积分不足时打开钱包充值流程 */
  openWalletRecharge: () => Promise<void>
}

/**
 * 用共享 points / wallet API 组装积分充值弹窗依赖，免去每个产品重复写薄壳组件。
 * 请求能力由宿主入口 `configureChatKitApiFetch({ doFetch })` 注入。
 */
export function createAiChatPointsRechargeDeps(
  options: CreateAiChatPointsRechargeDepsOptions,
): AiChatPointsRechargeDeps {
  const pointsApi = usePointsApi()
  const walletApi = useWalletApi()
  return {
    getWalletBalance: () => walletApi.getBalance(),
    getPointsBalance: () => pointsApi.getBalance(),
    purchasePoints: (cnyAmount) => pointsApi.purchase(cnyAmount),
    refreshPoints: options.refreshPoints,
    openWalletRecharge: options.openWalletRecharge,
    pointsPerCny: POINTS_PER_CNY,
  }
}
