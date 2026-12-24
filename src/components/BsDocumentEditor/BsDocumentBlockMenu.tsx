import { Fragment, useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { CwPopup } from '../CwPopup/CwPopup'
import type { CwPopupInstance } from '../CwPopup/types'
import { CwIcon } from '../CwIcon/CwIcon'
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
import type { DocDocument } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import {
  DOC_BLOCK_MENU_ALIGN_ITEMS,
  DOC_BLOCK_MENU_INDENT_ITEMS,
  DOC_BLOCK_MENU_TYPES,
  canDocBlockChangeType,
  createDocBlockAlignCommands,
  createDocBlockColorCommands,
  createDocBlockDeleteCommands,
  createDocBlockInsertBelowCommands,
  createDocBlockTypeCommands,
  resolveDocBlockMenuActions,
  resolveDocBlockMenuSnapshot,
  type DocBlockMenuActionEntry,
  type DocBlockMenuAlign,
  type DocBlockMenuTypeEntry,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/menu/docBlockMenu'
import { DOC_TEXT_COLORS } from '@zengchaowu/ui-shared/components/BsDocumentEditor/docColorPalettes'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { BsDocColorPalette } from './BsDocColorPalette'
import { DocGlyphIcon } from './DocGlyphIcon'

export interface BsDocumentBlockMenuProps {
  modelValue: boolean
  doc: DocDocument
  path: number[] | null
  readonly: boolean
  virtualReference?: VirtualElement
  onUpdateModelValue: (value: boolean) => void
  onExecute: (commands: DocEditorCommand[]) => void
}

const plugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
  createPreventOverflow({ padding: 8 }),
]

/** 二级面板从所属菜单项右侧浮出，间距比主菜单略大，避免贴着主菜单边缘 */
const subPlugins: PopupPluginFunction[] = [
  createDimensions(),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 8 }),
  createPreventOverflow({ padding: 8 }),
]

/** 毛玻璃壳自带阴影极淡；用任意属性写 box-shadow（写法见斜杠面板注释） */
const panelClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[15rem] p-1`
const colorPanelClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[17rem] p-3`
const indentPanelClass = `${CW_GLASS_FROSTED_MENU_CHROME_CLASS} ![box-shadow:var(--shadow-2)] w-[12rem] p-1`
/** 子 CwPopup 的壳由内容自带卡片，这里不再叠加默认壳 */
const barePopupClass = 'p-0'

/**
 * 块手柄弹层：块类型宫格 + 动作列表 + 右侧二级面板。
 *
 * 结构对齐参考稿：上面 7 列 × 2 行的块类型图标，下面依次是字体颜色、
 * 缩进与对齐（右侧浮出二级面板）、复制 / 剪切 / 删除、分享、下方 / 右侧插入。
 * 条目顺序、图标与置灰状态来自 ui-shared 的 `menu/docBlockMenu`。
 */
