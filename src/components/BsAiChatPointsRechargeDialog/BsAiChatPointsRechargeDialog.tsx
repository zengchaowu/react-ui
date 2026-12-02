import { formatAmount, type AmountInput } from '@zengchaowu/shared/functions/money/amount'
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
import { useAiChatPointsRechargeDialog } from '../aiChat/useAiChatPointsRechargeDialog'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'
import type { AiChatPointsRechargeDeps } from './types'

export interface BsAiChatPointsRechargeDialogProps {
  close: () => void
  narrow?: boolean
  /** 宿主注入的余额 / 下单能力 */
  deps: AiChatPointsRechargeDeps
}

const PRESET_CNY = [6, 12, 30, 68, 128, 328] as const

function formatPoints(n: AmountInput | null | undefined): string {
  if (n == null) return '—'
  return formatAmount(n)
}

const amountInputClass =
  '[&_.overflow-hidden.outline-none.relative]:box-border [&_.overflow-hidden.outline-none.relative]:h-10 [&_.overflow-hidden.outline-none.relative]:min-h-10 [&_.overflow-hidden.outline-none.relative]:rounded-lg [&_input]:h-full [&_input]:py-0 [&_.overflow-hidden.outline-none.relative>*:last-child]:pr-3'

const presetButtonClass =
  'box-border flex h-10 w-full min-w-0 cursor-pointer items-center justify-center rounded-lg border px-2 text-sm leading-none tabular-nums transition-[border-color,background-color,color] duration-150 hover:bg-[var(--bg-color-component-hover)]'

/** 积分充值弹窗：窄屏为整页、宽屏为 modal 内容 */
export default function BsAiChatPointsRechargeDialog({
  close,
  narrow = false,
  deps,
}: BsAiChatPointsRechargeDialogProps) {
  const t = useAiChatUserText()

  const {
    loading,
    purchasing,
    walletAvailable,
    pointsBalance,
    amount,
    rateText,
    cny,
    previewPoints,
    walletShort,
    walletInsufficient,
    canConfirm,
    setAmount,
    pickPreset,
    onWalletRecharge,
    onSubmit,
  } = useAiChatPointsRechargeDialog({ close, deps })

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
      {/* 顶栏连同状态栏安全区一起铺容器底色，对齐系统设置窄屏页 */}
      {narrow ? (
        <div
          className={['shrink-0 bg-[var(--bg-color-container)]', APP_OVERLAY_SAFE_TOP_CLASS]
            .filter(Boolean)
            .join(' ')}
        >
          <CwNavBar
            appearance="full-width"
            bordered={false}
            title={t('aiChatUser.points.title')}
            titleAlign="absolute"
            className="shrink-0"
            innerClass="px-1.5"
            texts={{ ariaLabel: t('aiChatUser.points.title') }}
            leftSlot={
              <button
                type="button"
                className={CW_NAV_BAR_ICON_BUTTON_CLASS}
                aria-label={t('aiChatUser.common.back')}
                onClick={close}
              >
                <CwIcon name="common--dir--arrow-left-line" prefix="icon" size={1.25} />
              </button>
            }
          />
        </div>
      ) : null}

      {loading && walletAvailable == null ? (
        <div className="flex min-h-40 flex-1 items-center justify-center">
          <CwLoading type="spinner" size="small" />
        </div>
      ) : (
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
                  title={t('aiChatUser.points.current')}
                  clickable={false}
                  showArrow={false}
                  rightSlot={
                    <span className="text-sm tabular-nums text-[var(--text-color-primary)]">
                      {formatPoints(pointsBalance)}
                    </span>
                  }
                />
                <CwCell
                  title={t('aiChatUser.common.walletBalance')}
                  clickable={false}
                  showArrow={false}
                  rightSlot={
                    <span className="text-sm tabular-nums text-[var(--text-color-primary)]">
                      {walletShort}
                    </span>
                  }
                />
                <CwCell
                  title={t('aiChatUser.points.rate')}
                  clickable={false}
                  showArrow={false}
                  showUnderline={false}
                  rightSlot={
                    <span className="text-sm tabular-nums text-[var(--text-color-primary)]">
                      {rateText}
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
                    {t('aiChatUser.points.current')}
                  </span>
                  <span className="min-w-0 text-right tabular-nums text-[var(--text-color-primary)]">
                    {formatPoints(pointsBalance)}
                  </span>
                </div>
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
                <div
                  className="flex items-center justify-between gap-4 text-sm leading-[1.5]"
                  role="listitem"
                >
                  <span className="shrink-0 text-[var(--text-color-secondary)]">
                    {t('aiChatUser.points.rate')}
                  </span>
                  <span className="min-w-0 text-right tabular-nums text-[var(--text-color-primary)]">
                    {rateText}
                  </span>
                </div>
              </div>
            )}

            <section
              className={['min-w-0', narrow ? 'mx-2' : ''].filter(Boolean).join(' ')}
              aria-label={t('aiChatUser.points.amountSection')}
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
                      cny === n
                        ? 'border-[var(--brand-color-6)] bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-primary)]'
                        : 'border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-secondary)]',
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
                disabled={purchasing}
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

            {narrow ? (
              <CwCellGroup appearance="compact-row">
                <CwCell
                  title={t('aiChatUser.points.expected')}
                  clickable={false}
                  showArrow={false}
                  showUnderline={false}
                  rightSlot={
                    <span className="text-sm tabular-nums text-[var(--text-color-primary)]">
                      {t('aiChatUser.points.expectedPointsValue', {
                        amount: formatPoints(previewPoints),
                      })}
                    </span>
                  }
                />
              </CwCellGroup>
            ) : (
              <div className="flex items-center justify-between gap-4 text-sm leading-[1.5]">
                <span className="shrink-0 text-[var(--text-color-secondary)]">
                  {t('aiChatUser.points.expected')}
                </span>
                <span className="min-w-0 text-right tabular-nums text-[var(--text-color-primary)]">
                  {t('aiChatUser.points.expectedPointsValue', {
                    amount: formatPoints(previewPoints),
                  })}
                </span>
              </div>
            )}
            {walletInsufficient ? (
              <p
                className={[
                  '-mt-2 flex flex-wrap items-center gap-1 text-sm leading-[1.5] text-[var(--error-color-6)]',
                  narrow ? 'mx-2' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {t('aiChatUser.points.insufficientBalance')}
                <button
                  type="button"
                  className="cursor-pointer border-0 bg-transparent p-0 text-sm leading-[1.5] text-[var(--brand-color-6)]"
                  onClick={onWalletRecharge}
                >
                  {t('aiChatUser.points.rechargeWallet')}
                </button>
              </p>
            ) : null}
          </CwDiv>

          <div className="flex w-full min-w-0 shrink-0 flex-wrap items-center justify-end gap-3 px-4 pb-4 pt-3">
            <CwButton
              type="primary"
              className={narrow ? 'h-10 flex-1' : undefined}
              loading={purchasing}
              disabled={!canConfirm}
              onClick={onSubmit}
            >
              {t('aiChatUser.points.submit')}
            </CwButton>
          </div>
        </>
      )}
    </div>
  )
}