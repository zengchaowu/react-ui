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
import { BsDocumentTablePicker } from './BsDocumentTablePicker'
import { BsDocumentTemplatePicker } from './BsDocumentTemplatePicker'
import { BsDocumentAssetLibraryPicker } from './BsDocumentAssetLibraryPicker'
import type { BsDocumentAssetLibraryLoader } from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import type { DocToolbarIconName } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docToolbarIcons'
import type {
  DocMenuItem,
  DocMenuItemGroup,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
  createPreventOverflow({ padding: 8 }),
]

const GROUP_ORDER: DocMenuItemGroup[] = ['basic', 'general', 'layout', 'data', 'canvas']

export interface BsDocumentInsertPanelProps {
  modelValue: boolean
  items: DocMenuItem[]
  virtualReference?: VirtualElement
  onChange: (value: boolean) => void
  onSelect: (item: DocMenuItem) => void
  onTableSelect: (rows: number, cols: number) => void
  onTemplateSelect: (id: string) => void
  onAssetSelect: (url: string) => void
  /** 素材库加载器：由宿主注入，转交给二级面板 */
  assetLoader?: BsDocumentAssetLibraryLoader
}

/** 工具栏「插入」面板：搜索 + 分组列表，表格条目带行列选择器 */
export function BsDocumentInsertPanel({
  modelValue,
  items,
  virtualReference,
  onChange,
  onSelect,
  onTableSelect,
  onTemplateSelect,
  onAssetSelect,
  assetLoader,
}: BsDocumentInsertPanelProps) {
  const t = useCommonDocEditorText()
  const searchRef = useRef<HTMLInputElement | null>(null)
  const [query, setQuery] = useState('')

  useEffect(() => {
    if (!modelValue) return
    setQuery('')
    requestAnimationFrame(() => searchRef.current?.focus())
  }, [modelValue])

  const groupLabels: Record<DocMenuItemGroup, string> = {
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

  /** 条目图标名：面板只透传 shared 里声明的名字，缺失时用插入图标兜底 */
  const iconOf = (item: DocMenuItem): DocToolbarIconName => (item.icon ?? 'insert') as DocToolbarIconName

  function select(item: DocMenuItem) {
    // 表格、模板与素材库走各自右侧的二级选择器，不直接把条目当命令执行
    if (item.disabled || item.id === 'table' || item.id === 'template' || item.id === 'asset-library') return
    onSelect(item)
  }

  /** 搜索框回车：选中第一个可用条目 */
  function onSearchEnter() {
    const first = filteredItems.find((item) => !item.disabled)
    if (first) select(first)
  }

  return (
    <CwPopup
      modelValue={modelValue}
      virtualReference={virtualReference}
      placement="bottom-start"
      trigger="manual"
      plugins={plugins}
      // 用任意属性写 box-shadow：`shadow-[var(--shadow-2)]` 会被 Tailwind 判成阴影颜色，实际不产生阴影
      popupClass={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[17rem]`}
      triggerClass=""
      closeOnClickOutside
      onUpdateModelValue={onChange}
    >
      <div className="flex max-h-[26rem] flex-col">
        <div className="shrink-0 p-2 pb-1">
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

              {/* 基础分组与参考一致：八列纯图标，名称通过 title / aria-label 提供 */}
              {group.key === 'basic' ? (
                <div className="grid grid-cols-8 gap-0.5 px-1.5 pb-1">
                  {group.entries.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      disabled={item.disabled}
                      title={item.label}
                      aria-label={item.label}
                      className={[
                        'flex h-8 w-full items-center justify-center rounded-md text-[var(--text-color-primary)] transition-colors duration-150',
                        item.disabled
                          ? 'cursor-default opacity-40'
                          : 'hover:bg-[var(--bg-color-component-hover)]',
                      ].join(' ')}
                      onMouseDown={(event) => {
                        event.preventDefault()
                        select(item)
                      }}
                    >
                      <DocToolbarIcon name={iconOf(item)} size="16px" />
                    </button>
                  ))}
                </div>
              ) : (
                group.entries.map((item) => {
                  const row = (
                    <>
                      <DocToolbarIcon name={iconOf(item)} className="text-[var(--text-color-secondary)]" />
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
                  if (item.id === 'asset-library' && !item.disabled) {
                    return (
                      <BsDocumentAssetLibraryPicker
                        key={item.id}
                        trigger="hover"
                        loader={assetLoader}
                        onSelect={onAssetSelect}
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
                  if (item.id === 'template' && !item.disabled) {
                    return (
                      <BsDocumentTemplatePicker
                        key={item.id}
                        trigger="hover"
                        onSelect={onTemplateSelect}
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
                        select(item)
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
