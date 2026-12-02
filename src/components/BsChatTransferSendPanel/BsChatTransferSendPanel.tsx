import { useEffect, useRef, useState } from 'react'
import { chatNavBackIconName } from '@zengchaowu/shared/constants/chat/chatNavIcons'
import { CwIcon } from '../CwIcon'
import { CHAT_DEFAULT_AVATAR_SRC } from '../../chatKit/constants/chatDefaultAvatar'
import { useChatImText as useCwText } from '../../i18n/domains/chatIm'
import type { BsChatTransferSendPanelProps } from './types'
import './BsChatTransferSendPanel.css'

function parseAmountInput(value: unknown): number {
  const raw = String(value ?? '').trim()
  if (!raw) return NaN
  return Number(raw)
}

export default function BsChatTransferSendPanel({
  layoutHost = 'fullscreen',
  embedded = false,
  leadingNav = 'back',
  receiver,
  availableBalance,
  submitRequest,
  onCancel,
  onSuccess,
}: BsChatTransferSendPanelProps) {
  const t = useCwText()

  const [amountText, setAmountText] = useState('')
  const [greetingText, setGreetingText] = useState('')
  const [showNoteField, setShowNoteField] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const noteInputRef = useRef<HTMLInputElement | null>(null)

  const receiverAvatar = receiver.avatar?.trim() || CHAT_DEFAULT_AVATAR_SRC

  const hasValidAmount = (() => {
    const amount = parseAmountInput(amountText)
    return Number.isFinite(amount) && amount > 0
  })()

  // 对应 Vue `openNoteField()`：显示说明输入后聚焦
  useEffect(() => {
    if (showNoteField) {
      noteInputRef.current?.focus()
    }
  }, [showNoteField])

  function onAmountInput(event: React.ChangeEvent<HTMLInputElement>) {
    const sanitized = event.target.value.replace(/[^\d.]/g, '')
    const parts = sanitized.split('.')
    setAmountText(
      parts.length <= 1 ? sanitized : `${parts[0]}.${parts.slice(1).join('').slice(0, 2)}`,
    )
  }

  async function onSubmit() {
    if (!hasValidAmount || submitting) return
    const amount = parseAmountInput(amountText)
    const greeting =
      String(greetingText ?? '').trim() || t('chatIm.transfer.defaultGreeting')
    setSubmitting(true)
    try {
      await submitRequest({ amount, greeting })
      onSuccess?.()
    } catch {
      /* 错误提示与关窗由 ChatWalletSendFlowHost 处理 */
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      className={[
        'chat-transfer-send',
        layoutHost === 'dialog' && 'chat-transfer-send--in-dialog',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!embedded ? (
        <header
          className={[
            'chat-transfer-send__nav',
            leadingNav === 'close' && 'chat-transfer-send__nav--close-trailing',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          {leadingNav === 'back' ? (
            <button
              type="button"
              className="chat-transfer-send__nav-btn"
              aria-label={t('chatIm.common.back')}
              onClick={() => onCancel?.()}
            >
              <CwIcon name={chatNavBackIconName} prefix="icon" size={1.375} />
            </button>
          ) : (
            <button
              type="button"
              className="chat-transfer-send__nav-btn"
              aria-label={t('chatIm.common.close')}
              onClick={() => onCancel?.()}
            >
              <CwIcon name="common--status--close-line" prefix="icon" size={1.375} />
            </button>
          )}
        </header>
      ) : null}

      <div className="chat-transfer-send__scroll">
        <section className="chat-transfer-send__receiver">
          <p className="chat-transfer-send__receiver-label">
            {t('chatIm.transfer.toReceiver', { name: receiver.name })}
          </p>
          <img
            className="chat-transfer-send__receiver-avatar"
            src={receiverAvatar}
            alt=""
            draggable="false"
            decoding="async"
          />
        </section>

        <section className="chat-transfer-send__amount-block">
          <p className="chat-transfer-send__amount-label">
            {t('chatIm.transfer.amountLabel')}
          </p>
          <label className="chat-transfer-send__amount-field">
            <span className="chat-transfer-send__currency">¥</span>
            <input
              value={amountText}
              type="text"
              inputMode="decimal"
              autoComplete="off"
              placeholder=""
              className="chat-transfer-send__amount-input"
              onChange={onAmountInput}
            />
          </label>
          <div className="chat-transfer-send__divider" />

          <div className="chat-transfer-send__note-row">
            {!showNoteField ? (
              <button
                type="button"
                className="chat-transfer-send__note-trigger"
                onClick={() => setShowNoteField(true)}
              >
                {t('chatIm.transfer.addNote')}
              </button>
            ) : (
              <input
                ref={noteInputRef}
                value={greetingText}
                type="text"
                maxLength={60}
                placeholder={t('chatIm.transfer.notePlaceholder')}
                className="chat-transfer-send__note-input"
                onChange={(event) => setGreetingText(event.target.value)}
              />
            )}
          </div>
        </section>

        {availableBalance != null ? (
          <p className="chat-transfer-send__balance">
            {t('chatIm.transfer.availableBalance', {
              amount: availableBalance.toFixed(2),
            })}
          </p>
        ) : null}
      </div>

      <footer className="chat-transfer-send__footer">
        <button
          type="button"
          className={[
            'chat-transfer-send__submit',
            submitting && 'chat-transfer-send__submit--busy',
          ]
            .filter(Boolean)
            .join(' ')}
          disabled={!hasValidAmount || submitting}
          aria-busy={submitting}
          onClick={() => {
            void onSubmit()
          }}
        >
          {submitting ? t('chatIm.transfer.submitting') : t('chatIm.transfer.submit')}
        </button>
      </footer>
    </div>
  )
}