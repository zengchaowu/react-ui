import {
  APP_OVERLAY_SAFE_BOTTOM_CLASS,
  APP_OVERLAY_SAFE_TOP_CLASS,
} from '@zengchaowu/ui-shared/constants/appSafeAreaClasses'
import { CwButton } from '../CwButton'
import { CwCell, CwCellGroup } from '../CwCell'
import { CwDiv } from '../CwDiv'
import { CwGrid } from '../CwGrid'
import { CwIcon } from '../CwIcon'
import { CwLoading } from '../CwLoading'
import { CwNavBar, CW_NAV_BAR_ICON_BUTTON_CLASS } from '../CwNavBar'
import { CwNumberInput } from '../CwNumberInput'
import { useAiChatWalletRechargeDialog } from '../aiChat/useAiChatWalletRechargeDialog'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatWalletRechargeDeps } from './types'

export interface BsAiChatWalletRechargeDialogProps {
  close: () => void
  narrow?: boolean
  /** 宿主注入的订单 / 支付能力 */
  deps: AiChatWalletRechargeDeps
  /** 栈上的支付页：微信支付 / PayPal */
  payPhase?: 'wechat' | 'paypal'
  payAmount?: number
  payOrderId?: number | string | null
  payQrUrl?: string
  payPaypalUrl?: string
  /** 支付成功后关掉整个充值流程（含表单栈帧） */
  dismissFlow?: () => void
}

const PRESET_CNY = [6, 12, 30, 68, 128, 328] as const

const amountInputClass =
  '[&_.overflow-hidden.outline-none.relative]:box-border [&_.overflow-hidden.outline-none.relative]:h-10 [&_.overflow-hidden.outline-none.relative]:min-h-10 [&_.overflow-hidden.outline-none.relative]:rounded-lg [&_input]:h-full [&_input]:py-0 [&_.overflow-hidden.outline-none.relative>*:last-child]:pr-3'

const presetButtonClass =
  'box-border flex h-10 w-full min-w-0 cursor-pointer items-center justify-center rounded-lg border px-2 text-sm leading-none tabular-nums transition-[border-color,background-color,color] duration-150 hover:bg-[var(--bg-color-component-hover)]'

const activeOptionClass =
  'border-[var(--brand-color-6)] bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-primary)]'

const inactiveOptionClass =
  'border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-secondary)]'

