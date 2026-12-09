import { useEffect, useRef } from 'react'
import { CwPopup } from '../CwPopup/CwPopup'
import type {
  PopupPluginFunction,
  VirtualElement,
} from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import type { BsDocumentSlashItem } from './types'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
  createPreventOverflow({ padding: 8 }),
]

export interface BsDocumentSlashPanelProps {
  modelValue: boolean
  items: BsDocumentSlashItem[]
  activeIndex: number
  virtualReference?: VirtualElement
  onChange: (value: boolean) => void
  onSelect: (item: BsDocumentSlashItem) => void
  onHighlight: (index: number) => void
}

export function BsDocumentSlashPanel({
  modelValue,
  items,
  activeIndex,
  virtualReference,
  onChange,
  onSelect,
  onHighlight,
}: BsDocumentSlashPanelProps) {
  const t = useCommonDocEditorText()
  const listRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, items])

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={virtualReference}
      placement="bottom-start"
      trigger="manual"
      plugins={plugins}
      popupClass="max-h-[18rem] w-64 overflow-auto rounded-lg border border-[var(--border-color)] bg-[var(--bg-color-container)] p-1.5 shadow-[var(--shadow-2)]"
      triggerClass=""
      closeOnClickOutside
      onUpdateModelValue={onChange}
    >
      <div
        id="cw-doc-slash-listbox"
        ref={listRef}
        role="listbox"
        aria-label={t('commonDocEditor.insert')}
        aria-activedescendant={
          items[activeIndex] ? `cw-doc-slash-${items[activeIndex]!.id}` : undefined
        }
      >
        {items.map((item, index) => (
          <div
            id={`cw-doc-slash-${item.id}`}
            key={item.id}
            role="option"
            tabIndex={-1}
            aria-selected={index === activeIndex}
            className={[
              'flex w-full cursor-pointer flex-col gap-0.5 rounded-md px-2 py-1.5 text-left text-[var(--text-color-primary)]',
              index === activeIndex
                ? 'bg-[var(--bg-color-component-hover)]'
                : 'hover:bg-[var(--bg-color-component-hover)]',
            ].join(' ')}
            onMouseDown={(event) => {
              event.preventDefault()
              onSelect(item)
            }}
            onMouseEnter={() => onHighlight(index)}
          >
            <span className="text-[length:var(--font-size-body)] font-medium">
              {item.label}
            </span>
            <span className="text-[length:var(--font-size-body)] text-[var(--text-color-secondary)]">
              {item.description}
            </span>
          </div>
        ))}
      </div>
    </CwPopup>
  )
}

export default BsDocumentSlashPanel
