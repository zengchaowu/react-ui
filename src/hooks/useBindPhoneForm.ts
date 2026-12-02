import { useCallback, useEffect, useRef, useState } from 'react'

/** 绑定手机号的提示回调（成功 / 失败） */
export type BindPhoneNotify = (text: string, type: 'success' | 'error') => void

/** 绑定手机号表单文案（调用方注入，组件库内不写死可见文案） */
export interface BindPhoneFormMessages {
  /** 发送成功提示 */
  sent: string
  /** 绑定成功提示 */
  bound: string
  /** 发送接口无 error 时的兜底提示 */
  sendFailed: string
  /** 绑定异常无 message 时的兜底提示 */
  bindFailed: string
}

/** `useBindPhoneForm` 的配置 */
export interface UseBindPhoneFormOptions<TUser = unknown> {
  initialPhone?: string
  sendSms: (phone: string) => Promise<{ success: boolean; error?: string }>
  bindPhone: (phone: string, code: string) => Promise<TUser>
  onBound?: (user: TUser) => void
  notify: BindPhoneNotify
  messages: BindPhoneFormMessages
  countdownSeconds?: number
}

const PHONE_PATTERN = /^1[3-9]\d{9}$/

/**
 * 手机号 + 短信验证码绑定表单的状态机（校验、倒计时、发送、绑定、提示）。
 * 与 vue 端 `useBrowserBindPhoneForm` 行为一致，模板由调用方控制。
 */
export function useBindPhoneForm<TUser = unknown>(
  options: UseBindPhoneFormOptions<TUser>,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [phone, setPhone] = useState(() => String(options.initialPhone ?? '').trim())
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [binding, setBinding] = useState(false)
  const [countdown, setCountdown] = useState(0)

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const deadlineRef = useRef(0)

  const clearTimer = useCallback(() => {
    if (timerRef.current == null) return
    clearTimeout(timerRef.current)
    timerRef.current = null
  }, [])

  useEffect(() => clearTimer, [clearTimer])

  const phoneOk = PHONE_PATTERN.test(phone.trim())

  const startCountdown = useCallback(
    (seconds: number) => {
      clearTimer()
      deadlineRef.current = Date.now() + seconds * 1000
      setCountdown(seconds)
      const tick = () => {
        const remain = Math.max(
          0,
          Math.ceil((deadlineRef.current - Date.now()) / 1000),
        )
        setCountdown(remain)
        if (remain <= 0) {
          clearTimer()
          return
        }
        timerRef.current = setTimeout(tick, 1000)
      }
      timerRef.current = setTimeout(tick, 1000)
    },
    [clearTimer],
  )

  const onSend = useCallback(async () => {
    const current = optionsRef.current
    if (!PHONE_PATTERN.test(phone.trim()) || sending || countdown > 0) return
    setSending(true)
    try {
      const r = await current.sendSms(phone.trim())
      if (!r.success) {
        current.notify(r.error || current.messages.sendFailed, 'error')
        return
      }
      current.notify(current.messages.sent, 'success')
      startCountdown(current.countdownSeconds ?? 60)
    } finally {
      setSending(false)
    }
  }, [phone, sending, countdown, startCountdown])

  const onBind = useCallback(async () => {
    const current = optionsRef.current
    if (binding || !PHONE_PATTERN.test(phone.trim())) return
    setBinding(true)
    try {
      const user = await current.bindPhone(phone.trim(), code.trim())
      current.notify(current.messages.bound, 'success')
      current.onBound?.(user)
    } catch (e) {
      current.notify((e as Error)?.message || current.messages.bindFailed, 'error')
    } finally {
      setBinding(false)
    }
  }, [binding, phone, code])

  return {
    phone,
    code,
    sending,
    binding,
    countdown,
    phoneOk,
    setPhone,
    setCode,
    onSend,
    onBind,
  }
}