/** 钱包充值弹窗：窄屏为整页、宽屏为 modal 内容；含微信扫码与 PayPal 支付页 */
export default function BsAiChatWalletRechargeDialog({
  close,
  narrow = false,
  deps,
  payPhase,
  payAmount,
  payOrderId = null,
  payQrUrl,
  payPaypalUrl,
  dismissFlow,
}: BsAiChatWalletRechargeDialogProps) {
  const t = useAiChatUserText()

  const {
    loading,
    submitting,
    walletAvailable,
    amount,
    payMethod,
    step,
    qrUrl,
    paypalApprovalUrl,
    cny,
    walletShort,
    canConfirm,
    wechatPayLabel,
    setAmount,
    setPayMethod,
    pickPreset,
    onSubmit,
    backToForm,
    onNavBack,
    openPaypalWindow,
  } = useAiChatWalletRechargeDialog({
    close,
    deps,
    payPhase,
    payAmount,
    payOrderId,
    payQrUrl,
    payPaypalUrl,
    dismissFlow,
  })

  return (
    <div
      className={[
        'box-border flex w-full min-w-0 flex-col bg-[var(--bg-color-container)]',
        narrow
          ? `h-full min-h-0 bg-[var(--bg-color-page)] ${APP_OVERLAY_SAFE_BOTTOM_CLASS}`
          : 'min-h-0',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {narrow ? (
        <div
          className={['shrink-0 bg-[var(--bg-color-container)]', APP_OVERLAY_SAFE_TOP_CLASS]
            .filter(Boolean)
            .join(' ')}
        >
          <CwNavBar
            appearance="full-width"
            bordered={false}
            title={t('aiChatUser.wallet.title')}
            titleAlign="absolute"
            className="shrink-0"
            innerClass="px-1.5"
            texts={{ ariaLabel: t('aiChatUser.wallet.title') }}
            leftSlot={
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('aiChatUser.common.back')}
                onClick={onNavBack}
              >
                <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
              </button>
            }
          />
        </div>
      ) : null}

      {loading && walletAvailable == null && step === 'form' ? (
        <div className="flex min-h-40 flex-1 items-center justify-center">
          <CwLoading type="spinner" size="small" />
        </div>
      ) : step === 'form' ? (
        <>
          <CwDiv
            className={['min-h-0 min-w-0', narrow ? 'flex-1' : '']
              .filter(Boolean)
              .join(' ')}
            contentClass={
              narrow
                ? 'box-border flex min-h-full flex-col gap-3 pb-5 pt-3'
                : 'box-border flex flex-col gap-5 px-4 py-4'
            }
          >
            {narrow ? (
              <CwCellGroup appearance="compact-row">
                <CwCell
                  title={t('aiChatUser.common.walletBalance')}
                  clickable={false}
                  showArrow={false}
                  showUnderline={false}
                  rightSlot={
                    <span className="text-sm tabular-nums text-[var(--text-color-primary)]">
                      {walletShort}
                    </span>
                  }
                />
              </CwCellGroup>
            ) : (
              <div className="flex flex-col gap-3" role="list">
                <div
                  className="flex items-center justify-between gap-4 text-sm leading-[1.5]"
                  role="listitem"
                >
                  <span className="shrink-0 text-[var(--text-color-secondary)]">
                    {t('aiChatUser.common.walletBalance')}
                  </span>
                  <span className="min-w-0 text-right tabular-nums text-[var(--text-color-primary)]">
                    {walletShort}
                  </span>
                </div>
              </div>
            )}

            <section
              className={['min-w-0', narrow ? 'mx-2' : ''].filter(Boolean).join(' ')}
              aria-label={t('aiChatUser.wallet.amountSection')}
            >
              <h3 className="mb-2 text-sm font-medium leading-[1.5] text-[var(--text-color-primary)]">
                {t('aiChatUser.common.chooseAmount')}
              </h3>
              <CwGrid columns={3} gutter={8} rowGap={8} role="group">
                {PRESET_CNY.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={[
                      presetButtonClass,
                      cny === n ? activeOptionClass : inactiveOptionClass,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => pickPreset(n)}
                  >
                    ¥{n}
                  </button>
                ))}
              </CwGrid>
            </section>

            <section className={['min-w-0', narrow ? 'mx-2' : ''].filter(Boolean).join(' ')}>
              <h3 className="mb-2 text-sm font-medium leading-[1.5] text-[var(--text-color-primary)]">
                {t('aiChatUser.common.customAmount')}
              </h3>
              <CwNumberInput
                value={amount}
                onChange={(value) => {
                  const next = typeof value === 'string' ? Number(value) : value
                  setAmount(Number.isNaN(next) ? 0 : next)
                }}
                className={amountInputClass}
                placeholder="0.00"
                showLabel={false}
                min={0.01}
                step={0.01}
                allowDecimal
                clearable={false}
                disabled={submitting}
                iconSlot={
                  <span className="text-sm leading-none text-[var(--text-color-secondary)]">
                    ¥
                  </span>
                }
                suffixSlot={
                  <span className="text-sm leading-none text-[var(--text-color-secondary)]">
                    {t('aiChatUser.common.currencyUnit')}
                  </span>
                }
              />
            </section>

            <section
              className={['min-w-0', narrow ? 'mx-2' : ''].filter(Boolean).join(' ')}
              aria-label={t('aiChatUser.wallet.payMethod')}
            >
              <h3 className="mb-2 text-sm font-medium leading-[1.5] text-[var(--text-color-primary)]">
                {t('aiChatUser.wallet.payMethod')}
              </h3>
              <CwGrid columns={2} gutter={8} rowGap={8} role="radiogroup">
                <button
                  type="button"
                  className={[
                    presetButtonClass,
                    payMethod === 'wechat' ? activeOptionClass : inactiveOptionClass,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setPayMethod('wechat')}
                >
                  {t('aiChatUser.wallet.wechatPay')}
                </button>
                <button
                  type="button"
                  className={[
                    presetButtonClass,
                    payMethod === 'paypal' ? activeOptionClass : inactiveOptionClass,
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  onClick={() => setPayMethod('paypal')}
                >
                  PayPal
                </button>
              </CwGrid>
            </section>
          </CwDiv>

          <div className="flex w-full min-w-0 shrink-0 flex-wrap items-center justify-end gap-3 px-4 pb-4 pt-3">
            <CwButton
              type="primary"
              className={narrow ? 'h-10 flex-1' : undefined}
              loading={submitting}
              disabled={!canConfirm}
              onClick={onSubmit}
            >
              {payMethod === 'wechat'
                ? wechatPayLabel
                : t('aiChatUser.wallet.goPaypal')}
            </CwButton>
          </div>
        </>
      ) : step === 'wechat' ? (
        <>
          <CwDiv
            className={['min-h-0 min-w-0', narrow ? 'flex-1' : '']
              .filter(Boolean)
              .join(' ')}
            contentClass="box-border flex flex-col items-center gap-4 px-4 py-6"
          >
            <p className="m-0 text-center text-sm leading-[1.5] text-[var(--text-color-secondary)]">
              {t('aiChatUser.wallet.scanHint')}
            </p>
            <p className="m-0 text-center text-2xl font-semibold leading-[1.3] tabular-nums text-[var(--text-color-primary)]">
              ¥{cny.toFixed(2)}
            </p>
            <div className="flex min-h-[13.75rem] items-center justify-center">
              {qrUrl ? (
                <img
                  src={qrUrl}
                  width={220}
                  height={220}
                  className="block h-[13.75rem] w-[13.75rem] bg-white"
                  alt={t('aiChatUser.wallet.qrAlt')}
                />
              ) : (
                <CwLoading type="spinner" size="small" />
              )}
            </div>
            <p className="m-0 text-center text-sm leading-[1.5] text-[var(--text-color-secondary)]">
              {t('aiChatUser.wallet.autoCreditHint')}
            </p>
          </CwDiv>
          <div className="flex w-full min-w-0 shrink-0 flex-wrap items-center justify-end gap-3 px-4 pb-4 pt-3">
            <CwButton
              type="default"
              className={narrow ? 'h-10 flex-1' : undefined}
              onClick={backToForm}
            >
              {t('aiChatUser.wallet.backToAmount')}
            </CwButton>
          </div>
        </>
      ) : (
        <>
          <CwDiv
            className={['min-h-0 min-w-0', narrow ? 'flex-1' : '']
              .filter(Boolean)
              .join(' ')}
            contentClass="box-border flex flex-col items-center gap-4 px-4 py-6"
          >
            <p className="m-0 text-center text-sm leading-[1.5] text-[var(--text-color-secondary)]">
              {t('aiChatUser.wallet.paypalHint')}
            </p>
            <p className="m-0 text-center text-2xl font-semibold leading-[1.3] tabular-nums text-[var(--text-color-primary)]">
              ¥{cny.toFixed(2)}
            </p>
            <p className="m-0 text-center text-sm leading-[1.5] text-[var(--text-color-secondary)]">
              {t('aiChatUser.wallet.paypalReturnHint')}
            </p>
          </CwDiv>
          <div className="flex w-full min-w-0 shrink-0 flex-wrap items-center justify-end gap-3 px-4 pb-4 pt-3">
            <CwButton
              type="default"
              className={narrow ? 'h-10 flex-1' : undefined}
              onClick={backToForm}
            >
              {t('aiChatUser.wallet.backToAmount')}
            </CwButton>
            <CwButton
              type="primary"
              className={narrow ? 'h-10 flex-1' : undefined}
              onClick={() => openPaypalWindow(paypalApprovalUrl)}
            >
              {t('aiChatUser.wallet.reopenPaypal')}
            </CwButton>
          </div>
        </>
      )}
    </div>
  )
}