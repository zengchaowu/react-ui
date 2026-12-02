import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ChangeEvent, KeyboardEvent as ReactKeyboardEvent, RefObject } from 'react'
import type { TokenPair } from '@zengchaowu/shared/types/auth'
import { isPhone } from '@zengchaowu/shared/functions/validation/isPhone'
import {
  buildLoginAgreementDsl,
  formatOtpSentHint,
} from '@zengchaowu/ui-shared/components/CwLoginDialog/functions'
import type { CwIconEmbed } from '@zengchaowu/ui-shared/components/CwIcon/types'
import type { CwCountDownButtonTexts } from '@zengchaowu/ui-shared/components/CwCountDownButton/types'
import type { CwRichTextNode } from '@zengchaowu/ui-shared/components/CwRichText/types'
import type { CwSelectOption } from '../CwSelect/types'
import type { CwCountDownButtonExpose } from '../CwCountDownButton/types'
import { cwLoginDialogBase } from './styles'
import { useBrowserFocusVisible } from '../../hooks/useBrowserFocusVisible'
import { useWechatQrcodeLogin } from '../../hooks/useWechatQrcodeLogin'
import { registerCwBackHandler } from '../../constants/cwBackHandlerStack'
import { useCommonOverlayText as useCwText } from '../../i18n/domains/commonOverlay'
import type {
  CwLoginDialogContentProps,
  CwLoginDialogStyles,
  CwLoginDialogTexts,
  CwLoginDialogThirdPartyLink,
} from './types'

/** 微信 WxLogin 容器 id（宽屏扫码列） */
export const WECHAT_CONTAINER_ID = 'cw-login-dialog-wechat-wx-login'

const defaultCountryOptions: CwSelectOption[] = [{ label: '+86', value: '86' }]

const NOOP_SUBSCRIBE = () => () => {}

const ribbonIconStyles: CwIconEmbed = {
  class: 'inline-flex translate-x-[0.2rem] -translate-y-[0.15rem]',
  size: 1.25,
}

const backArrowIconStyles: CwIconEmbed = {
  class: 'inline-flex text-[var(--text-color-primary)]',
  size: 1.25,
}

const helpIconStyles: CwIconEmbed = {
  class: 'inline-flex text-[var(--text-color-secondary)]',
  size: 1.25,
}

export type LoginDialogStep = 'entry' | 'otp'
export type LoginDialogEntryPanel = 'phone' | 'qr'

/**
 * `CwLoginDialogContent` 的状态 + 动作聚合（等价 Vue `<script setup>` 里的全部状态与函数）。
 * 分步面板只消费该对象，不再各自持有状态。
 */
export interface LoginDialogContentModel {
  texts: CwLoginDialogTexts
  variant: 'full' | 'entry' | 'otp'
  styles: CwLoginDialogStyles
  wechatContainerId: string

  step: LoginDialogStep
  entryPanel: LoginDialogEntryPanel
  isWide: boolean
  showQrPanel: boolean
  narrowNavTitle: string

  dialCode: string
  phone: string
  agreed: boolean
  entryLoading: boolean
  otpLoading: boolean
  globalError: string

  otpDigits: string
  otpInputFocused: boolean
  otpError: string
  otpInputRef: RefObject<HTMLInputElement>
  resendBtnRef: RefObject<CwCountDownButtonExpose>
  otpHintDisplay: string
  countDownButtonTextsMerged: Partial<CwCountDownButtonTexts>

  canGoNext: boolean
  countryOptions: CwSelectOption[]
  selectPopupClassResolved?: string
  selectPopupTriggerClassResolved: string
  agreementDslResolved: CwRichTextNode[]
  showAgreementRow: boolean
  thirdPartyLinksResolved: CwLoginDialogThirdPartyLink[]
  showWechatAppLogin: boolean
  wechatAppLoading: boolean
  qrAgreementBlocked: boolean
  qrcodeReady: boolean
  wechatPlaceholder: string
  showCarrierOnSms: boolean
  carrierLoading: boolean

  ribbonFocusVisible: boolean
  backFocusVisible: boolean
  helpFocusVisible: boolean
  ribbonTabindex?: number
  backTabindex?: number
  helpTabindex: number
  ribbonIconStyles: CwIconEmbed
  backArrowIconStyles: CwIconEmbed
  helpIconStyles: CwIconEmbed

