import { CwInput } from '../CwInput'
import { CwSelect } from '../CwSelect'
import { BsChatRedEnvelopeSendNav } from '../BsChatRedEnvelopeSendNav'
import { CHAT_WALLET_RED_ENVELOPE_ICON_SRC } from '../../chatKit/constants/chatWalletAssets'
import { useRedEnvelopeSendPanelForm } from '../../chatKit/hooks/wallet/useRedEnvelopeSendPanelForm'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatRedEnvelopeSendPanelProps } from './types'
import './BsChatRedEnvelopeSendPanel.css'

export default function BsChatRedEnvelopeSendPanel(props: BsChatRedEnvelopeSendPanelProps) {
  const {
    layoutHost = 'fullscreen',
    embedded = false,
    leadingNav = 'back',
    onCancel,
    onSuccess,
  } = props

  const t = useCwText()

  const {
    packetMode,
    amountText,
    countText,
    greetingText,
    submitting,
    isLuckyMode,
    packetTypeOptions,
    displayAmount,
    memberHint,
    canSubmit,
    onAmountInput,
    onCountInput,
    onGreetingInput,
    onPacketModeChange,
    onSubmit,
  } = useRedEnvelopeSendPanelForm(props, () => onSuccess?.())

  return (
    <div
      className={[
        'chat-red-envelope-send',
        layoutHost === 'dialog' && 'chat-red-envelope-send--in-dialog',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!embedded ? (
        <BsChatRedEnvelopeSendNav leadingNav={leadingNav} onCancel={() => onCancel?.()} />
      ) : null}

      <div className="chat-red-envelope-send__scroll">
        <div className="chat-red-envelope-send__type">
          <CwSelect
            value={packetMode}
            options={packetTypeOptions}
            size="medium"
            clearable={false}
            onChange={onPacketModeChange}
          />
        </div>

        <section className="chat-red-envelope-send__rows">
          {isLuckyMode ? (
            <div className="chat-red-envelope-send__row-group">
              <div className="chat-red-envelope-send__row">
                <img
                  className="chat-red-envelope-send__row-icon-img"
                  src={CHAT_WALLET_RED_ENVELOPE_ICON_SRC}
                  alt=""
                  aria-hidden="true"
                  draggable="false"
                  decoding="async"
                />
                <span className="chat-red-envelope-send__row-label">
                  {t('chatIm.redEnvelope.countLabel')}
                </span>
                <div className="chat-red-envelope-send__row-value">
                  <CwInput
                    value={countText}
                    align="right"
                    placeholder={t('chatIm.redEnvelope.countPlaceholder')}
                    clearable={false}
                    appearance="embedded"
                    className="min-w-0 w-full"
                    onChange={onCountInput}
                    suffixSlot={
                      <span className="text-base leading-none text-[var(--text-color-placeholder)]">
                        {t('chatIm.redEnvelope.countUnit')}
                      </span>
                    }
                  />
                </div>
              </div>
              <p className="chat-red-envelope-send__row-hint">{memberHint}</p>
            </div>
          ) : null}

          <div className="chat-red-envelope-send__row">
            <span
              className={[
                'chat-red-envelope-send__row-icon',
                isLuckyMode
                  ? 'chat-red-envelope-send__row-icon--lucky'
                  : 'chat-red-envelope-send__row-icon--amount',
              ].join(' ')}
              aria-hidden="true"
            >
              {isLuckyMode ? t('chatIm.redEnvelope.luckyBadge') : '¥'}
            </span>
            <span className="chat-red-envelope-send__row-label">
              {isLuckyMode
                ? t('chatIm.redEnvelope.totalAmountLabel')
                : t('chatIm.redEnvelope.amountLabel')}
            </span>
            <div className="chat-red-envelope-send__row-value">
              <CwInput
                value={amountText}
                prefix="¥"
                align="right"
                placeholder="0.00"
                clearable={false}
                appearance="embedded"
                className="min-w-0 w-full"
                onChange={onAmountInput}
              />
            </div>
          </div>

          <div className="chat-red-envelope-send__row">
            <input
              value={greetingText}
              type="text"
              maxLength={60}
              placeholder={t('chatIm.redEnvelope.greetingPlaceholder')}
              className="chat-red-envelope-send__greeting-input"
              onChange={(event) => onGreetingInput(event.target.value)}
            />
          </div>
        </section>

        <p className="chat-red-envelope-send__amount-display">
          <span className="chat-red-envelope-send__amount-display-currency">¥</span>
          <span className="chat-red-envelope-send__amount-display-value">{displayAmount}</span>
        </p>

        <button
          type="button"
          className="chat-red-envelope-send__submit"
          disabled={!canSubmit}
          onClick={() => {
            void onSubmit()
          }}
        >
          {submitting ? t('chatIm.redEnvelope.submitting') : t('chatIm.redEnvelope.submit')}
        </button>

        <p className="chat-red-envelope-send__footer">{t('chatIm.redEnvelope.refundHint')}</p>
      </div>
    </div>
  )
}