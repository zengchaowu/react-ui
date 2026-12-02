import { chatNavBackIconName } from '@zengchaowu/shared/constants/chat/chatNavIcons'
import { CwIcon } from '../CwIcon'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatRedEnvelopeSendNavProps } from './types'
import './BsChatRedEnvelopeSendNav.css'

export default function BsChatRedEnvelopeSendNav({
  leadingNav = 'back',
  onCancel,
}: BsChatRedEnvelopeSendNavProps) {
  const t = useCwText()

  return (
    <header className="chat-red-envelope-send__nav">
      {leadingNav === 'back' ? (
        <button
          type="button"
          className="chat-red-envelope-send__nav-btn"
          aria-label={t('chatIm.common.back')}
          onClick={() => onCancel?.()}
        >
          <CwIcon name={chatNavBackIconName} prefix="icon" size={1.375} />
        </button>
      ) : (
        <div className="chat-red-envelope-send__nav-spacer" aria-hidden="true" />
      )}
      <h1 className="chat-red-envelope-send__nav-title">
        {t('chatIm.redEnvelope.sendTitle')}
      </h1>
      {leadingNav === 'close' ? (
        <button
          type="button"
          className="chat-red-envelope-send__nav-btn"
          aria-label={t('chatIm.common.close')}
          onClick={() => onCancel?.()}
        >
          <CwIcon name="common--status--close-line" prefix="icon" size={1.375} />
        </button>
      ) : (
        <div className="chat-red-envelope-send__nav-spacer" aria-hidden="true" />
      )}
    </header>
  )
}