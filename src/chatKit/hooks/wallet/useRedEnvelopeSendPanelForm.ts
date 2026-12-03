import { useEffect, useState } from 'react'
import type { CwSelectOption, CwSelectValue } from '../../../components/CwSelect'
import { useChatImText } from '../../../i18n/domains/chatIm'

/**
 * 默认祝福语（保持对外导出；运行时展示以 i18n 的
 * `chatIm.redEnvelope.greetingPlaceholder` 为准）。
 */
export const DEFAULT_RED_ENVELOPE_GREETING = '恭喜发财，大吉大利' // i18n-ignore: 对外兼容常量

export type RedEnvelopeSendPacketMode = 'lucky' | 'fixed'

export interface RedEnvelopeSendRequestPayload {
  amount: number
  greeting: string
  packetType?: 'fixed' | 'lucky'
  packetCount?: number
}

export interface RedEnvelopeSendPanelFormProps {
  memberCount: number
  submitRequest: (payload: RedEnvelopeSendRequestPayload) => Promise<void>
}

function parseAmountInput(value: unknown): number {
  const raw = String(value ?? '').trim()
  if (!raw) return NaN
  return Number(raw)
}

function parseCountInput(value: unknown): number {
  const raw = String(value ?? '').trim()
  if (!raw) return NaN
  return Math.floor(Number(raw))
}

/** 红包发送面板的表单状态、校验与提交逻辑（纯逻辑，不含视图） */
export function useRedEnvelopeSendPanelForm(
  props: RedEnvelopeSendPanelFormProps,
  onSuccess: () => void,
) {
  const t = useChatImText()
  const { memberCount, submitRequest } = props

  const [packetMode, setPacketMode] = useState<RedEnvelopeSendPacketMode>(
    memberCount > 2 ? 'lucky' : 'fixed',
  )
  const [amountText, setAmountText] = useState('')
  const [countText, setCountText] = useState(() =>
    memberCount > 2 ? String(memberCount) : '',
  )
  const [greetingText, setGreetingText] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const isLuckyMode = packetMode === 'lucky'

  // 对应 Vue `watch(memberCount, { immediate: true })`：红包个数默认跟随成员数
  useEffect(() => {
    if (isLuckyMode) {
      setCountText(String(memberCount))
    }
  }, [memberCount, isLuckyMode])

  const displayAmount = (() => {
    const amount = parseAmountInput(amountText)
    if (!Number.isFinite(amount) || amount < 0) return '0.00'
    return amount.toFixed(2)
  })()

  const memberHint = t('chatIm.redEnvelope.memberHint', { count: memberCount })

  const packetTypeOptions: CwSelectOption[] = [
    { label: t('chatIm.redEnvelope.packetModeLucky'), value: 'lucky' },
    { label: t('chatIm.redEnvelope.packetModeFixed'), value: 'fixed' },
  ]

  const canSubmit = (() => {
    const amount = parseAmountInput(amountText)
    if (!Number.isFinite(amount) || amount <= 0 || submitting) return false
    if (!isLuckyMode) return true
    const count = parseCountInput(countText)
    if (!Number.isFinite(count) || count < 1) return false
    if (count > memberCount) return false
    return amount >= count * 0.01
  })()

  function applyAmountInput(raw: string) {
    const sanitized = raw.replace(/[^\d.]/g, '')
    const parts = sanitized.split('.')
    setAmountText(
      parts.length <= 1 ? sanitized : `${parts[0]}.${parts.slice(1).join('').slice(0, 2)}`,
    )
  }

  function onAmountInput(value: string) {
    applyAmountInput(value)
  }

  function onCountInput(value: string) {
    setCountText(value.replace(/\D/g, '').slice(0, 3))
  }

  function onGreetingInput(value: string) {
    setGreetingText(value)
  }

  function onPacketModeChange(value: CwSelectValue | CwSelectValue[] | null) {
    setPacketMode(value === 'fixed' ? 'fixed' : 'lucky')
  }

  async function onSubmit() {
    if (!canSubmit) return
    const amount = parseAmountInput(amountText)
    const greeting =
      String(greetingText ?? '').trim() || t('chatIm.redEnvelope.greetingPlaceholder')
    setSubmitting(true)
    try {
      if (isLuckyMode) {
        await submitRequest({
          amount,
          greeting,
          packetType: 'lucky',
          packetCount: parseCountInput(countText),
        })
      } else {
        await submitRequest({ amount, greeting, packetType: 'fixed' })
      }
      onSuccess()
    } finally {
      setSubmitting(false)
    }
  }

  return {
    packetMode,
    amountText,
    countText,
    greetingText,
    submitting,
    isLuckyMode,
    packetTypeOptions,
    displayAmount,
    memberHint,
    canSubmit,
    onAmountInput,
    onCountInput,
    onGreetingInput,
    onPacketModeChange,
    onSubmit,
  }
}