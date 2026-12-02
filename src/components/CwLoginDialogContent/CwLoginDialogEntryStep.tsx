import CwButton from '../CwButton/CwButton'
import CwIcon from '../CwIcon/CwIcon'
import CwInput from '../CwInput/CwInput'
import CwSelect from '../CwSelect/CwSelect'
import CwLoginDialogAgreementField from './CwLoginDialogAgreementField'
import { useCommonOverlayText } from '../../i18n/domains/commonOverlay'
import type { LoginDialogContentModel } from './useLoginDialogContentModel'

export interface CwLoginDialogEntryStepProps {
  model: LoginDialogContentModel
}

/** 手机号 / 扫码入口步骤（含宽屏左右分栏与窄屏切换） */
export default function CwLoginDialogEntryStep({ model }: CwLoginDialogEntryStepProps) {
  const t = useCommonOverlayText()
  const wechatLoginLabel =
    model.texts.wechatLoginButton || t('commonOverlay.login.wechatLoginLabel')
  const {
    texts,
    styles,
    isWide,
    entryPanel,
    showQrPanel,
    dialCode,
    phone,
    agreed,
    entryLoading,
    carrierLoading,
    wechatAppLoading,
    showCarrierOnSms,
    canGoNext,
    countryOptions,
    selectPopupClassResolved,
    selectPopupTriggerClassResolved,
    agreementDslResolved,
    showAgreementRow,
    thirdPartyLinksResolved,
    showWechatAppLogin,
    qrAgreementBlocked,
    qrcodeReady,
    wechatPlaceholder,
    wechatContainerId,
    setDialCode,
    setAgreed,
    onPhoneInput,
    onAgreementRichLink,
    handleThirdParty,
    handleNextStep,
    handleWechatAppLogin,
  } = model

  const phoneColumnClass = [
    styles.phoneColumn,
    showQrPanel && isWide ? styles.phoneColumnWide : styles.phoneColumnStacked,
  ]
    .filter(Boolean)
    .join(' ')

  const entryTitleClass = [styles.entryTitle, showQrPanel && !isWide ? styles.entryTitleNarrow : '']
    .filter(Boolean)
    .join(' ')

  const layoutClass = [
    styles.entryLayout,
    showQrPanel && isWide ? styles.entryLayoutWide : styles.entryLayoutStacked,
  ]
    .filter(Boolean)
    .join(' ')

  const qrColumnClass = [
    styles.qrColumn,
    isWide ? styles.qrColumnWide : styles.qrColumnStacked,
  ]
    .filter(Boolean)
    .join(' ')

  const phoneColumnVisible = !showQrPanel || isWide || entryPanel === 'phone'
  const qrColumnVisible = isWide || entryPanel === 'qr'

  return (
    <div className={layoutClass}>
      <div
        style={{ display: phoneColumnVisible ? undefined : 'none' }}
        className={phoneColumnClass}
      >
        <h2 className={entryTitleClass}>{texts.title}</h2>
        <div className={styles.phoneFormSpacerTop} aria-hidden="true" />
        <div className={styles.phoneFormBody}>
          <div className={styles.phoneRow}>
            <div className={styles.countrySelectWrap}>
              <CwSelect
                value={dialCode}
                size="medium"
                options={countryOptions}
                disabled={entryLoading || carrierLoading}
                clearable={false}
                inputAppearance="embedded"
                popupClass={selectPopupClassResolved}
                popupTriggerClass={selectPopupTriggerClassResolved}
                texts={texts.selectTexts}
                onChange={(value) => setDialCode(String(value ?? '86'))}
              />
            </div>
            <div className={styles.phoneInputWrap}>
              <CwInput
                value={phone}
                type="tel"
                maxLength={11}
                size="medium"
                placeholder={texts.phonePlaceholder}
                showLabel={false}
                clearable={false}
                disabled={entryLoading || carrierLoading}
                appearance="embedded"
                className="w-full min-w-0"
                texts={texts.inputTexts}
                onChange={onPhoneInput}
              />
            </div>
          </div>
          <div className={styles.nextButtonWrap}>
            <CwButton
              type="primary"
              size="medium"
              shape="rounded"
              className={styles.nextButton}
              disabled={!canGoNext || entryLoading || carrierLoading}
              loading={entryLoading}
              texts={texts.primaryButtonTexts}
              onClick={handleNextStep}
            >
              {entryLoading ? texts.nextStepLoading : texts.nextStep}
            </CwButton>
          </div>
        </div>
        <div className={styles.phoneFormSpacer} aria-hidden="true" />
        <div className={styles.phoneFormFooter}>
          {showAgreementRow ? (
            <div className={styles.agreementRow}>
              <CwLoginDialogAgreementField
                texts={texts}
                dsl={agreementDslResolved}
                value={agreed}
                onChange={setAgreed}
                onLinkClick={onAgreementRichLink}
              />
            </div>
          ) : null}

          {showWechatAppLogin ? (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--success-color-6)] text-white shadow-sm transition-opacity disabled:cursor-not-allowed disabled:opacity-60"
                disabled={
                  entryLoading ||
                  carrierLoading ||
                  wechatAppLoading ||
                  (showAgreementRow && !agreed)
                }
                aria-label={wechatLoginLabel}
                title={wechatLoginLabel}
                onClick={handleWechatAppLogin}
              >
                {wechatAppLoading ? (
                  <span
                    className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white"
                    aria-hidden="true"
                  />
                ) : (
                  <CwIcon name="chat--social--wechat-pay-filled" prefix="icon" size={1.5} />
                )}
              </button>
            </div>
          ) : null}

          {thirdPartyLinksResolved.length > 0 ? (
            <div className={styles.thirdPartyRow}>
              {thirdPartyLinksResolved.map((link) => (
                <div
                  key={link.id}
                  role="button"
                  tabIndex={0}
                  className={styles.thirdPartyLink}
                  onClick={() => handleThirdParty(link.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault()
                      handleThirdParty(link.id)
                    }
                  }}
                >
                  {link.label}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {showQrPanel && isWide ? <div className={styles.columnDivider} /> : null}

      {showQrPanel ? (
        <div style={{ display: qrColumnVisible ? undefined : 'none' }} className={qrColumnClass}>
          <div className={styles.qrFrame}>
            <div
              id={wechatContainerId}
              className={styles.qrWxHost}
              aria-label={texts.qrInstruction}
            />
            {!qrcodeReady ? (
              <span className="absolute inset-0 flex items-center justify-center bg-transparent px-3 text-center text-sm text-[var(--text-color-placeholder)]">
                {wechatPlaceholder}
              </span>
            ) : null}
            {qrAgreementBlocked ? (
              <div className={styles.qrAgreementMask}>
                <div className={styles.agreementRow}>
                  <CwLoginDialogAgreementField
                    texts={texts}
                    dsl={agreementDslResolved}
                    value={agreed}
                    onChange={setAgreed}
                    onLinkClick={onAgreementRichLink}
                  />
                </div>
              </div>
            ) : null}
          </div>
          <p className={styles.qrHint}>{texts.qrInstruction}</p>
        </div>
      ) : null}
    </div>
  )
}