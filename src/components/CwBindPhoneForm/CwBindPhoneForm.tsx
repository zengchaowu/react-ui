import { showMessage } from '../../utils/appMessage'
import { useBindPhoneForm } from '../../hooks/useBindPhoneForm'
import type { BindPhoneFormMessages, BindPhoneNotify } from '../../hooks/useBindPhoneForm'
import { CwButton } from '../CwButton'
import { CwInput } from '../CwInput'
import { useSharedUiText } from '../../i18n/domains/sharedUi'

/** 表单文案覆盖：不传时用组件库 i18n（`sharedUi.bindAccount.*`） */
export interface CwBindPhoneFormTexts {
  phoneLabel?: string
  phonePlaceholder?: string
  codeLabel?: string
  codePlaceholder?: string
  sendCode?: string
  submit?: string
}

export interface CwBindPhoneFormProps<TUser = unknown> {
  /** 初始手机号（如登录态里已有） */
  initialPhone?: string
  /** 轻提示出口，默认用组件库 showMessage */
  notify?: BindPhoneNotify
  /** 提示文案覆盖（发送成功 / 绑定成功 / 失败兜底） */
  messages?: Partial<BindPhoneFormMessages>
  /** 表单文案覆盖 */
  texts?: CwBindPhoneFormTexts
  /** 发送验证码 */
  sendSms: (phone: string) => Promise<{ success: boolean; error?: string }>
  /** 校验验证码并绑定手机号 */
  bindPhone: (phone: string, code: string) => Promise<TUser>
  /** 绑定成功，回传 bindPhone 的返回值 */
  onBound?: (user: TUser) => void
  /** 提交按钮附加 class */
  submitClass?: string
}

/**
 * 手机号 + 短信验证码绑定表单：校验、倒计时、发送与绑定状态机在
 * `useBindPhoneForm`，这里只渲染表单。
 */
export default function CwBindPhoneForm<TUser = unknown>({
  initialPhone = '',
  notify,
  messages,
  texts,
  sendSms,
  bindPhone,
  onBound,
  submitClass = 'mt-3',
}: CwBindPhoneFormProps<TUser>) {
  const t = useSharedUiText()

  const { phone, code, sending, binding, countdown, phoneOk, setPhone, setCode, onSend, onBind } =
    useBindPhoneForm<TUser>({
      initialPhone,
      sendSms,
      bindPhone,
      onBound,
      notify: notify ?? showMessage,
      messages: {
        sent: messages?.sent ?? t('sharedUi.bindAccount.sent'),
        bound: messages?.bound ?? t('sharedUi.bindAccount.bound'),
        sendFailed: messages?.sendFailed ?? t('sharedUi.bindAccount.sendFailed'),
        bindFailed: messages?.bindFailed ?? t('sharedUi.bindAccount.bindFailed'),
      },
    })

  // 绑定成功后宿主通常会卸载表单；这里只在仍挂载时回调，避免重复触发
  const submitDisabled = binding || !phoneOk || code.trim().length < 4

  return (
    <div className="flex w-full min-w-0 flex-col">
      <div className="flex flex-col gap-4">
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm text-[var(--text-color-secondary)]">
            {texts?.phoneLabel ?? t('sharedUi.bindAccount.phoneLabel')}
          </span>
          <CwInput
            type="tel"
            maxLength={11}
            size="large"
            value={phone}
            placeholder={texts?.phonePlaceholder ?? t('sharedUi.bindAccount.phonePlaceholder')}
            onChange={(value) => setPhone(String(value))}
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className="text-sm text-[var(--text-color-secondary)]">
            {texts?.codeLabel ?? t('sharedUi.bindAccount.codeLabel')}
          </span>
          <CwInput
            maxLength={6}
            size="large"
            value={code}
            placeholder={texts?.codePlaceholder ?? t('sharedUi.bindAccount.codePlaceholder')}
            onChange={(value) => setCode(String(value))}
            suffix={
              <CwButton
                type="primary"
                variant="text"
                size="large"
                disabled={sending || countdown > 0 || !phoneOk}
                onClick={() => {
                  void onSend()
                }}
              >
                {countdown > 0
                  ? `${countdown}s`
                  : (texts?.sendCode ?? t('sharedUi.bindAccount.sendCode'))}
              </CwButton>
            }
          />
        </label>
      </div>
      <CwButton
        className={['w-full rounded-lg', submitClass].filter(Boolean).join(' ')}
        type="primary"
        size="large"
        disabled={submitDisabled}
        onClick={() => {
          void onBind()
        }}
      >
        {texts?.submit ?? t('sharedUi.bindAccount.submit')}
      </CwButton>
    </div>
  )
}
