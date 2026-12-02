import { showMessage } from '../../utils/appMessage'
import { useWechatBindFlow } from '../../hooks/useWechatBindFlow'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatWechatBindDeps } from './types'

export interface BsAiChatBindWechatDialogProps {
  /** 绑定成功回调（宿主刷新当前用户） */
  onBound?: () => void
  /** 宿主注入的账号绑定能力（App / 服务端接口接线） */
  deps: AiChatWechatBindDeps
}

/** 绑定微信：原生 App 授权 / 微信内 H5 跳转 / 扫码轮询 */
export default function BsAiChatBindWechatDialog({
  onBound,
  deps,
}: BsAiChatBindWechatDialogProps) {
  const t = useAiChatUserText()

  const { containerId, hint, statusText, h5Mode } = useWechatBindFlow({
    deps: {
      createWechatBindQrcode: () => deps.createWechatBindQrcode(),
      pollWechatBindStatus: (state) => deps.pollWechatBindStatus(state),
      startWechatH5Bind: (url) => deps.startWechatH5Bind(url),
      currentBindReturnUrl: () => deps.currentBindReturnUrl(),
      isWechatInAppBrowser: () => deps.isWeChatInAppBrowser(),
      isZcwNativeApp: () => deps.isZcwNativeApp(),
      bindWechatInNativeApp: () => deps.bindWechatInNativeApp(),
      refreshCurrentUser: () => deps.getMe(),
    },
    notify: showMessage,
    onBound: () => onBound?.(),
    notifyOnExpired: false,
    texts: {
      scanHint: '',
      waitingScan: t('aiChatUser.bindWechat.waitingScan'),
      waitingAuth: t('aiChatUser.bindWechat.waitingAuth'),
      h5Redirecting: t('aiChatUser.bindWechat.h5Redirecting'),
      nativeAuthorizing: t('aiChatUser.bindWechat.nativeAuthorizing'),
      success: t('aiChatUser.bindWechat.success'),
      failed: t('aiChatUser.bindWechat.failed'),
      expired: t('aiChatUser.bindWechat.expired'),
      expiredRetry: t('aiChatUser.bindWechat.expiredRetry'),
      expiredQrRetry: t('aiChatUser.bindWechat.expiredQrRetry'),
      qrcodeAlt: t('aiChatUser.bindWechat.qrcodeAlt'),
      initFailure: t('aiChatUser.bindWechat.initFailure'),
    },
  })

  return (
    <div className="box-border flex w-full min-w-0 flex-col items-center gap-3 p-4 pb-5">
      {hint ? (
        <p className="m-0 text-center text-sm text-[var(--text-color-secondary)]">
          {hint}
        </p>
      ) : null}
      {!h5Mode ? (
        <div
          id={containerId}
          className="h-[13.75rem] w-[13.75rem] shrink-0 overflow-hidden rounded-lg bg-white"
        />
      ) : null}
      {statusText ? (
        <p className="m-0 text-center text-xs text-[var(--text-color-placeholder)]">
          {statusText}
        </p>
      ) : null}
    </div>
  )
}