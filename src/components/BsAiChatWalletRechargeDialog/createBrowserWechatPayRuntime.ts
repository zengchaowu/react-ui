import { createResumeWechatPay } from '@zengchaowu/shared/functions/wechat/pay/createResumeWechatPay'
import { useRechargeApi } from '@zengchaowu/shared/functions/recharge/useRechargeApi'
import { useWechatOAuthApi } from '@zengchaowu/shared/functions/wechat/useWechatOAuthApi'
import { showCwToast } from '../CwToast/showCwToast'
import type { AiChatWechatPayRuntime } from './createAiChatWalletRechargeDeps'

/** 浏览器微信支付运行时入参 */
export interface CreateBrowserWechatPayRuntimeDeps {
  /** sessionStorage key 前缀：同域多站点（chat / work）各存一份待付状态 */
  keyPrefix: string
  /** 支付提示，默认走 CwToast */
  toast?: (message: string, type: 'success' | 'text' | 'fail') => void
}

/** 浏览器微信支付运行时：发起支付 + 回跳续付 */
export interface BrowserWechatPayRuntime extends AiChatWechatPayRuntime {
  /** 处理微信内 JSAPI / 手机浏览器 H5 支付回跳，应用启动时调用一次 */
  resume: () => Promise<void>
}

/**
 * 浏览器场景的微信支付运行时：把 location / sessionStorage / Toast 绑定到
 * shared 的 `createResumeWechatPay`，各站点只需给出 key 前缀。
 */
export function createBrowserWechatPayRuntime(
  deps: CreateBrowserWechatPayRuntimeDeps,
): BrowserWechatPayRuntime {
  const resumeWechatPay = createResumeWechatPay({
    getRechargeApi: () => useRechargeApi(),
    getWechatOAuthApi: () => useWechatOAuthApi(),
    toast:
      deps.toast ??
      ((message, type) => {
        showCwToast({ message, type, position: 'top', duration: 2500 })
      }),
    readHref: () => window.location.href,
    assignHref: (href) => {
      window.location.href = href
    },
    replaceHref: (href) => {
      window.history.replaceState(window.history.state, '', href)
    },
    readUserAgent: () => navigator.userAgent,
    sessionStorage: window.sessionStorage,
    pendingJsapiAmountKey: `${deps.keyPrefix}_wechat_jsapi_amount`,
    pendingH5OrderKey: `${deps.keyPrefix}_wechat_h5_order`,
  })

  return {
    channel: () => resumeWechatPay.channel(),
    beginJsapi: (amount) => resumeWechatPay.beginJsapiPay(amount),
    beginH5: (amount) => resumeWechatPay.beginH5Pay(amount),
    beginApp: (amount) => resumeWechatPay.beginAppPay(amount),
    resume: () => resumeWechatPay.resume(),
  }
}
