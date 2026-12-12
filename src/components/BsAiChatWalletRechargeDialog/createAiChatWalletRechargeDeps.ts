import { useRechargeApi } from '@zengchaowu/shared/functions/recharge/useRechargeApi'
import { useWalletApi } from '@zengchaowu/shared/functions/chat/api/wallet'
import type { AiChatWalletRechargeDeps } from '../aiChat/types'

/** 宿主微信支付能力：渠道判定与三种发起方式 */
export interface AiChatWechatPayRuntime {
  /** 当前环境的支付渠道 */
  channel: () => 'jsapi' | 'h5' | 'native' | 'app'
  beginJsapi: (amount: number) => Promise<void>
  beginH5: (amount: number) => Promise<void>
  beginApp: (amount: number) => Promise<void>
}

/** 宿主侧钱包刷新 / 支付 / 二维码能力 */
export interface CreateAiChatWalletRechargeDepsOptions {
  /** 刷新宿主侧钱包余额 */
  refreshWalletBalance: () => Promise<void>
  /** 微信支付渠道与发起方式（由站点支付运行时注入） */
  wechatPay: AiChatWechatPayRuntime
  /** 微信 native 二维码链接转 data URL（qrcode 由宿主注入，组件库不直连） */
  walletPayQrDataUrl: (codeUrl: string) => Promise<string>
}

/**
 * 用共享 recharge / wallet API 组装钱包充值弹窗依赖。
 * 请求能力由宿主入口 `configureChatKitApiFetch({ doFetch })` 注入。
 */
export function createAiChatWalletRechargeDeps(
  options: CreateAiChatWalletRechargeDepsOptions,
): AiChatWalletRechargeDeps {
  const rechargeApi = useRechargeApi()
  const walletApi = useWalletApi()
  return {
    getWalletBalance: () => walletApi.getBalance(),
    refreshWalletBalance: options.refreshWalletBalance,
    getOrder: (orderId) => rechargeApi.getOrder(orderId),
    createOrder: (body) => rechargeApi.createOrder(body),
    cancelOrder: (orderId) => rechargeApi.cancel(orderId),
    capturePayPal: (orderId) => rechargeApi.capturePayPal(orderId),
    startWechatNative: (orderId) => rechargeApi.startWechatNative(orderId),
    startPayPal: (orderId, body) => rechargeApi.startPayPal(orderId, body),
    wechatPayChannel: options.wechatPay.channel,
    beginWechatJsapi: options.wechatPay.beginJsapi,
    beginWechatH5: options.wechatPay.beginH5,
    beginWechatApp: options.wechatPay.beginApp,
    walletPayQrDataUrl: options.walletPayQrDataUrl,
  }
}
