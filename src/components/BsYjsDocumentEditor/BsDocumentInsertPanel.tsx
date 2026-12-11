import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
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
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { filterDocMenuItems } from '@zengchaowu/shared/functions/editor/filterDocMenuItems'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { DocToolbarIcon } from './DocToolbarIcon'
import { CwIcon } from '../CwIcon/CwIcon'
import BsDocumentTablePicker from './BsDocumentTablePicker'
import type { BsDocumentInsertGroup, BsDocumentInsertItem } from './types'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
  createPreventOverflow({ padding: 8 }),
]

const GROUP_ORDER: BsDocumentInsertGroup[] = ['basic', 'general', 'layout', 'data', 'canvas']

export interface BsDocumentInsertPanelProps {
  modelValue: boolean
  items: BsDocumentInsertItem[]
  virtualReference?: VirtualElement
  onChange: (value: boolean) => void
  onSelect: (item: BsDocumentInsertItem) => void
  onTableSelect: (rows: number, cols: number) => void
}

export function BsDocumentInsertPanel({
  modelValue,
  items,
  virtualReference,
  onChange,
  onSelect,
  onTableSelect,
}: BsDocumentInsertPanelProps) {
  const t = useCommonDocEditorText()
  const searchRef = useRef<HTMLInputElement | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!modelValue) return
    setQuery('')
    requestAnimationFrame(() => searchRef.current?.focus())
  }, [modelValue])

  const groupLabels: Record<BsDocumentInsertGroup, string> = {
    basic: t('commonDocEditor.insertGroupBasic'),
    general: t('commonDocEditor.insertGroupGeneral'),
    layout: t('commonDocEditor.insertGroupLayout'),
    data: t('commonDocEditor.insertGroupData'),
    canvas: t('commonDocEditor.insertGroupCanvas'),
  }

  const filteredItems = useMemo(() => filterDocMenuItems(items, query), [items, query])

  const groups = GROUP_ORDER.map((key) => ({
    key,
    label: groupLabels[key],
    entries: filteredItems.filter((item) => item.group === key),
  })).filter((group) => group.entries.length > 0)

  function select(item: BsDocumentInsertItem, element?: HTMLElement | null) {
    if (item.disabled || item.id === 'table') return
    onSelect(item)
  }

  /** 搜索框回车：选中第一个可用条目 */
  function onSearchEnter() {
    const first = filteredItems.find((item) => !item.disabled)
    if (first) select(first, searchRef.current)
  }

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={virtualReference}
      placement="bottom-start"
      trigger="manual"
      plugins={plugins}
      // 用任意属性写 box-shadow：`shadow-[var(--shadow-2)]` 会被 Tailwind 判成阴影颜色，实际不产生阴影
      popupClass={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[22rem]`}
      triggerClass=""
      closeOnClickOutside
      onUpdateModelValue={onChange}
    >
      <div className="flex max-h-[26rem] flex-col">
        <div className="shrink-0 border-b border-[color-mix(in_srgb,var(--border-color)_55%,transparent)] p-1.5">
          <input
            ref={searchRef}
            value={query}
            type="text"
            aria-label={t('commonDocEditor.insertSearchPlaceholder')}
            placeholder={t('commonDocEditor.insertSearchPlaceholder')}
            className="h-8 w-full rounded-md border border-[var(--border-color)] bg-transparent px-2.5 text-sm text-[var(--text-color-primary)] outline-none placeholder:text-[var(--text-color-secondary)]"
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                onSearchEnter()
              } else if (event.key === 'Escape') {
                event.preventDefault()
                onChange(false)
              }
            }}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-auto p-1">
          {groups.map((group) => (
            <Fragment key={group.key}>
              <p className="px-2.5 pb-1 pt-2 text-xs text-[var(--text-color-secondary)] first:pt-0">
                {group.label}
              </p>

              {/* 基础分组沿用参考图的图标网格 */}
              {group.key === 'basic' ? (
                <div className="grid grid-cols-5 gap-0.5 px-0.5 pb-1">
                  {group.entries.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      title={item.label}
                      className={[
                        'flex flex-col items-center gap-1 rounded-md px-0.5 py-2 text-xs leading-none text-[var(--text-color-primary)] transition-colors duration-150',
                        item.disabled
                          ? 'cursor-default opacity-40'
                          : 'hover:bg-[var(--bg-color-component-hover)]',
                      ].join(' ')}
                      onMouseDown={(event) => {
                        event.preventDefault()
                        select(item, event.currentTarget)
                      }}
                    >
                      <DocToolbarIcon name={item.icon} size="18px" />
                      <span className="max-w-full truncate">{item.label}</span>
                    </button>
                  ))}
                </div>
              ) : (
                group.entries.map((item) => {
                  const row = (
                    <>
                      <span className="text-[var(--text-color-secondary)]">
                        <DocToolbarIcon name={item.icon} />
                      </span>
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                      <span className="shrink-0 text-xs text-[var(--text-color-secondary)]">
                        {item.disabled ? t('commonDocEditor.insertComingSoon') : item.hint}
                      </span>
                    </>
                  )
                  if (item.id === 'table' && !item.disabled) {
                    return (
                      <BsDocumentTablePicker
                        key={item.id}
                        trigger="hover"
                        onSelect={onTableSelect}
                        triggerSlot={
                          <div
                            role="option"
                            tabIndex={-1}
                            className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} ${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`}
                            onMouseDown={(event) => event.preventDefault()}
                          >
                            {row}
                            <CwIcon name="common--dir--arrow-right-line" prefix="icon" size={0.75} />
                          </div>
                        }
                      />
                    )
                  }
                  return (
                    <div
                      key={item.id}
                      role="option"
                      tabIndex={-1}
                      aria-disabled={item.disabled === true}
                      className={[
                        CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                        item.disabled
                          ? 'cursor-default opacity-40'
                          : `${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`,
                      ].join(' ')}
                      onMouseDown={(event) => {
                        event.preventDefault()
                        select(item, event.currentTarget)
                      }}
                    >
                      {row}
                    </div>
                  )
                })
              )}
            </Fragment>
          ))}

          {groups.length === 0 ? (
            <p className="px-2.5 py-3 text-center text-sm text-[var(--text-color-secondary)]">
              {t('commonDocEditor.insertEmpty')}
            </p>
          ) : null}
        </div>
      </div>
    </CwPopup>
  )
}

export default BsDocumentInsertPanel