export function BsDocumentBlockMenu({
  modelValue,
  doc,
  path,
  readonly,
  virtualReference,
  onUpdateModelValue,
  onExecute,
}: BsDocumentBlockMenuProps) {
  const t = useCommonDocEditorText()
  /** 右侧二级面板：字体颜色 / 缩进与对齐 */
  const [subPanel, setSubPanel] = useState<'color' | 'indent' | null>(null)
  /** 二级面板锚点：展开时那一行菜单的元素（滚动时按活引用重新量） */
  const subAnchorRef = useRef<HTMLElement | null>(null)
  const [subReference, setSubReference] = useState<VirtualElement | undefined>(undefined)
  const colorPanelRef = useRef<HTMLDivElement | null>(null)
  const indentPanelRef = useRef<HTMLDivElement | null>(null)
  /** 弹层实例：滚动时手动重算位置（内容区滚动不会冒泡到 window，必须捕获阶段监听） */
  const menuPopupRef = useRef<CwPopupInstance | null>(null)
  const colorPopupRef = useRef<CwPopupInstance | null>(null)
  const indentPopupRef = useRef<CwPopupInstance | null>(null)

  useEffect(() => {
    if (!modelValue) return
    let raf = 0
    /** 按帧重算一次弹层位置，避免滚动事件里逐条写样式 */
    const reposition = () => {
      if (raf) return
      raf = requestAnimationFrame(() => {
        raf = 0
        menuPopupRef.current?.updatePosition()
        colorPopupRef.current?.updatePosition()
        indentPopupRef.current?.updatePosition()
      })
    }
    window.addEventListener('scroll', reposition, true)
    window.addEventListener('resize', reposition)
    return () => {
      window.removeEventListener('scroll', reposition, true)
      window.removeEventListener('resize', reposition)
      if (raf) cancelAnimationFrame(raf)
    }
  }, [modelValue])

  /** 主菜单关闭时一并收起二级面板 */
  useEffect(() => {
    if (modelValue) return
    setSubPanel(null)
  }, [modelValue])

  const snapshot = path
    ? resolveDocBlockMenuSnapshot(doc, path)
    : { typeId: 'paragraph', listKind: null, align: 'left' as DocBlockMenuAlign, color: null }
  /** 表格块只保留块级动作；块类型宫格对表格隐藏（换类型会把整张表换成段落） */
  const menuActions = resolveDocBlockMenuActions(snapshot.typeId)
  const canChangeType = canDocBlockChangeType(snapshot.typeId)

  function close() {
    onUpdateModelValue(false)
  }

  /** 展开 / 收起二级面板，锚点取当前菜单行（活引用，滚动时子面板跟着走） */
  function toggleSubPanel(next: 'color' | 'indent', event: ReactMouseEvent<HTMLButtonElement>) {
    if (subPanel === next) {
      setSubPanel(null)
      return
    }
    const anchor = event.currentTarget
    const snapshot = anchor.getBoundingClientRect()
    subAnchorRef.current = anchor
    setSubReference({
      getBoundingClientRect: () => {
        const live = subAnchorRef.current
        if (live && live.isConnected) return live.getBoundingClientRect()
        return snapshot
      },
    })
    setSubPanel(next)
  }

  function runType(entry: DocBlockMenuTypeEntry) {
    if (entry.disabled || readonly || !path) return
    const commands = createDocBlockTypeCommands(doc, path, entry.id)
    if (!commands.length) return
    close()
    onExecute(commands)
  }

  function runAlign(align: DocBlockMenuAlign) {
    if (readonly || !path) return
    close()
    onExecute(createDocBlockAlignCommands(path, align))
  }

  function runColor(color: string | null) {
    if (readonly || !path) return
    const commands = createDocBlockColorCommands(doc, path, color)
    close()
    if (commands.length) onExecute(commands)
  }

  function runAction(action: DocBlockMenuActionEntry, event: ReactMouseEvent<HTMLButtonElement>) {
    if (action.disabled || readonly || !path) return
    if (action.id === 'color') return toggleSubPanel('color', event)
    // 内核还没有缩进属性，但二级面板里的对齐可用
    if (action.id === 'indent') return toggleSubPanel('indent', event)
    setSubPanel(null)
    if (action.id === 'delete') onExecute(createDocBlockDeleteCommands(doc, path))
    else if (action.id === 'insert-below') onExecute(createDocBlockInsertBelowCommands(doc, path))
    else return
    close()
  }

  return (
    <Fragment>
      <CwPopup
        ref={menuPopupRef}
        modelValue={modelValue}
        virtualReference={virtualReference}
        placement="bottom-start"
        trigger="manual"
        plugins={plugins}
        popupClass={panelClass}
        triggerClass=""
        closeOnClickOutside
        extraTraps={() => [colorPanelRef.current, indentPanelRef.current]}
        onUpdateModelValue={onUpdateModelValue}
      >
        <div className="flex flex-col">
          {/* 块类型宫格：7 列 × 2 行，与参考稿一致（表格块没有可切换的文本类型） */}
          {canChangeType ? (
            <>
              <div className="grid grid-cols-7 gap-1 px-1 py-1">
                {DOC_BLOCK_MENU_TYPES.map((entry) => {
                  const active = entry.id === snapshot.typeId
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      disabled={entry.disabled || readonly}
                      title={t(entry.labelKey)}
                      aria-label={t(entry.labelKey)}
                      aria-pressed={active}
                      data-role="drag-menu-block-type"
                      data-block-type={entry.id}
                      className={[
                        'flex h-6 w-6 items-center justify-center rounded',
                        active
                          ? 'bg-[var(--button-brand-tint-active-bg)] text-[var(--brand-color-6)]'
                          : 'text-[var(--text-color-primary)]',
                        entry.disabled || readonly
                          ? 'cursor-default opacity-40'
                          : 'hover:bg-[var(--bg-color-component-hover)]',
                      ].join(' ')}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => runType(entry)}
                    >
                      <DocGlyphIcon name={entry.icon} />
                    </button>
                  )
                })}
              </div>

              <span className="mx-1 my-1 h-px shrink-0 bg-[var(--border-color)]" />
            </>
          ) : null}

          <div className="flex flex-col gap-0.5">
            {menuActions.map((action) => {
              const expandable = action.id === 'color' || action.id === 'indent'
              return (
                <Fragment key={action.id}>
                  {action.divider ? (
                    <span className="mx-1 my-1 h-px shrink-0 bg-[var(--border-color)]" />
                  ) : null}
                  <button
                    type="button"
                    disabled={action.disabled || readonly}
                    aria-expanded={expandable ? subPanel === action.id : undefined}
                    data-role={`drag-menu-${action.id}`}
                    className={[
                      CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                      action.disabled || readonly
                        ? 'cursor-default opacity-40'
                        : `${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`,
                    ].join(' ')}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={(event) => runAction(action, event)}
                  >
                    <DocGlyphIcon name={action.icon} className="text-[var(--text-color-secondary)]" />
                    <span className="min-w-0 flex-1 truncate text-left">{t(action.labelKey)}</span>
                    {expandable ? (
                      <CwIcon name="common--dir--arrow-right-line" prefix="icon" size={0.75} />
                    ) : null}
                  </button>
                </Fragment>
              )
            })}
          </div>
        </div>
      </CwPopup>

      {/* 字体颜色：从菜单行右侧浮出的色板 */}
      <CwPopup
        ref={colorPopupRef}
        modelValue={subPanel === 'color'}
        virtualReference={subReference}
        placement="right-start"
        trigger="manual"
        plugins={subPlugins}
        popupClass={barePopupClass}
        triggerClass=""
        closeOnClickOutside={false}
        onUpdateModelValue={(open) => {
          if (!open) setSubPanel(null)
        }}
      >
        <div ref={colorPanelRef} className={colorPanelClass}>
          <BsDocColorPalette
            embedded
            colors={DOC_TEXT_COLORS}
            value={snapshot.color}
            defaultLabel={t('commonDocEditor.defaultColor')}
            defaultSwatch="var(--text-color-primary)"
            onSelect={runColor}
          />
        </div>
      </CwPopup>

      {/* 缩进与对齐：缩进内核暂不支持，先置灰；对齐项可用 */}
      <CwPopup
        ref={indentPopupRef}
        modelValue={subPanel === 'indent'}
        virtualReference={subReference}
        placement="right-start"
        trigger="manual"
        plugins={subPlugins}
        popupClass={barePopupClass}
        triggerClass=""
        closeOnClickOutside={false}
        onUpdateModelValue={(open) => {
          if (!open) setSubPanel(null)
        }}
      >
        <div ref={indentPanelRef} className={`${indentPanelClass} flex flex-col gap-0.5`}>
          {DOC_BLOCK_MENU_INDENT_ITEMS.map((item) => (
            <div
              key={item.labelKey}
              className={`${CW_GLASS_FROSTED_MENU_ITEM_CLASS} cursor-default opacity-40`}
            >
              <DocGlyphIcon name={item.icon} className="text-[var(--text-color-secondary)]" />
              <span className="min-w-0 flex-1 truncate">{t(item.labelKey)}</span>
            </div>
          ))}
          <span className="mx-1 my-1 h-px shrink-0 bg-[var(--border-color)]" />
          {DOC_BLOCK_MENU_ALIGN_ITEMS.map((item) => (
            <button
              key={item.align}
              type="button"
              aria-pressed={item.align === snapshot.align}
              className={[
                CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                item.align === snapshot.align
                  ? 'bg-[var(--bg-color-component-hover)] text-[var(--brand-color-6)] cursor-pointer'
                  : `${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`,
              ].join(' ')}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => runAlign(item.align)}
            >
              <DocGlyphIcon name={item.icon} className="text-[var(--text-color-secondary)]" />
              <span className="min-w-0 flex-1 truncate text-left">{t(item.labelKey)}</span>
            </button>
          ))}
        </div>
      </CwPopup>
    </Fragment>
  )
}

export default BsDocumentBlockMenu
