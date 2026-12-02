import { useMemo } from 'react'
import { CwDropdown, type CwDropdownItem } from '../CwDropdown'
import { CwIcon } from '../CwIcon'
import type { AiChatAvailableModel } from '@zengchaowu/shared/types/ai-chat'
import { useAiChatMainText } from '../../i18n/domains/aiChatMain'

export interface BsAiChatModelPickerProps {
  models: AiChatAvailableModel[]
  selectedModelId: string | null
  disabled?: boolean
  /** 选中模型（对应 Vue `update:selectedModelId`） */
  onSelectedModelIdChange?: (value: string | null) => void
}

/** 模型选择器：胶囊触发器 + 下拉清单，无可用模型时不渲染 */
export default function BsAiChatModelPicker({
  models,
  selectedModelId,
  disabled = false,
  onSelectedModelIdChange,
}: BsAiChatModelPickerProps) {
  const t = useAiChatMainText()

  const selectedLabel =
    models.find((m) => m.id === selectedModelId)?.display_name?.trim() ||
    t('aiChatMain.modelPicker.placeholder')

  const dropdownItems = useMemo<CwDropdownItem[]>(
    () =>
      models.map((m) => ({
        value: m.id,
        label: m.display_name,
        selected: m.id === selectedModelId,
      })),
    [models, selectedModelId],
  )

  function handleSelect(value: string | number) {
    const id = String(value)
    if (id === selectedModelId) return
    onSelectedModelIdChange?.(id)
  }

  if (models.length === 0) return null

  return (
    <CwDropdown
      className="ai-chat-model-picker"
      appearance="glass-frosted"
      size="small"
      items={dropdownItems}
      disabled={disabled}
      showTriggerCaret={false}
      onSelect={handleSelect}
      triggerSlot={({ open, toggle, menuId, disabled: triggerDisabled }) => (
        <button
          type="button"
          className={[
            'inline-flex max-w-[14rem] cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2 py-1 text-[0.8125rem] leading-tight disabled:cursor-not-allowed disabled:opacity-[0.55]',
            open
              ? 'text-[var(--text-color-primary)]'
              : 'text-[var(--text-color-secondary)]',
          ].join(' ')}
          disabled={triggerDisabled}
          aria-haspopup="menu"
          aria-label={t('aiChatMain.modelPicker.placeholder')}
          aria-expanded={open ? 'true' : 'false'}
          aria-controls={menuId}
          onClick={toggle}
        >
          <span className="truncate">{selectedLabel}</span>
          <CwIcon
            name="common--dir--arrow-down-line"
            className="shrink-0 opacity-70"
            size={0.6875}
            aria-hidden="true"
          />
        </button>
      )}
    />
  )
}