import { useEffect, useMemo, useRef, useState } from 'react'
import { apiErrorMessageFrom } from '@zengchaowu/shared/functions/api/apiErrorMessageFrom'
import { formatAmount, parseAmount } from '@zengchaowu/shared/functions/money/amount'
import { showCwToast } from '../CwToast/showCwToast'
import type { AiChatPointsRechargeDeps } from './types'
import { useCommonText } from '../../i18n/domains/common'

/** 积分充值弹窗的表单状态与提交逻辑（余额/下单能力由宿主注入） */
export function useAiChatPointsRechargeDialog(options: {
  close: () => void
  deps: AiChatPointsRechargeDeps
}) {
  const { deps } = options
  const t = useCommonText()

  const [loading, setLoading] = useState(true)
  const [purchasing, setPurchasing] = useState(false)
  const [walletAvailable, setWalletAvailable] = useState<number | null>(null)
  const [pointsBalance, setPointsBalance] = useState<bigint | null>(null)
  const [amount, setAmount] = useState<number>(12)

  const rateText = t('common.aiChatPoints.rate', {
    points: deps.pointsPerCny,
  })

  const cny = useMemo(() => {
    const n = Number(amount)
    if (!Number.isFinite(n) || n <= 0) return 0
    return Math.round(n * 100) / 100
  }, [amount])

  const previewPoints = useMemo(
    () => Math.floor(cny * deps.pointsPerCny),
    [cny, deps.pointsPerCny],
  )

  const walletShort = useMemo(() => {
    if (walletAvailable == null) return '—'
    return `¥${walletAvailable.toFixed(2)}`
  }, [walletAvailable])

  const walletInsufficient = useMemo(() => {
    if (walletAvailable == null || cny <= 0) return false
    return cny > walletAvailable + 1e-9
  }, [walletAvailable, cny])

  const canConfirm =
    cny > 0 &&
    previewPoints > 0 &&
    !purchasing &&
    !loading &&
    !walletInsufficient

  async function reloadBalances() {
    setLoading(true)
    try {
      const [wallet, points] = await Promise.all([
        deps.getWalletBalance(),
        deps.getPointsBalance(),
      ])
      setWalletAvailable(wallet.available_balance)
      setPointsBalance(parseAmount(points.balance))
      await deps.refreshPoints()
    } catch (e) {
      showCwToast({
        message: apiErrorMessageFrom(e) || t('common.aiChatPoints.loadBalanceFailed'),
        type: 'text',
      })
    } finally {
      setLoading(false)
    }
  }

  function pickPreset(n: number) {
    setAmount(n)
  }

  async function onWalletRecharge() {
    await deps.openWalletRecharge()
    await reloadBalances()
  }

  async function onSubmit() {
    if (!canConfirm) return
    setPurchasing(true)
    try {
      const result = await deps.purchasePoints(cny)
      showCwToast({
        message: t('common.aiChatPoints.recharged', {
          points: formatAmount(result.points),
        }),
        type: 'success',
      })
      await deps.refreshPoints()
      options.close()
    } catch (e) {
      showCwToast({
        message: apiErrorMessageFrom(e) || t('common.aiChatPoints.rechargeFailed'),
        type: 'text',
      })
    } finally {
      setPurchasing(false)
    }
  }

  const reloadBalancesRef = useRef(reloadBalances)
  reloadBalancesRef.current = reloadBalances

  useEffect(() => {
    void reloadBalancesRef.current()
  }, [])

  return {
    loading,
    purchasing,
    walletAvailable,
    pointsBalance,
    amount,
    rateText,
    cny,
    previewPoints,
    walletShort,
    walletInsufficient,
    canConfirm,
    setAmount,
    pickPreset,
    onWalletRecharge,
    onSubmit,
  }
}

export type AiChatPointsRechargeDialogState = ReturnType<
  typeof useAiChatPointsRechargeDialog
>