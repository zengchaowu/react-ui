import { useEffect, useMemo, useRef, useState } from 'react'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { showCwToast } from '../CwToast/showCwToast'
import { tryPushCwNarrowStackPage } from '../CwNarrowStackHost'
import type { AiChatWalletRechargeDeps } from './types'
import { useCommonText } from '../../i18n/domains/common'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'

type PayMethod = 'wechat' | 'paypal'
type Step = 'form' | 'wechat' | 'paypal'

/** 钱包充值弹窗的下单 / 轮询 / 支付方式状态（订单与支付能力由宿主注入） */
export function useAiChatWalletRechargeDialog(props: {
  close: () => void
  deps: AiChatWalletRechargeDeps
  /** 栈上的支付页：微信支付 / PayPal */
  payPhase?: 'wechat' | 'paypal'
  payAmount?: number
  payOrderId?: number | string | null
  payQrUrl?: string
  payPaypalUrl?: string
  /** 支付成功后关掉整个充值流程（含表单栈帧） */
  dismissFlow?: () => void
}) {
  const { deps } = props
  const t = useCommonText()
  const tUser = useAiChatUserText()

  const [loading, setLoading] = useState(!props.payPhase)
  const [submitting, setSubmitting] = useState(false)
  const [walletAvailable, setWalletAvailable] = useState<number | null>(null)
  const [amount, setAmount] = useState<number>(
    props.payAmount && props.payAmount > 0 ? props.payAmount : 12,
  )
  const [payMethod, setPayMethod] = useState<PayMethod>(
    props.payPhase === 'paypal' ? 'paypal' : 'wechat',
  )
  const [step, setStepState] = useState<Step>(props.payPhase ?? 'form')
  const [qrUrl, setQrUrl] = useState(props.payQrUrl ?? '')
  const [paypalApprovalUrl, setPaypalApprovalUrl] = useState(props.payPaypalUrl ?? '')

  const stepRef = useRef<Step>(props.payPhase ?? 'form')
  const activeOrderIdRef = useRef<number | string | null>(props.payOrderId ?? null)
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  function applyStep(next: Step) {
    stepRef.current = next
    setStepState(next)
  }

  const cny = useMemo(() => {
    const n = Number(amount)
    if (!Number.isFinite(n) || n <= 0) return 0
    return Math.round(n * 100) / 100
  }, [amount])

  const walletShort = useMemo(() => {
    if (walletAvailable == null) return '—'
    return `¥${walletAvailable.toFixed(2)}`
  }, [walletAvailable])

  const canConfirm = cny >= 0.01 && !submitting && !loading

  const wechatPayLabel =
    deps.wechatPayChannel() === 'native'
      ? t('common.aiChatWallet.wechatNativePay')
      : tUser('aiChatUser.wallet.wechatPay')

  function stopPoll() {
    if (pollTimerRef.current != null) {
      clearInterval(pollTimerRef.current)
      pollTimerRef.current = null
    }
  }

  async function reloadBalance() {
    setLoading(true)
    try {
      const wallet = await deps.getWalletBalance()
      setWalletAvailable(wallet.available_balance)
    } catch (e) {
      showCwToast({
        message: apiErrorMessageFrom(e) || t('common.aiChatWallet.loadBalanceFailed'),
        type: 'text',
      })
    } finally {
      setLoading(false)
    }
  }

  function pickPreset(n: number) {
    setAmount(n)
  }

  function currentPageUrl(): string {
    // 无 window（SSR / 预渲染）时不给回跳地址，由调用方按无回跳处理，库内不写死站点域名
    if (typeof window === 'undefined') return ''
    return `${window.location.origin}${window.location.pathname}`
  }

  function paypalReturnUrls(): { return_url?: string; cancel_url?: string } {
    const page = currentPageUrl()
    if (!page) return {}
    try {
      const host = new URL(page).hostname
      if (host === '127.0.0.1' || host === 'localhost') return {}
      return { return_url: page, cancel_url: page }
    } catch {
      return {}
    }
  }

  async function onPaid(order: { amount: number | string }) {
    stopPoll()
    showCwToast({
      message: t('common.aiChatWallet.recharged', {
        amount: Number(order.amount).toFixed(2),
      }),
      type: 'success',
    })
    void deps.refreshWalletBalance()
    if (!props.payPhase) await reloadBalance()
    if (props.dismissFlow) props.dismissFlow()
    else props.close()
  }

  async function pollOrder() {
    const id = activeOrderIdRef.current
    if (id == null) return
    try {
      const order = await deps.getOrder(id)
      if (order.status === 'paid') {
        await onPaid(order)
        return
      }
      if (
        order.status === 'failed' ||
        order.status === 'cancelled' ||
        order.status === 'closed'
      ) {
        stopPoll()
        showCwToast({
          message: t('common.aiChatWallet.rechargeIncomplete'),
          type: 'text',
        })
        if (props.payPhase) {
          props.close()
          return
        }
        applyStep('form')
        activeOrderIdRef.current = null
      }
    } catch {
      /* 轮询失败时下一轮再试 */
    }
  }

  const pollOrderRef = useRef<() => Promise<void>>(async () => {})
  pollOrderRef.current = pollOrder

  function startPoll() {
    stopPoll()
    pollTimerRef.current = setInterval(() => {
      void pollOrderRef.current()
    }, 2000)
  }

  async function tryCapturePayPal() {
    const id = activeOrderIdRef.current
    if (id == null || stepRef.current !== 'paypal') return
    try {
      const order = await deps.capturePayPal(id)
      if (order.status === 'paid') {
        await onPaid(order)
      }
    } catch {
      await pollOrder()
    }
  }

  function onWindowFocus() {
    if (stepRef.current === 'paypal') void tryCapturePayPal()
    else if (stepRef.current === 'wechat') void pollOrder()
  }

  const onWindowFocusRef = useRef(onWindowFocus)
  onWindowFocusRef.current = onWindowFocus

  function openPaypalWindow(url: string) {
    window.open(url, 'ai-chat-paypal', 'noopener,noreferrer')
  }

  async function onSubmit() {
    if (!canConfirm) return
    setSubmitting(true)
    try {
      if (payMethod === 'wechat') {
        const channel = deps.wechatPayChannel()
        if (channel === 'jsapi') {
          await deps.beginWechatJsapi(cny)
          return
        }
        if (channel === 'h5') {
          await deps.beginWechatH5(cny)
          return
        }
        if (channel === 'app') {
          await deps.beginWechatApp(cny)
          return
        }
      }
      const order = await deps.createOrder({ amount: cny })
      activeOrderIdRef.current = order.id
      const { default: PayPage } = await import(
        '../BsAiChatWalletRechargeDialog/BsAiChatWalletRechargeDialog'
      )
      if (payMethod === 'wechat') {
        const paid = await deps.startWechatNative(order.id)
        if (!paid.wechat.code_url) {
          throw new Error(t('common.aiChatWallet.missingWechatQr'))
        }
        const codeUrl = await deps.walletPayQrDataUrl(paid.wechat.code_url)
        const stacked = tryPushCwNarrowStackPage(
          PayPage as unknown as Parameters<typeof tryPushCwNarrowStackPage>[0],
          {
            narrow: true,
            deps,
            payPhase: 'wechat',
            payAmount: cny,
            payOrderId: order.id,
            payQrUrl: codeUrl,
            dismissFlow: props.close,
          },
        )
        if (stacked) {
          setSubmitting(false)
          return
        }
        setQrUrl(codeUrl)
        applyStep('wechat')
        startPoll()
      } else {
        const paid = await deps.startPayPal(order.id, paypalReturnUrls())
        const stacked = tryPushCwNarrowStackPage(
          PayPage as unknown as Parameters<typeof tryPushCwNarrowStackPage>[0],
          {
            narrow: true,
            deps,
            payPhase: 'paypal',
            payAmount: cny,
            payOrderId: order.id,
            payPaypalUrl: paid.paypal.approval_url,
            dismissFlow: props.close,
          },
        )
        if (stacked) {
          setSubmitting(false)
          openPaypalWindow(paid.paypal.approval_url)
          return
        }
        setPaypalApprovalUrl(paid.paypal.approval_url)
        applyStep('paypal')
        openPaypalWindow(paid.paypal.approval_url)
        startPoll()
      }
    } catch (e) {
      activeOrderIdRef.current = null
      showCwToast({
        message: apiErrorMessageFrom(e) || t('common.aiChatWallet.startPayFailed'),
        type: 'text',
      })
    } finally {
      setSubmitting(false)
    }
  }

  async function backToForm() {
    stopPoll()
    const id = activeOrderIdRef.current
    activeOrderIdRef.current = null
    setQrUrl('')
    setPaypalApprovalUrl('')
    applyStep('form')
    if (id != null) {
      try {
        await deps.cancelOrder(id)
      } catch {
        /* 已支付或不可取消时忽略 */
      }
    }
  }

  function onNavBack() {
    if (stepRef.current !== 'form') {
      if (props.payPhase) {
        stopPoll()
        const id = activeOrderIdRef.current
        activeOrderIdRef.current = null
        if (id != null) {
          void deps.cancelOrder(id).catch(() => {
            /* 已支付或不可取消时忽略 */
          })
        }
        props.close()
        return
      }
      void backToForm()
      return
    }
    props.close()
  }

  useEffect(() => {
    if (props.payPhase) {
      setLoading(false)
      startPoll()
    } else {
      void reloadBalance()
    }
    const handleFocus = () => onWindowFocusRef.current()
    window.addEventListener('focus', handleFocus)
    return () => {
      stopPoll()
      window.removeEventListener('focus', handleFocus)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    loading,
    submitting,
    walletAvailable,
    amount,
    payMethod,
    step,
    qrUrl,
    paypalApprovalUrl,
    cny,
    walletShort,
    canConfirm,
    wechatPayLabel,
    setAmount,
    setPayMethod,
    pickPreset,
    onSubmit,
    backToForm,
    onNavBack,
    openPaypalWindow,
  }
}

export type AiChatWalletRechargeDialogState = ReturnType<
  typeof useAiChatWalletRechargeDialog
>