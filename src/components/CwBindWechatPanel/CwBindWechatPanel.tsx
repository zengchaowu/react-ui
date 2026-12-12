import { showMessage } from '../../utils/appMessage'
import { useWechatBindFlow } from '../../hooks/useWechatBindFlow'
import type { WechatBindDeps, WechatBindNotify, WechatBindTexts } from '../../hooks/useWechatBindFlow'
import { useSharedUiText } from '../../i18n/domains/sharedUi'

export interface CwBindWechatPanelProps {
  /** 宿主注入的微信绑定能力 */
  deps: WechatBindDeps
  /** 轻提示出口，默认用组件库 showMessage */
  notify?: WechatBindNotify
  /** 流程文案覆盖 */
  texts?: Partial<WechatBindTexts>
  /** 二维码过期时是否弹提示，默认 true */
  notifyOnExpired?: boolean
  /** 二维码尺寸（px），默认 220 */
  size?: number
  /** 绑定成功，回传宿主 refreshCurrentUser 的返回值 */
  onBound?: (user: unknown) => void
}

/**
 * 微信绑定面板：原生 App 直接授权 / 微信内 H5 跳转 / 其余扫码。
 * 默认不显示「使用微信扫码完成绑定」引导语，只保留流程状态提示。
 */
export default function CwBindWechatPanel({
  deps,
  notify,
  texts,
  notifyOnExpired = true,
  size = 220,
  onBound,
}: CwBindWechatPanelProps) {
  const t = useSharedUiText()

  const flowTexts: WechatBindTexts = {
    scanHint: texts?.scanHint ?? '',
    waitingScan: texts?.waitingScan ?? t('sharedUi.bindWechat.waitingScan'),
    waitingAuth: texts?.waitingAuth ?? t('sharedUi.bindWechat.waitingAuth'),
    h5Redirecting: texts?.h5Redirecting ?? t('sharedUi.bindWechat.h5Redirecting'),
    nativeAuthorizing:
      texts?.nativeAuthorizing ?? t('sharedUi.bindWechat.nativeAuthorizing'),
    success: texts?.success ?? t('sharedUi.bindWechat.success'),
    failed: texts?.failed ?? t('sharedUi.bindWechat.failed'),
    expired: texts?.expired ?? t('sharedUi.bindWechat.expired'),
    expiredRetry: texts?.expiredRetry ?? t('sharedUi.bindWechat.expiredRetry'),
    expiredQrRetry: texts?.expiredQrRetry ?? t('sharedUi.bindWechat.expiredQrRetry'),
    qrcodeAlt: texts?.qrcodeAlt ?? t('sharedUi.bindWechat.qrcodeAlt'),
    initFailure: texts?.initFailure ?? t('sharedUi.bindWechat.initFailure'),
  }

  const { containerId, hint, h5Mode } = useWechatBindFlow({
    deps,
    notify: notify ?? showMessage,
    texts: flowTexts,
    notifyOnExpired,
    onBound,
  })

  return (
    <div className="flex w-full min-w-0 flex-col items-center gap-3">
      {hint ? (
        <p className="m-0 text-center text-sm text-[var(--text-color-secondary)]">{hint}</p>
      ) : null}
      {h5Mode ? null : (
        <div
          id={containerId}
          className="shrink-0 overflow-hidden rounded-lg bg-white"
          style={{ width: `${size}px`, height: `${size}px` }}
        />
      )}
    </div>
  )
}