  setDialCode: (value: string) => void
  setAgreed: (value: boolean) => void
  setOtpInputFocused: (focused: boolean) => void
  onNarrowNavBack: () => void
  onRibbonFocus: () => void
  onRibbonBlur: () => void
  onRibbonKeydown: (event: ReactKeyboardEvent<HTMLDivElement>) => void
  onBackFocus: () => void
  onBackBlur: () => void
  onBackKeydown: (event: ReactKeyboardEvent<HTMLDivElement>) => void
  onHelpFocus: () => void
  onHelpBlur: () => void
  onHelpKeydown: (event: ReactKeyboardEvent<HTMLDivElement>) => void
  toggleEntryPanel: () => void
  goBackToEntry: () => void
  handleOtpHelp: () => void
  focusOtpInput: () => void
  handleOtpInput: (event: ChangeEvent<HTMLInputElement>) => void
  handleResendAsync: () => Promise<boolean>
  onPhoneInput: (value: string) => void
  onAgreementRichLink: (href: string, event: MouseEvent | KeyboardEvent) => void
  handleThirdParty: (id: string) => void
  handleCarrierTap: () => Promise<void>
  handleNextStep: () => Promise<void>
  handleWechatAppLogin: () => Promise<void>
  reset: () => void
}

export function useLoginDialogContentModel(
  props: CwLoginDialogContentProps,
): LoginDialogContentModel {
  const {
    variant = 'full',
    initialPhone = '',
    initialDialCode = '86',
    texts,
    selectPopupClass,
    selectPopupTriggerClass,
    countryCodeOptions,
    agreementLinks,
    agreementDsl,
    thirdPartyLinks,
    generateWechatQrcode,
    pollWechatLogin,
    onWechatSuccess,
    onSendCode,
    onLogin,
    onWechatAppLogin,
    onAgreementLink,
    onThirdPartyLogin,
    onOtpHelp,
    carrierOneTap,
    carrierOneTapRef,
    onSuccess,
    onCancel,
    onRequestOtp,
  } = props

  const t = useCwText()
  const styles = cwLoginDialogBase

  const [step, setStep] = useState<LoginDialogStep>(variant === 'otp' ? 'otp' : 'entry')
  const [entryPanel, setEntryPanel] = useState<LoginDialogEntryPanel>('phone')
  const [isWide, setIsWide] = useState(false)

  const [dialCode, setDialCodeState] = useState(initialDialCode?.trim() || '86')
  const [phone, setPhone] = useState(String(initialPhone ?? '').replace(/\D/g, ''))
  const [agreed, setAgreed] = useState(false)
  const [entryLoading, setEntryLoading] = useState(false)
  const [otpLoading, setOtpLoading] = useState(false)
  const [globalError, setGlobalError] = useState('')
  const [wechatAppLoading, setWechatAppLoading] = useState(false)
  const [carrierLoading, setCarrierLoading] = useState(false)

  const [otpDigits, setOtpDigits] = useState('')
  const [otpInputFocused, setOtpInputFocused] = useState(false)
  const [otpError, setOtpError] = useState('')
  const otpInputRef = useRef<HTMLInputElement>(null)
  const resendBtnRef = useRef<CwCountDownButtonExpose>(null)

  const selectPopupClassResolved = selectPopupClass || undefined
  const selectPopupTriggerClassResolved =
    selectPopupTriggerClass ?? styles.selectPopupTriggerClass ?? ''

  const wechatEnabled = Boolean(generateWechatQrcode && pollWechatLogin)
  /** 仅宽屏接 PC 微信扫码；窄屏 / 移动端只走手机号 */
  const showQrPanel = wechatEnabled && isWide

  const narrowNavTitle =
    step === 'otp'
      ? texts.otpNavTitle
      : texts.navTitle?.trim() || t('commonOverlay.login.title')

  /** 入口页 & 未勾选协议时不放行扫码登录 */
  const qrAgreementBlocked =
    (agreementDsl != null ||
      (agreementLinks != null && agreementLinks.length > 0)) &&
    !agreed

  const carrierFromRef = useSyncExternalStore(
    carrierOneTapRef?.subscribe ?? NOOP_SUBSCRIBE,
    () => carrierOneTapRef?.current,
    () => undefined,
  )
  const carrierOneTapResolved = carrierFromRef ?? carrierOneTap
  const showCarrierOnSms =
    Boolean(carrierOneTapResolved) && !isWide && step === 'entry'

  const agreementDslResolved = useMemo(
    () =>
      agreementDsl != null
        ? agreementDsl
        : buildLoginAgreementDsl(texts.agreementPrefix, agreementLinks ?? []),
    [agreementDsl, agreementLinks, texts.agreementPrefix],
  )
  const showAgreementRow =
    agreementDsl != null || (agreementLinks != null && agreementLinks.length > 0)
  const thirdPartyLinksResolved = thirdPartyLinks ?? []
  const countryOptions = countryCodeOptions ?? defaultCountryOptions
  const showWechatAppLogin = Boolean(onWechatAppLogin) && step === 'entry'

  // 媒体查询：>= 768px 视为宽屏（对应 Vue onMounted / onUnmounted）
  useEffect(() => {
    if (typeof window === 'undefined') return
    const mediaQuery = window.matchMedia('(min-width: 768px)')
    const onMediaChange = (event: MediaQueryListEvent) => {
      setIsWide(event.matches)
    }
    setIsWide(mediaQuery.matches)
    mediaQuery.addEventListener('change', onMediaChange)
    return () => {
      mediaQuery.removeEventListener('change', onMediaChange)
    }
  }, [])

  // 勾选协议后清除全局错误（对应 Vue watch(agreed)）
  useEffect(() => {
    if (agreed) setGlobalError('')
  }, [agreed])

  const {
    qrcodeReady,
    qrcodeHint,
    qrcodeLoading,
    start: startWechatQrcode,
    stop: stopWechatQrcode,
  } = useWechatQrcodeLogin({
    containerId: WECHAT_CONTAINER_ID,
    generateQrcode: async () => {
      if (!generateWechatQrcode) {
        throw new Error(t('commonOverlay.login.wechatNotConfigured'))
      }
      return generateWechatQrcode()
    },
    pollLogin: async (options) => {
      if (!pollWechatLogin) {
        throw new Error(t('commonOverlay.login.wechatNotConfigured'))
      }
      return pollWechatLogin(options)
    },
    onSuccess: async (pair: TokenPair) => {
      const accessToken = pair.accessToken?.trim()
      if (!accessToken) throw new Error(t('commonOverlay.login.tokenMissing'))
      if (qrAgreementBlocked) {
        setGlobalError(
          texts.agreementRequiredError ?? t('commonOverlay.login.agreementRequired'),
        )
        return
      }
      if (onWechatSuccess) await onWechatSuccess(pair)
      onSuccess?.({ userInfo: pair, token: accessToken })
    },
  })

  const wechatPlaceholder = qrcodeLoading
    ? texts.qrPlaceholder || t('commonOverlay.login.qrcodeLoadingNow')
    : qrcodeHint || texts.qrPlaceholder || t('commonOverlay.login.qrcodeLoadingNow')

  // 对应 Vue watch([wechatEnabled, isWide, step], { flush: 'post' })
  useEffect(() => {
    if (!wechatEnabled || !isWide || step !== 'entry') {
      stopWechatQrcode()
      return
    }
    void startWechatQrcode()
  }, [wechatEnabled, isWide, step, startWechatQrcode, stopWechatQrcode])

  const canGoNext = useMemo(() => {
    const phoneReady = phone.length === 11 && isPhone(phone)
    if (!showAgreementRow) return phoneReady
    return phoneReady && agreed
  }, [phone, showAgreementRow, agreed])

  const {
    isFocusVisible: ribbonFocusVisible,
    handleFocus: ribbonFvFocus,
    handleBlur: ribbonFvBlur,
  } = useBrowserFocusVisible()

  const {
    isFocusVisible: backFocusVisible,
    handleFocus: backFvFocus,
    handleBlur: backFvBlur,
  } = useBrowserFocusVisible()

  const {
    isFocusVisible: helpFocusVisible,
    handleFocus: helpFvFocus,
    handleBlur: helpFvBlur,
  } = useBrowserFocusVisible()

  const otpHintDisplay = useMemo(
    () => formatOtpSentHint(texts.otpSentHint, dialCode, phone),
    [texts.otpSentHint, dialCode, phone],
  )

  const countDownButtonTextsMerged = useMemo(
    () => ({
      ...(texts.countDownButtonTexts ?? {}),
      idle: texts.sendCodeButton,
      counting: texts.countdownText.replace('{seconds}', '{{remaining}}'),
      finished: texts.sendCodeButton,
    }),
    [texts.countDownButtonTexts, texts.sendCodeButton, texts.countdownText],
  )

  function setDialCode(value: string) {
    setDialCodeState(value)
  }

  function onPhoneInput(value: string) {
    setPhone(value.replace(/\D/g, ''))
    setGlobalError('')
  }

  function onAgreementRichLink(href: string, event: MouseEvent | KeyboardEvent) {
    event.stopPropagation()
    onAgreementLink?.(href)
  }

  function handleThirdParty(id: string) {
    onThirdPartyLogin?.(id)
  }

  function handleOtpHelp() {
    onOtpHelp?.()
  }

  function focusOtpInput() {
    otpInputRef.current?.focus()
  }

  function goBackToEntry() {
    if (otpLoading) return
    setStep('entry')
    setOtpDigits('')
    setOtpError('')
  }

  function toggleEntryPanel() {
    setEntryPanel((panel) => (panel === 'phone' ? 'qr' : 'phone'))
  }

  function onNarrowNavBack() {
    if (step === 'otp') {
      if (otpLoading) return
      if (variant === 'otp') {
        onCancel?.()
        return
      }
      goBackToEntry()
      return
    }
    onCancel?.()
  }

  // 返回键：窄屏验证码页优先消费（对应 Vue registerCwBackHandler）
  const backStateRef = useRef({ isWide, step, otpLoading, variant })
  backStateRef.current = { isWide, step, otpLoading, variant }
  const backActionsRef = useRef({ onCancel, goBackToEntry })
  backActionsRef.current = { onCancel, goBackToEntry }

  useEffect(() => {
    return registerCwBackHandler(() => {
      const state = backStateRef.current
      if (state.isWide) return false
      if (state.step !== 'otp') return false
      if (state.otpLoading) return true
      if (state.variant === 'otp') backActionsRef.current.onCancel?.()
      else backActionsRef.current.goBackToEntry()
      return true
    })
  }, [])

  // 进入验证码步骤后自动开始倒计时（对应 Vue watch(step) + nextTick）
  useLayoutEffect(() => {
    if (step !== 'otp') return
    resendBtnRef.current?.start({ skipBeforeStart: true })
  }, [step])

  async function handleCarrierTap() {
    if (carrierLoading) return
    setGlobalError('')
    setCarrierLoading(true)
    try {
      const result = await carrierOneTapResolved?.onLogin()
      if (result?.success && result.token) {
        onSuccess?.({ userInfo: result.userInfo, token: result.token })
        return
      }
      const message = result?.error?.trim()
      if (message) setGlobalError(message)
    } catch (error: unknown) {
      setGlobalError(
        error instanceof Error ? error.message : texts.loginErrorGeneral,
      )
    } finally {
      setCarrierLoading(false)
    }
  }

  async function handleNextStep() {
    if (!canGoNext || entryLoading) return
    setGlobalError('')
    setEntryLoading(true)
    try {
      if (!onSendCode) {
        setGlobalError(texts.sendCodeError)
        return
      }
      const result = await onSendCode(phone, dialCode)
      if (result?.success) {
        if (variant === 'entry') {
          onRequestOtp?.({ phone, dialCode })
          return
        }
        setStep('otp')
        setOtpDigits('')
        setOtpError('')
        requestAnimationFrame(() => focusOtpInput())
      } else {
        setGlobalError(result?.error ?? texts.sendCodeError)
      }
    } catch (error: unknown) {
      setGlobalError(
        error instanceof Error ? error.message : texts.sendCodeError,
      )
    } finally {
      setEntryLoading(false)
    }
  }

  async function handleWechatAppLogin() {
    if (!onWechatAppLogin || wechatAppLoading) return
    if (showAgreementRow && !agreed) {
      setGlobalError(
        texts.agreementRequiredError ?? t('commonOverlay.login.agreementRequired'),
      )
      return
    }
    setGlobalError('')
    setWechatAppLoading(true)
    try {
      const result = await onWechatAppLogin()
      if (result.success && result.token) {
        onSuccess?.({ userInfo: result.userInfo ?? null, token: result.token })
        return
      }
      setGlobalError(
        result.error ||
          texts.loginErrorGeneral ||
          t('commonOverlay.login.loginErrorGeneral'),
      )
    } catch (error: unknown) {
      setGlobalError(
        error instanceof Error
          ? error.message
          : texts.loginErrorGeneral || t('commonOverlay.login.loginErrorGeneral'),
      )
    } finally {
      setWechatAppLoading(false)
    }
  }

  function handleOtpInput(event: ChangeEvent<HTMLInputElement>) {
    const digits = event.target.value.replace(/\D/g, '').slice(0, 6)
    setOtpDigits(digits)
    setOtpError('')
  }

  const handleResendAsync = useCallback(async (): Promise<boolean> => {
    setOtpError('')
    try {
      if (!onSendCode) {
        setOtpError(texts.sendCodeError)
        return false
      }
      const result = await onSendCode(phone, dialCode)
      if (result?.success) return true
      setOtpError(result?.error ?? texts.sendCodeError)
      return false
    } catch (error: unknown) {
      setOtpError(
        error instanceof Error ? error.message : texts.sendCodeError,
      )
      return false
    }
  }, [onSendCode, phone, dialCode, texts.sendCodeError])

  // 6 位验证码输入完成后自动提交（对应 Vue watch(otpDigits)）
  const otpLoadingRef = useRef(otpLoading)
  otpLoadingRef.current = otpLoading
  const otpSubmitRef = useRef({ onLogin, texts, phone, dialCode, onSuccess })
  otpSubmitRef.current = { onLogin, texts, phone, dialCode, onSuccess }

  useEffect(() => {
    if (otpDigits.length !== 6 || otpLoadingRef.current) return
    let cancelled = false
    setOtpLoading(true)
    setOtpError('')
    void (async () => {
      const current = otpSubmitRef.current
      try {
        const result = await current.onLogin?.(current.phone, otpDigits, current.dialCode)
        if (cancelled) return
        if (result?.success && result.token) {
          current.onSuccess?.({ userInfo: result.userInfo ?? null, token: result.token })
        } else {
          setOtpError(result?.error ?? current.texts.loginError)
          setOtpDigits('')
        }
      } catch (error: unknown) {
        if (cancelled) return
        setOtpError(
          error instanceof Error ? error.message : current.texts.loginErrorGeneral,
        )
        setOtpDigits('')
      } finally {
        if (!cancelled) setOtpLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [otpDigits])

  const reset = useCallback(() => {
    setStep('entry')
    setEntryPanel('phone')
    setPhone('')
    setAgreed(false)
    setOtpDigits('')
    setGlobalError('')
    setOtpError('')
    stopWechatQrcode()
  }, [stopWechatQrcode])

  return {
    texts,
    variant,
    styles,
    wechatContainerId: WECHAT_CONTAINER_ID,

    step,
    entryPanel,
    isWide,
    showQrPanel,
    narrowNavTitle,

    dialCode,
    phone,
    agreed,
    entryLoading,
    otpLoading,
    globalError,

    otpDigits,
    otpInputFocused,
    otpError,
    otpInputRef,
    resendBtnRef,
    otpHintDisplay,
    countDownButtonTextsMerged,

    canGoNext,
    countryOptions,
    selectPopupClassResolved,
    selectPopupTriggerClassResolved,
    agreementDslResolved,
    showAgreementRow,
    thirdPartyLinksResolved,
    showWechatAppLogin,
    wechatAppLoading,
    qrAgreementBlocked,
    qrcodeReady,
    wechatPlaceholder,
    showCarrierOnSms,
    carrierLoading,

    ribbonFocusVisible,
    backFocusVisible,
    helpFocusVisible,
    ribbonTabindex: 0,
    backTabindex: otpLoading ? undefined : 0,
    helpTabindex: 0,
    ribbonIconStyles,
    backArrowIconStyles,
    helpIconStyles,

    setDialCode,
    setAgreed,
    setOtpInputFocused,
    onNarrowNavBack,
    onRibbonFocus: ribbonFvFocus,
    onRibbonBlur: ribbonFvBlur,
    onRibbonKeydown: (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        toggleEntryPanel()
      }
    },
    onBackFocus: () => {
      if (otpLoading) return
      backFvFocus()
    },
    onBackBlur: backFvBlur,
    onBackKeydown: (event) => {
      if (otpLoading) return
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        goBackToEntry()
      }
    },
    onHelpFocus: helpFvFocus,
    onHelpBlur: helpFvBlur,
    onHelpKeydown: (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        handleOtpHelp()
      }
    },
    toggleEntryPanel,
    goBackToEntry,
    handleOtpHelp,
    focusOtpInput,
    handleOtpInput,
    handleResendAsync,
    onPhoneInput,
    onAgreementRichLink,
    handleThirdParty,
    handleCarrierTap,
    handleNextStep,
    handleWechatAppLogin,
    reset,
  }
}