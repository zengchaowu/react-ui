import { forwardRef, useImperativeHandle, useMemo } from 'react'
import CwIcon from '../CwIcon/CwIcon'
import CwNavBar from '../CwNavBar/CwNavBar'
import { CW_NAV_BAR_ICON_BUTTON_CLASS } from '@zengchaowu/ui-shared/components/CwNavBar/styles'
import { useCommonOverlayText as useCwText } from '../../i18n/domains/commonOverlay'
import CwLoginDialogEntryStep from './CwLoginDialogEntryStep'
import CwLoginDialogOtpStep from './CwLoginDialogOtpStep'
import { useLoginDialogContentModel } from './useLoginDialogContentModel'
import type { CwLoginDialogContentHandle, CwLoginDialogContentProps } from './types'

/**
 * 手机号 / 微信扫码登录内容区（对应 vue-ui `CwLoginDialogContent.vue`）。
 * `variant` 控制单页切换（full）或拆成入口 / 验证码两页（entry / otp，配合 CwStack）。
 */
const CwLoginDialogContent = forwardRef<
  CwLoginDialogContentHandle,
  CwLoginDialogContentProps
>(function CwLoginDialogContent(props, ref) {
  /**
   * 组件自身消费的属性全部在此取出（由 model 读取原始 props），
   * 其余 `...rest` 只保留真正的 DOM 属性透传。
   */
  const {
    loading: _loading,
    texts,
    selectPopupClass: _selectPopupClass,
    selectPopupTriggerClass: _selectPopupTriggerClass,
    countryCodeOptions: _countryCodeOptions,
    agreementLinks: _agreementLinks,
    agreementDsl: _agreementDsl,
    thirdPartyLinks: _thirdPartyLinks,
    generateWechatQrcode: _generateWechatQrcode,
    pollWechatLogin: _pollWechatLogin,
    onWechatSuccess: _onWechatSuccess,
    onSendCode: _onSendCode,
    onLogin: _onLogin,
    onWechatAppLogin: _onWechatAppLogin,
    onAgreementLink: _onAgreementLink,
    onThirdPartyLogin: _onThirdPartyLogin,
    onOtpHelp: _onOtpHelp,
    carrierOneTap: _carrierOneTap,
    carrierOneTapRef: _carrierOneTapRef,
    variant: _variant,
    initialPhone: _initialPhone,
    initialDialCode: _initialDialCode,
    onSuccess: _onSuccess,
    onCancel: _onCancel,
    onRequestOtp: _onRequestOtp,
    className,
    ...rest
  } = props

  const t = useCwText()
  const model = useLoginDialogContentModel(props)

  const { showCarrierOnSms, carrierLoading, entryLoading, styles, isWide, step } = model

  const oneTapLabel = texts.oneTapButton || t('commonOverlay.login.oneTapLogin')
  const oneTapLoadingLabel =
    texts.oneTapLoading || t('commonOverlay.login.oneTapLoading')

  useImperativeHandle(ref, () => ({ reset: model.reset }), [model.reset])

  const rootClassName = useMemo(
    () =>
      [
        styles.root,
        isWide ? styles.rootWide : '',
        !isWide ? 'h-full min-h-0' : '',
        className,
      ]
        .filter(Boolean)
        .join(' '),
    [styles.root, styles.rootWide, isWide, className],
  )

  const stackClassName = [
    isWide ? '' : styles.rootStacked,
    !isWide ? 'flex min-h-0 flex-1 flex-col overflow-y-auto' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const ribbonClassName = [
    styles.ribbon,
    styles.ribbonNormal,
    model.ribbonFocusVisible ? styles.ribbonFocused : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div {...rest} className={rootClassName}>
      {!isWide ? (
        <CwNavBar
          appearance="full-width"
          titleAlign="absolute"
          bordered={false}
          title={model.narrowNavTitle}
          className="shrink-0"
          innerClass="px-1.5"
          texts={{ ariaLabel: model.narrowNavTitle }}
          leftSlot={
            <button
              type="button"
              className={CW_NAV_BAR_ICON_BUTTON_CLASS}
              aria-label={texts.backLabel}
              disabled={step === 'otp' && model.otpLoading}
              onClick={model.onNarrowNavBack}
            >
              <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
            </button>
          }
          rightSlot={
            step === 'otp' ? (
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={texts.otpHelpLabel}
                onClick={model.handleOtpHelp}
              >
                <CwIcon name="common--commerce--service-line" prefix="icon" size={1.25} />
              </button>
            ) : undefined
          }
        />
      ) : null}

      <div className={stackClassName}>
        {/* 窄屏：右上角三角角标切换手机 / 扫码 */}
        {model.showQrPanel && !isWide && step === 'entry' ? (
          <div className={styles.ribbonSlot}>
            <div
              role="button"
              tabIndex={model.ribbonTabindex}
              aria-label={
                model.entryPanel === 'phone'
                  ? texts.switchToQrLabel
                  : texts.switchToPhoneLabel
              }
              className={ribbonClassName}
              onClick={model.toggleEntryPanel}
              onFocus={model.onRibbonFocus}
              onBlur={model.onRibbonBlur}
              onKeyDown={model.onRibbonKeydown}
            >
              <div
                className={styles.ribbonClip}
                style={{ clipPath: 'polygon(100% 0, 100% 100%, 0 0)' }}
              >
                <div className={styles.ribbonClipInner}>
                  {model.entryPanel === 'phone' ? (
                    <CwIcon
                      name="common--action--view-icons-line"
                      prefix="icon"
                      size={model.ribbonIconStyles.size ?? 1}
                      className={model.ribbonIconStyles.class}
                    />
                  ) : (
                    <CwIcon
                      name="common--user--phone-line"
                      prefix="icon"
                      size={model.ribbonIconStyles.size ?? 1}
                      className={model.ribbonIconStyles.class}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : null}

        {step === 'otp' ? <CwLoginDialogOtpStep model={model} /> : null}
        {step === 'entry' ? <CwLoginDialogEntryStep model={model} /> : null}

        {model.globalError ? (
          <div className={styles.globalError}>{model.globalError}</div>
        ) : null}
      </div>

      {/* 本机号一键登录：固定在弹层底部、水平居中（不在滚动区内，避免被内容顶走） */}
      {showCarrierOnSms ? (
        <div className={styles.oneTapEntryWrap}>
          <button
            type="button"
            className={styles.oneTapEntry}
            disabled={carrierLoading || entryLoading}
            aria-label={oneTapLabel}
            onClick={model.handleCarrierTap}
          >
            {carrierLoading ? oneTapLoadingLabel : oneTapLabel}
          </button>
        </div>
      ) : null}
    </div>
  )
})

export { CwLoginDialogContent }
export default CwLoginDialogContent
export type { CwLoginDialogContentProps, CwLoginDialogContentHandle }
export type { LoginDialogContentModel } from './useLoginDialogContentModel'
export type { CwLoginDialogContentEmits, CwLoginDialogTexts } from './types'