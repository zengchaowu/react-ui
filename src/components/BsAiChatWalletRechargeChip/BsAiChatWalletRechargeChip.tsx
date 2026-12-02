import { useEffect, useRef } from 'react'
import { CwIcon } from '../CwIcon'
import { useAiChatUserText } from '../../i18n/domains/aiChatUser'

export interface BsAiChatWalletRechargeChipProps {
  variant?: 'sidebar' | 'settings'
  /** 已格式化的钱包余额文本 */
  text: string
  /** 无障碍与 title 文案（含余额与「充值」动作） */
  ariaLabel: string
  /** 点击充值 */
  recharge: () => void
  /** 挂载时执行（宿主可在这里刷新余额） */
  refreshOnMount?: () => void
}

/** 钱包余额 + 充值入口胶囊 */
export default function BsAiChatWalletRechargeChip({
  variant = 'settings',
  text,
  ariaLabel,
  recharge,
  refreshOnMount,
}: BsAiChatWalletRechargeChipProps) {
  const t = useAiChatUserText()

  const refreshOnMountRef = useRef(refreshOnMount)
  refreshOnMountRef.current = refreshOnMount

  useEffect(() => {
    refreshOnMountRef.current?.()
  }, [])

  return (
    <button
      type="button"
      className={[
        'ai-chat-wallet-chip inline-flex cursor-pointer items-center gap-1 border-0',
        variant === 'settings'
          ? 'shrink-0 rounded-lg border border-[var(--border-color)] bg-transparent px-3 py-2 text-sm text-[var(--text-color-primary)] hover:bg-[var(--bg-color-component-hover)]'
          : 'min-w-0 overflow-hidden rounded-md bg-transparent px-1.5 py-1 text-xs text-[var(--text-color-secondary)] hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]',
      ]
        .filter(Boolean)
        .join(' ')}
      aria-label={ariaLabel}
      title={t('aiChatUser.wallet.chipTitle')}
      onClick={(event) => {
        event.stopPropagation()
        recharge()
      }}
    >
      <CwIcon
        name="common--pay--balance-line"
        prefix="icon"
        size={variant === 'settings' ? 1 : 0.875}
      />
      <span className="min-w-0 truncate whitespace-nowrap">{text}</span>
    </button>
  )
}