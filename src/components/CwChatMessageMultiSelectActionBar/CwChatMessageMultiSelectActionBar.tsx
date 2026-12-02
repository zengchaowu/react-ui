import { useMemo } from 'react'
import CwIcon from '../CwIcon/CwIcon'
import {
  buildImMultiSelectBatchActionItems,
  type ImMultiSelectBatchActionKey,
} from '@zengchaowu/shared/functions/ui/imChatViewContextMenuMaterialize'
import { useCommonChatCellText as useCwText } from '../../i18n/domains/commonChatCell'
import type { CwChatMessageMultiSelectActionBarProps } from './types'

/** 消息多选底部操作条：批量转发 / 复制 / 删除等 */
export default function CwChatMessageMultiSelectActionBar({
  messages,
  count,
  onAction,
}: CwChatMessageMultiSelectActionBarProps) {
  const t = useCwText()

  const actions = useMemo(
    () => buildImMultiSelectBatchActionItems(count, messages),
    [count, messages],
  )

  const disabled = count <= 0

  function onActionClick(key: ImMultiSelectBatchActionKey) {
    if (disabled) return
    onAction?.(key)
  }

  return (
    <div
      className="flex shrink-0 items-stretch justify-around gap-2 hairline-border-t border-[var(--border-color)] bg-[var(--chat-message-area-bg)] px-4 py-3"
      role="toolbar"
      aria-label={t('commonChatCell.multiSelect.ariaLabel')}
    >
      {actions.map((item) => (
        <button
          key={item.key}
          type="button"
          className={[
            'flex min-w-0 flex-1 flex-col items-center gap-1 rounded-lg px-2 py-2 transition-colors hover:bg-[var(--bg-color-component-hover)] active:opacity-90 disabled:pointer-events-none disabled:opacity-40',
            item.danger
              ? 'text-[var(--error-color-6)]'
              : 'text-[var(--text-color-primary)]',
          ]
            .filter(Boolean)
            .join(' ')}
          disabled={disabled}
          onClick={() => onActionClick(item.key)}
        >
          <CwIcon name={item.icon} prefix="icon" size={1.375} />
          <span className="truncate text-xs leading-tight">{item.label}</span>
        </button>
      ))}
    </div>
  )
}