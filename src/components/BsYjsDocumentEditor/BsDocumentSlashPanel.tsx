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
import {
  CW_GLASS_FROSTED_MENU_CHROME_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { DocToolbarIcon } from './DocToolbarIcon'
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
      // 用任意属性写 box-shadow：`shadow-[var(--shadow-2)]` 会被 Tailwind 判成阴影颜色，实际不产生阴影
      popupClass={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-64`}
      triggerClass=""
      closeOnClickOutside
      onUpdateModelValue={onChange}
    >
      {/* 「/」只负责文本编辑：扁平列表，不提供搜索与插入类分组 */}
      <div
        id="cw-doc-slash-listbox"
        ref={listRef}
        role="listbox"
        aria-label={t('commonDocEditor.slashTitle')}
        aria-activedescendant={
          items[activeIndex] ? `cw-doc-slash-${items[activeIndex]!.id}` : undefined
        }
        className="flex max-h-[18rem] min-h-0 flex-col gap-1 overflow-auto p-1"
      >
        {items.map((item, index) => (
          <div
            id={`cw-doc-slash-${item.id}`}
            key={item.id}
            role="option"
            tabIndex={-1}
            aria-selected={index === activeIndex}
            className={[
              CW_GLASS_FROSTED_MENU_ITEM_CLASS,
              index === activeIndex
                ? CW_GLASS_FROSTED_MENU_ITEM_SELECTED_CLASS
                : CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
              'cursor-pointer',
            ].join(' ')}
            onMouseDown={(event) => {
              event.preventDefault()
              onSelect(item)
            }}
            onMouseEnter={() => onHighlight(index)}
          >
            {item.icon ? (
              <span className="text-[var(--text-color-secondary)]">
                <DocToolbarIcon name={item.icon} />
              </span>
            ) : null}
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {item.hint ? (
              <span className="shrink-0 text-xs text-[var(--text-color-secondary)]">
                {item.hint}
              </span>
            ) : null}
          </div>
        ))}
      </div>
    </CwPopup>
  )
}

export default BsDocumentSlashPanel
