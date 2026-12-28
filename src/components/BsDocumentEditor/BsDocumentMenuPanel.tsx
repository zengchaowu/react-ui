import { useRef } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import {
  CW_GLASS_FROSTED_MENU_ITEM_CLASS,
  CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS,
} from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import type {
  DocBlockMenuSubmenuContext,
  DocBlockMenuSubmenuEntry,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/menu/docBlockMenu'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import type { SubmenuHoverController } from '@zengchaowu/shared/functions/ui/submenuHover'
import type { PopupPluginFunction, VirtualElement } from '@zengchaowu/ui-shared/components/CwPopup/types/state'
import { CwPopup } from '../CwPopup/CwPopup'
import { CwIcon } from '../CwIcon/CwIcon'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { BsDocColorPalette } from './BsDocColorPalette'
import { DocGlyphIcon } from './DocGlyphIcon'

export interface BsDocumentMenuPanelProps {
  /** 这一层的条目 */
  entries: readonly DocBlockMenuSubmenuEntry[]
  /** 层级：0 是贴着菜单行的第一层 */
  level: number
  /** 展开链：`path[level]` 是这一层展开的项 */
  path: readonly string[]
  /** 条目里命令所需的上下文（文档 / 块路径 / 快照） */
  context: DocBlockMenuSubmenuContext
  controller: SubmenuHoverController
  subPlugins: PopupPluginFunction[]
  popupClass: string
  panelClass: string
  readonly: boolean
  onRun: (commands: DocEditorCommand[]) => void
}

/**
 * 子菜单面板：按「条目数据」渲染一层菜单，并在需要时递归展开下一层。
 *
 * 组件不认识任何具体菜单名 —— 条目自带 `submenu` 就继续往下展开，
 * 展开位置由 `path[level]`（shared 的 `submenuHover` 维护）决定，层级不限。
 */
export function BsDocumentMenuPanel({
  entries,
  level,
  path,
  context,
  controller,
  subPlugins,
  popupClass,
  panelClass,
  readonly,
  onRun,
}: BsDocumentMenuPanelProps) {
  const t = useCommonDocEditorText()
  /** 每个可展开条目的按钮元素：下层弹层按它定位 */
  const anchorsRef = useRef<Record<string, HTMLElement | null>>({})

  const openId = path[level]
  const openEntry = entries.find(
    (entry): entry is Extract<DocBlockMenuSubmenuEntry, { kind: 'item' }> =>
      entry.kind === 'item' && entry.id === openId && Boolean(entry.submenu),
  )
  const childEntries = openEntry?.submenu ? openEntry.submenu(context) : []
  const childReference: VirtualElement = {
    getBoundingClientRect: () =>
      (openId ? anchorsRef.current[openId]?.getBoundingClientRect() : null) ?? new DOMRect(),
  }

  /** 点击条目：可展开的只负责展开，其余执行命令 */
  function activate(
    entry: Extract<DocBlockMenuSubmenuEntry, { kind: 'item' }>,
    event: ReactMouseEvent<HTMLButtonElement>,
  ) {
    if (readonly) return
    if (entry.submenu) {
      controller.hover(level, entry.id)
      return
    }
    if (entry.disabled || !entry.command?.length) return
    event.preventDefault()
    onRun(entry.command)
  }

  return (
    <>
      <div
        className={panelClass}
        data-role="doc-block-submenu"
        onMouseEnter={controller.enter}
        onMouseLeave={controller.leave}
      >
        {entries.map((entry, index) => {
          if (entry.kind === 'divider') {
            return (
              <span
                key={`divider-${index}`}
                className="mx-1 my-1 block h-px shrink-0 bg-[var(--border-color)]"
              />
            )
          }
          if (entry.kind === 'palette') {
            return (
              <BsDocColorPalette
                key={`palette-${index}`}
                embedded
                colors={entry.colors}
                value={entry.value}
                defaultLabel={t('commonDocEditor.defaultColor')}
                defaultSwatch="var(--text-color-primary)"
                onSelect={(color) => onRun(entry.command(color))}
              />
            )
          }
          const disabled = entry.disabled || readonly
          const expanded = path[level] === entry.id
          return (
            <button
              key={`item-${index}`}
              ref={(element) => {
                anchorsRef.current[entry.id] = element
              }}
              type="button"
              disabled={disabled}
              aria-expanded={entry.submenu ? expanded : undefined}
              aria-pressed={entry.active}
              data-role={`drag-submenu-${level}-${entry.id}`}
              className={[
                CW_GLASS_FROSTED_MENU_ITEM_CLASS,
                disabled
                  ? 'cursor-default opacity-40'
                  : `${CW_GLASS_FROSTED_MENU_ITEM_HOVER_CLASS} cursor-pointer`,
                entry.active || expanded
                  ? 'bg-[var(--bg-color-component-hover)] text-[var(--brand-color-6)]'
                  : '',
              ].join(' ')}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => controller.hover(level, entry.id)}
              onMouseLeave={controller.leave}
              onClick={(event) => activate(entry, event)}
            >
              <DocGlyphIcon name={entry.icon} className="text-[var(--text-color-secondary)]" />
              <span className="min-w-0 flex-1 truncate text-left">{t(entry.labelKey)}</span>
              {entry.submenu ? (
                <CwIcon name="common--dir--arrow-right-line" prefix="icon" size={0.75} />
              ) : null}
            </button>
          )
        })}
      </div>

      {/* 下一层：条目自带 submenu 就继续递归，层级不限 */}
      {openEntry ? (
        <CwPopup
          modelValue
          virtualReference={childReference}
          placement="right-start"
          trigger="manual"
          plugins={subPlugins}
          popupClass={popupClass}
          triggerClass=""
          closeOnClickOutside={false}
          onUpdateModelValue={(open) => {
            if (!open) controller.hover(level, null)
          }}
        >
          <BsDocumentMenuPanel
            entries={childEntries}
            level={level + 1}
            path={path}
            context={context}
            controller={controller}
            subPlugins={subPlugins}
            popupClass={popupClass}
            panelClass={panelClass}
            readonly={readonly}
            onRun={onRun}
          />
        </CwPopup>
      ) : null}
    </>
  )
}

export default BsDocumentMenuPanel
