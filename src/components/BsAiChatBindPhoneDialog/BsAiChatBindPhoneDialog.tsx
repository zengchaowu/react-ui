import { showMessage } from '../../utils/appMessage'
import { useBindPhoneForm } from '../../hooks/useBindPhoneForm'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'

export interface BsAiChatBindPhoneDialogProps {
  initialPhone?: string
  /** 窄屏栈页：表单卡片化、页面底色由栈页提供 */
  narrow?: boolean
  /** 绑定成功回调（宿主刷新当前用户） */
  onBound?: () => void
  /** 发送绑定手机号验证码 */
  sendSms: (phone: string) => Promise<{ success: boolean; error?: string }>
  /** 校验验证码并绑定手机号 */
  bindPhone: (phone: string, code: string) => Promise<unknown>
}

/** 绑定手机号表单：手机号 + 短信验证码 */
export default function BsAiChatBindPhoneDialog({
  initialPhone,
  narrow = false,
  onBound,
  sendSms,
  bindPhone,
}: BsAiChatBindPhoneDialogProps) {
  const t = useAiChatUserText()

  const { phone, code, sending, binding, countdown, phoneOk, setPhone, setCode, onSend, onBind } =
    useBindPhoneForm({
      initialPhone,
      sendSms,
      bindPhone,
      onBound: () => onBound?.(),
      notify: showMessage,
      messages: {
        sent: t('aiChatUser.bindPhone.submitted'),
        bound: t('aiChatUser.bindPhone.success'),
        sendFailed: t('aiChatUser.bindPhone.sendFailed'),
        bindFailed: t('aiChatUser.bindPhone.failed'),
      },
    })

  const inputClass =
    'box-border w-full rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]'

  return (
    <div
      className={[
        'box-border flex w-full min-w-0 flex-col',
        narrow ? 'px-2 pb-5 pt-3' : 'p-4 pb-5',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div
        className={[
          'flex flex-col gap-3',
          narrow
            ? 'rounded-lg bg-[var(--bg-color-container)] p-3'
            : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-[var(--text-color-secondary)]">
            {t('aiChatUser.bindPhone.phoneLabel')}
          </span>
          <input
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            type="tel"
            maxLength={11}
            className={inputClass}
            placeholder={t('aiChatUser.bindPhone.phonePlaceholder')}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm text-[var(--text-color-secondary)]">
            {t('aiChatUser.bindPhone.codeLabel')}
          </span>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              type="text"
              maxLength={6}
              className="box-border min-w-0 flex-1 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--text-color-primary)] outline-none focus:border-[var(--brand-color-6)]"
              placeholder={t('aiChatUser.bindPhone.codePlaceholder')}
            />
            <button
              type="button"
              className="shrink-0 cursor-pointer rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              disabled={sending || countdown > 0 || !phoneOk}
              onClick={() => {
                void onSend()
              }}
            >
              {countdown > 0 ? `${countdown}s` : t('aiChatUser.bindPhone.sendCode')}
            </button>
          </div>
        </label>
      </div>
      <button
        type="button"
        className={[
          'cursor-pointer rounded-lg border-0 bg-[var(--brand-color-6)] px-3 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50',
          narrow ? 'mt-3' : 'mt-5',
        ]
          .filter(Boolean)
          .join(' ')}
        disabled={binding || !phoneOk || code.trim().length < 4}
        onClick={() => {
          void onBind()
        }}
      >
        {t('aiChatUser.bindPhone.submit')}
      </button>
    </div>
  )
}