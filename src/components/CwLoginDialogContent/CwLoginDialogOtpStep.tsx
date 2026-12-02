import CwCountDownButton from '../CwCountDownButton/CwCountDownButton'
import CwIcon from '../CwIcon/CwIcon'
import type { LoginDialogContentModel } from './useLoginDialogContentModel'

export interface CwLoginDialogOtpStepProps {
  model: LoginDialogContentModel
}

/** 验证码步骤：宽屏带独立返回 / 客服按钮，窄屏由顶栏承担 */
export default function CwLoginDialogOtpStep({ model }: CwLoginDialogOtpStepProps) {
  const {
    texts,
    styles,
    isWide,
    otpDigits,
    otpInputFocused,
    otpError,
    otpLoading,
    otpHintDisplay,
    otpInputRef,
    resendBtnRef,
    countDownButtonTextsMerged,
    backFocusVisible,
    helpFocusVisible,
    backTabindex,
    helpTabindex,
    backArrowIconStyles,
    helpIconStyles,
    goBackToEntry,
    handleOtpHelp,
    focusOtpInput,
    handleOtpInput,
    setOtpInputFocused,
    handleResendAsync,
    onBackFocus,
    onBackBlur,
    onBackKeydown,
    onHelpFocus,
    onHelpBlur,
    onHelpKeydown,
  } = model

  const backClass = [styles.otpBack, styles.otpBackNormal, backFocusVisible ? styles.otpBackFocused : '']
    .filter(Boolean)
    .join(' ')
  const helpClass = [styles.otpHelp, styles.otpHelpNormal, helpFocusVisible ? styles.otpHelpFocused : '']
    .filter(Boolean)
    .join(' ')

  return (
    <>
      {isWide ? (
        <div className={styles.otpHeader}>
          <div
            role="button"
            tabIndex={backTabindex}
            aria-label={texts.backLabel}
            className={backClass}
            onClick={goBackToEntry}
            onFocus={onBackFocus}
            onBlur={onBackBlur}
            onKeyDown={onBackKeydown}
          >
            <CwIcon
              name="common--dir--arrow-left-line"
              prefix="icon"
              size={backArrowIconStyles.size ?? 1}
              className={backArrowIconStyles.class}
            />
          </div>
          <span className={styles.otpTitleBar}>{texts.otpNavTitle}</span>
          <div
            role="button"
            tabIndex={helpTabindex}
            aria-label={texts.otpHelpLabel}
            className={helpClass}
            onClick={handleOtpHelp}
            onFocus={onHelpFocus}
            onBlur={onHelpBlur}
            onKeyDown={onHelpKeydown}
          >
            <CwIcon
              name="common--commerce--service-line"
              prefix="icon"
              size={helpIconStyles.size ?? 1}
              className={helpIconStyles.class}
            />
          </div>
        </div>
      ) : null}

      {isWide ? <div className={styles.otpMainTitle}>{texts.otpMainTitle}</div> : null}

      <p className={styles.otpSub}>{otpHintDisplay}</p>

      <div className="relative mt-2" onClick={focusOtpInput}>
        <input
          ref={otpInputRef}
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          disabled={otpLoading}
          className={styles.otpHiddenInput}
          aria-label={texts.otpNavTitle}
          value={otpDigits}
          onChange={handleOtpInput}
          onFocus={() => setOtpInputFocused(true)}
          onBlur={() => setOtpInputFocused(false)}
        />
        <div className={styles.otpCellsRow} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <div
              key={index}
              className={[
                styles.otpCell,
                index === otpDigits.length && otpInputFocused ? styles.otpCellActive : '',
                otpDigits[index] ? styles.otpCellFilled : '',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {otpDigits[index] || ''}
            </div>
          ))}
        </div>
      </div>

      {otpError ? <div className={styles.otpError}>{otpError}</div> : null}

      <div className={styles.otpResendRow}>
        <CwCountDownButton
          ref={resendBtnRef}
          type="primary"
          variant="text"
          size="medium"
          beforeStart={handleResendAsync}
          disabled={otpLoading}
          texts={countDownButtonTextsMerged}
        />
      </div>
    </>
  )
}