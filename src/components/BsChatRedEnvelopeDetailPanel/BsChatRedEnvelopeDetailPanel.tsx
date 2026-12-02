import { chatNavBackIconName } from '@zengchaowu/shared/constants/chat/chatNavIcons'
import { CwIcon } from '../CwIcon'
import { BsChatRedEnvelopeClaimList } from '../BsChatRedEnvelopeClaimList'
import { useRedEnvelopeDetailViewModel } from '../../chatKit/hooks/wallet/useRedEnvelopeDetailViewModel'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatRedEnvelopeDetailPanelProps } from './types'
import './BsChatRedEnvelopeDetailPanel.css'

export default function BsChatRedEnvelopeDetailPanel(props: BsChatRedEnvelopeDetailPanelProps) {
  const {
    layoutHost = 'fullscreen',
    embedded = false,
    leadingNav = 'back',
    claimsLoading,
    onBack,
  } = props

  const t = useCwText()

  const {
    isLucky,
    greetingText,
    senderAvatarSrc,
    senderTitle,
    viewerHasClaimed,
    amountInteger,
    amountFraction,
    senderHeroStatsText,
    statsBarText,
    showRefundHint,
    claimRows,
  } = useRedEnvelopeDetailViewModel(props)

  return (
    <div
      className={[
        'chat-red-envelope-detail',
        layoutHost === 'dialog' && 'chat-red-envelope-detail--in-dialog',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <header
        className={[
          'chat-red-envelope-detail__header',
          leadingNav === 'close' && 'chat-red-envelope-detail__header--close-trailing',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="chat-red-envelope-detail__header-curve" aria-hidden="true" />
        {!embedded ? (
          <button
            type="button"
            className="chat-red-envelope-detail__nav-btn"
            aria-label={
              leadingNav === 'close' ? t('chatIm.common.close') : t('chatIm.common.back')
            }
            onClick={() => onBack?.()}
          >
            {leadingNav === 'close' ? (
              <CwIcon name="common--status--close-line" prefix="icon" size={1.375} />
            ) : (
              <CwIcon name={chatNavBackIconName} prefix="icon" size={1.375} />
            )}
          </button>
        ) : null}
      </header>

      <div className="chat-red-envelope-detail__scroll">
        <section className="chat-red-envelope-detail__hero">
          <div className="chat-red-envelope-detail__sender">
            <img
              className="chat-red-envelope-detail__avatar"
              src={senderAvatarSrc}
              alt=""
              draggable="false"
              decoding="async"
            />
            {isLucky ? (
              <span className="chat-red-envelope-detail__lucky-badge">
                {t('chatIm.redEnvelope.luckyBadge')}
              </span>
            ) : null}
            <p className="chat-red-envelope-detail__sender-line">{senderTitle}</p>
          </div>
          <p className="chat-red-envelope-detail__greeting">{greetingText}</p>

          {senderHeroStatsText ? (
            <p className="chat-red-envelope-detail__sender-progress">{senderHeroStatsText}</p>
          ) : null}

          {viewerHasClaimed ? (
            <div className="chat-red-envelope-detail__mine">
              <p className="chat-red-envelope-detail__mine-amount">
                <span className="chat-red-envelope-detail__mine-amount-int">
                  {amountInteger}
                </span>
                <span className="chat-red-envelope-detail__mine-amount-frac">
                  {amountFraction}
                </span>
                <span className="chat-red-envelope-detail__mine-amount-unit">
                  {t('chatIm.redEnvelope.currencyUnit')}
                </span>
              </p>
              <p className="chat-red-envelope-detail__mine-hint">
                {t('chatIm.redEnvelope.savedToWallet')}
              </p>
            </div>
          ) : null}
        </section>

        {statsBarText ? (
          <p className="chat-red-envelope-detail__stats">{statsBarText}</p>
        ) : null}

        <BsChatRedEnvelopeClaimList rows={claimRows} loading={claimsLoading} />

        {showRefundHint ? (
          <p className="chat-red-envelope-detail__refund">
            {t('chatIm.redEnvelope.refundHint')}
          </p>
        ) : null}
      </div>
    </div>
  )
}