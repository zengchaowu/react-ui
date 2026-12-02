import { BsChatRedEnvelopeOpenSealShape } from '../BsChatRedEnvelopeOpenSealShape'
import { useRedEnvelopeOpenPanelModel } from '../../chatKit/hooks/wallet/useRedEnvelopeOpenPanelModel'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatRedEnvelopeOpenPanelProps } from './types'
import './BsChatRedEnvelopeOpenPanel.css'

export default function BsChatRedEnvelopeOpenPanel(props: BsChatRedEnvelopeOpenPanelProps) {
  const { layoutHost = 'fullscreen', senderName, onClose, onViewDetail, onClaimed } = props

  const t = useCwText()

  const {
    claiming,
    spinning,
    avatarSrc,
    centerTitle,
    centerTitleClass,
    showOpenButton,
    showResultAmount,
    showDetailLink,
    detailLinkText,
    footerHint,
    onViewDetailClick,
    onOpenClick,
  } = useRedEnvelopeOpenPanelModel(props, {
    viewDetail: () => onViewDetail?.(),
    claimed: (amount) => onClaimed?.(amount),
  })

  return (
    <div
      className={[
        'chat-red-envelope-open',
        layoutHost === 'dialog' && 'chat-red-envelope-open--in-dialog',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="chat-red-envelope-open__envelope">
        <BsChatRedEnvelopeOpenSealShape />

        <div className="chat-red-envelope-open__content">
          <div className="chat-red-envelope-open__head">
            <div className="chat-red-envelope-open__sender">
              <img
                className="chat-red-envelope-open__avatar"
                src={avatarSrc}
                alt=""
                draggable="false"
                decoding="async"
              />
              <span className="chat-red-envelope-open__sender-name">
                {t('chatIm.redEnvelope.senderEnvelope', { name: senderName })}
              </span>
            </div>

            <p className={centerTitleClass}>{centerTitle}</p>
          </div>

          <div className="chat-red-envelope-open__action-slot">
            {showOpenButton ? (
              <button
                type="button"
                className={[
                  'chat-red-envelope-open__open-btn',
                  spinning && 'chat-red-envelope-open__open-btn--spinning',
                ]
                  .filter(Boolean)
                  .join(' ')}
                disabled={claiming}
                aria-label={t('chatIm.redEnvelope.open')}
                onClick={() => {
                  void onOpenClick()
                }}
              >
                <span className="chat-red-envelope-open__open-char">
                  {t('chatIm.redEnvelope.open')}
                </span>
              </button>
            ) : (
              <p
                className={[
                  'chat-red-envelope-open__status',
                  !showResultAmount && 'chat-red-envelope-open__status--muted',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {footerHint}
              </p>
            )}
          </div>

          {showDetailLink ? (
            <button
              type="button"
              className="chat-red-envelope-open__luck-link"
              onClick={onViewDetailClick}
            >
              {detailLinkText}
            </button>
          ) : null}
        </div>
      </div>

      <button
        type="button"
        className="chat-red-envelope-open__close"
        aria-label={t('chatIm.common.close')}
        onClick={() => onClose?.()}
      >
        <span aria-hidden="true">×</span>
      </button>
    </div>
  )
}