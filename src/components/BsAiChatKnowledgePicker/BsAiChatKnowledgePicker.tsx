import { CwDropdown, type CwDropdownItem } from '../CwDropdown'
import { CwIcon } from '../CwIcon'
import type { KnowledgeCollection } from './types'
import { useAiChatListText } from '../../i18n/domains/aiChatList'

export interface BsAiChatKnowledgePickerProps {
  collections: KnowledgeCollection[]
  selectedCollectionIds?: string[]
  disabled?: boolean
  variant?: 'workspace' | 'narrow'
  /** 选中集合变化（对应 Vue `update:selectedCollectionIds`） */
  onSelectedCollectionIdsChange?: (value: string[]) => void
}

/** 输入区知识库选择器（毛玻璃下拉，可多选） */
export function BsAiChatKnowledgePicker({
  collections,
  selectedCollectionIds = [],
  disabled = false,
  variant = 'workspace',
  onSelectedCollectionIdsChange,
}: BsAiChatKnowledgePickerProps) {
  const t = useAiChatListText()

  const selectedSet = new Set(selectedCollectionIds)

  const selectedLabel = (() => {
    const ids = selectedCollectionIds
    if (!ids.length) return t('aiChatList.knowledge.none')
    if (ids.length === 1) {
      return (
        collections.find((c) => c.id === ids[0])?.name ||
        t('aiChatList.knowledge.fallbackName')
      )
    }
    const first =
      collections.find((c) => c.id === ids[0])?.name ||
      t('aiChatList.knowledge.fallbackName')
    return `${first} +${ids.length - 1}`
  })()

  const triggerClass = (() => {
    const base =
      'inline-flex max-w-[12rem] cursor-pointer items-center gap-1 rounded-full border-0 bg-transparent px-2 py-1 text-[0.8125rem] leading-tight disabled:cursor-not-allowed disabled:opacity-[0.55]'
    return variant === 'workspace' ? `${base} max-w-[14rem]` : base
  })()

  const dropdownItems: CwDropdownItem[] = [
    {
      value: '',
      label: t('aiChatList.knowledge.none'),
      selected: selectedCollectionIds.length === 0,
    },
    ...collections.map((c) => ({
      value: c.id,
      label: c.name,
      selected: selectedSet.has(c.id),
    })),
  ]

  function onSelect(value: string | number) {
    const next = String(value || '').trim()
    if (!next) {
      onSelectedCollectionIdsChange?.([])
      return
    }
    const set = new Set(selectedCollectionIds)
    if (set.has(next)) set.delete(next)
    else set.add(next)
    onSelectedCollectionIdsChange?.([...set])
  }

  return (
    <CwDropdown
      className="ai-chat-knowledge-picker"
      appearance="glass-frosted"
      size="small"
      items={dropdownItems}
      disabled={disabled}
      showTriggerCaret={false}
      onSelect={onSelect}
      triggerSlot={({ open, toggle, menuId, disabled: triggerDisabled }) => (
        <button
          type="button"
          className={[
            triggerClass,
            selectedCollectionIds.length
              ? 'text-[var(--text-color-primary)]'
              : 'text-[var(--text-color-secondary)]',
          ]
            .filter(Boolean)
            .join(' ')}
          disabled={triggerDisabled}
          aria-haspopup="menu"
          aria-label={t('aiChatList.knowledge.pickerAria')}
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

export default BsAiChatKnowledgePicker