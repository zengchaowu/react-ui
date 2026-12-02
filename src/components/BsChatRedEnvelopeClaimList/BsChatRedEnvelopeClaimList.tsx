import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatRedEnvelopeClaimListProps } from './types'
import './BsChatRedEnvelopeClaimList.css'

export default function BsChatRedEnvelopeClaimList({
  rows,
  loading = false,
}: BsChatRedEnvelopeClaimListProps) {
  const t = useCwText()

  if (rows.length) {
    return (
      <section className="chat-red-envelope-detail__list">
        {rows.map((row) => (
          <div
            key={row.userId}
            className={[
              'chat-red-envelope-detail__row',
              row.isSenderRow && 'chat-red-envelope-detail__row--sender',
            ]
              .filter(Boolean)
              .join(' ')}
          >
            <img
              className="chat-red-envelope-detail__row-avatar"
              src={row.avatar || CHAT_DEFAULT_AVATAR_SRC}
              alt=""
              draggable="false"
              decoding="async"
            />
            <div className="chat-red-envelope-detail__row-main">
              <span className="chat-red-envelope-detail__row-name">{row.name}</span>
              {row.claimedAtLabel ? (
                <span className="chat-red-envelope-detail__row-time">{row.claimedAtLabel}</span>
              ) : null}
            </div>
            <div className="chat-red-envelope-detail__row-tail">
              {row.isBestLuck ? (
                <span className="chat-red-envelope-detail__best-luck">
                  {t('chatIm.redEnvelope.bestLuck')}
                </span>
              ) : null}
              <span className="chat-red-envelope-detail__row-amount">
                {row.amount.toFixed(2)}
                {t('chatIm.redEnvelope.currencyUnit')}
              </span>
            </div>
          </div>
        ))}
      </section>
    )
  }

  if (loading) {
    return (
      <p className="chat-red-envelope-detail__empty">
        {t('chatIm.redEnvelope.loadingClaims')}
      </p>
    )
  }

  return (
    <p className="chat-red-envelope-detail__empty">
      {t('chatIm.redEnvelope.emptyClaims')}
    </p>
  )
}