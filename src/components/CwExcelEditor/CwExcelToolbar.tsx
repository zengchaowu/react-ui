import { Fragment, useMemo, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { CwDropdown } from '../CwDropdown'
import type { CwDropdownItem } from '../CwDropdown'
import { CwPopup } from '../CwPopup/CwPopup'
import { CwExcelColorPalette } from './CwExcelColorPalette'
import { excelToolbarBase } from '@zengchaowu/ui-shared/components/CwExcelEditor/styles'
import { EXCEL_FILL_COLORS, EXCEL_TEXT_COLORS } from '@zengchaowu/ui-shared/components/CwExcelEditor/colorPalettes'
import { EXCEL_TOOLBAR_ICONS } from '@zengchaowu/ui-shared/components/CwExcelEditor/icons'
import type { CwExcelToolbarIconName } from '@zengchaowu/ui-shared/components/CwExcelEditor/icons'
import { EXCEL_INSERT_MENU_ICONS } from '@zengchaowu/ui-shared/components/CwExcelEditor/insertMenuIcons'
import type { CwExcelInsertMenuIconName } from '@zengchaowu/ui-shared/components/CwExcelEditor/insertMenuIcons'
import { CW_EXCEL_INSERT_MENU_GROUPS } from '@zengchaowu/ui-shared/components/CwExcelEditor/insertMenu'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createPreventOverflow } from '@zengchaowu/ui-shared/components/CwPopup/plugins/prevent-overflow'
import type {
  CwExcelEditorTexts,
  CwExcelToolbarActions,
  CwExcelToolbarState,
} from '@zengchaowu/ui-shared/components/CwExcelEditor/types'
import { EDITABLE_SHEET_FONT_SIZES } from '@zengchaowu/shared/functions/editable-table/editableTableFormatting'

export interface CwExcelToolbarProps {
  state: CwExcelToolbarState
  actions: CwExcelToolbarActions
  texts: CwExcelEditorTexts
}

/** 工具栏图标：直接渲染参考 SVG（ui-shared 的 EXCEL_TOOLBAR_ICONS），三端同一份图形 */
function ToolbarIcon({ name, large = false }: { name: CwExcelToolbarIconName; large?: boolean }) {
  const icon = EXCEL_TOOLBAR_ICONS[name]
  return (
    <svg
      className={large ? 'h-5 w-5 shrink-0' : 'h-4 w-4 shrink-0'}
      viewBox={icon.viewBox}
      fill="none"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon.html }}
    />
  )
}

/** 下拉箭头：与 WPS 一致改成 6.1×16 细箭头，选择框与分裂按钮共用 */
function ToolbarArrow() {
  const icon = EXCEL_TOOLBAR_ICONS.dropdownArrow
  return (
    <svg
      className="h-4 w-[6.1px] shrink-0"
      viewBox={icon.viewBox}
      fill="none"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon.html }}
    />
  )
}

/** 插入弹层图标（16px，WPS 参考 SVG） */
function InsertMenuIcon({ name }: { name: CwExcelInsertMenuIconName }) {
  const icon = EXCEL_INSERT_MENU_ICONS[name]
  return (
    <svg
      className="h-4 w-4 shrink-0"
      viewBox={icon.viewBox}
      fill="none"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icon.html }}
    />
  )
}

const insertPopupPlugins = [
  createDimensions(),
  createPosition(),
  createOffset({ offset: 4 }),
  createFlip({ padding: 8 }),
  createPreventOverflow({ padding: 8 }),
]

/**
 * 表格顶部工具栏（React 端）：严格按 WPS 双行工具栏布局排列，
 * 行高 24px × 2、纯图标按钮 24×24（16px 图标）、大按钮 32px+ / 48px（20px 图标 + 11px 文案）。
 * 图标使用参考工具栏 SVG；模型暂未支持的按钮保留并置灰（disabled TODO）。
 */
export function CwExcelToolbar({ state, actions, texts }: CwExcelToolbarProps) {
  const [fontColorOpen, setFontColorOpen] = useState(false)
  const [fillColorOpen, setFillColorOpen] = useState(false)
  const [insertOpen, setInsertOpen] = useState(false)

  const fontSizeItems = useMemo<CwDropdownItem[]>(
    () =>
      EDITABLE_SHEET_FONT_SIZES.map((size) => ({
        value: String(size),
        label: String(size),
        selected: size === state.fontSize,
      })),
    [state.fontSize],
  )

  const borderItems = useMemo<CwDropdownItem[]>(
    () => [
      { value: 'all', label: texts.toolbarBorderAll, selected: state.hasBorder },
      { value: 'clear', label: texts.toolbarBorderClear, selected: !state.hasBorder },
    ],
    [texts.toolbarBorderAll, texts.toolbarBorderClear, state.hasBorder],
  )

  const markButtons = [
    { key: 'bold' as const, active: state.bold, icon: 'bold' as const, label: texts.toolbarBold },
    { key: 'italic' as const, active: state.italic, icon: 'italic' as const, label: texts.toolbarItalic },
    { key: 'underline' as const, active: state.underline, icon: 'underline' as const, label: texts.toolbarUnderline },
    { key: 'strike' as const, active: state.strike, icon: 'strike' as const, label: texts.toolbarStrike },
  ]

  const verticalButtons: { icon: CwExcelToolbarIconName; label: string }[] = [
    { icon: 'valignTop', label: texts.toolbarVerticalTop },
    { icon: 'valignCenter', label: texts.toolbarVerticalCenter },
    { icon: 'valignBottom', label: texts.toolbarVerticalBottom },
  ]

  const alignButtons: { value: 'left' | 'center' | 'right'; icon: CwExcelToolbarIconName; label: string }[] = [
    { value: 'left', icon: 'alignLeft', label: texts.toolbarAlignLeft },
    { value: 'center', icon: 'alignCenter', label: texts.toolbarAlignCenter },
    { value: 'right', icon: 'alignRight', label: texts.toolbarAlignRight },
  ]

  /** 已实现的插入项按状态放开，其余保持置灰 */
  function isInsertItemDisabled(key: string, itemDisabled?: boolean) {
    if (state.readonly) return true
    if (key === 'insertCellImg') return !state.canInsertImage
    return itemDisabled === true
  }

  function onInsertItem(key: string) {
    if (key !== 'insertCellImg' || !state.canInsertImage) return
    setInsertOpen(false)
    actions.insertCellImage?.()
  }

  function onBorderSelect(value: string | number) {
    if (value === 'all' && !state.hasBorder) actions.toggleBorder()
    else if (value === 'clear' && state.hasBorder) actions.toggleBorder()
  }

  function onMarkClick(key: 'bold' | 'italic' | 'underline' | 'strike') {
    if (key === 'bold') actions.toggleBold()
    else if (key === 'italic') actions.toggleItalic()
    else if (key === 'underline') actions.toggleUnderline()
    else actions.toggleStrike()
  }

  function applyFontColor(color: string | null) {
    setFontColorOpen(false)
    actions.setColor(color)
  }

  function applyFillColor(color: string | null) {
    setFillColorOpen(false)
    actions.setFill(color)
  }

  /** 点工具栏不抢走网格焦点，保持选区与后续键盘输入 */
  function onToolbarMouseDown(event: ReactMouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement | null
    if (target?.closest('input, textarea, select, [contenteditable="true"]')) return
    event.preventDefault()
  }

  return (
    <div
      className={excelToolbarBase.root}
      role="toolbar"
      aria-label={texts.toolbar}
      onMouseDown={onToolbarMouseDown}
    >
      <div className={excelToolbarBase.bar}>
        {/* 菜单 / 插入（大按钮 32×48） */}
        <div className={excelToolbarBase.group}>
          <button
            type="button"
            className={excelToolbarBase.bigButton}
            disabled
            title={texts.toolbarMenu}
            aria-label={texts.toolbarMenu}
          >
            <ToolbarIcon name="menu" large />
            <span className={excelToolbarBase.bigButtonLabel}>{texts.toolbarMenu}</span>
          </button>
          <CwPopup
            modelValue={insertOpen}
            placement="bottom-start"
            trigger="manual"
            plugins={insertPopupPlugins}
            popupClass={excelToolbarBase.insertMenuPopup}
            triggerClass="inline-flex"
            closeOnClickOutside
            onUpdateModelValue={setInsertOpen}
            triggerSlot={
              <button
                type="button"
                className={excelToolbarBase.bigButton}
                disabled={state.readonly}
                aria-label={texts.toolbarInsert}
                title={texts.toolbarInsert}
                aria-haspopup="menu"
                aria-expanded={insertOpen ? 'true' : 'false'}
                onClick={() => setInsertOpen((open) => !open)}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') setInsertOpen(false)
                }}
              >
                <ToolbarIcon name="insert" large />
                <span className={excelToolbarBase.bigButtonLabel}>{texts.toolbarInsert}</span>
              </button>
            }
          >
            <div
              role="menu"
              className={excelToolbarBase.insertMenu}
              tabIndex={-1}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setInsertOpen(false)
              }}
            >
              {CW_EXCEL_INSERT_MENU_GROUPS.map((group, groupIndex) => (
                <Fragment key={groupIndex}>
                  {groupIndex > 0 ? (
                    <div
                      role="separator"
                      aria-hidden="true"
                      className={excelToolbarBase.insertMenuSeparator}
                    />
                  ) : null}
                  {group.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      role="menuitem"
                      data-excel-insert-item={item.key}
                      disabled={isInsertItemDisabled(item.key, item.disabled)}
                      className={excelToolbarBase.insertMenuItem}
                      onClick={() => onInsertItem(item.key)}
                    >
                      <span className={excelToolbarBase.insertMenuIcon} aria-hidden="true">
                        <InsertMenuIcon name={item.icon} />
                      </span>
                      <span className={excelToolbarBase.insertMenuLabel}>{texts[item.textKey]}</span>
                      {item.shortcut ? (
                        <span className={excelToolbarBase.insertMenuShortcut} aria-hidden="true">
                          {item.shortcut.map((key) => (
                            <kbd key={key} className={excelToolbarBase.insertMenuKbd}>
                              {key}
                            </kbd>
                          ))}
                        </span>
                      ) : item.submenu ? (
                        <span className={excelToolbarBase.insertMenuSubmenuArrow} aria-hidden="true">
                          <InsertMenuIcon name="submenuArrow" />
                        </span>
                      ) : null}
                    </button>
                  ))}
                </Fragment>
              ))}
            </div>
          </CwPopup>
        </div>

        <span className={excelToolbarBase.divider} aria-hidden="true" />

        {/* 行1：撤销 / 重做；行2：格式刷 / 清除格式 */}
        <div className={excelToolbarBase.group}>
          <div className={excelToolbarBase.rows}>
            <div className={excelToolbarBase.row}>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled={state.readonly || !state.canUndo}
                title={texts.undo}
                aria-label={texts.undo}
                onClick={() => actions.undo()}
              >
                <ToolbarIcon name="undo" />
              </button>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled={state.readonly || !state.canRedo}
                title={texts.redo}
                aria-label={texts.redo}
                onClick={() => actions.redo()}
              >
                <ToolbarIcon name="redo" />
              </button>
            </div>
            <div className={excelToolbarBase.row}>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled
                title={texts.toolbarBrush}
                aria-label={texts.toolbarBrush}
              >
                <ToolbarIcon name="brush" />
              </button>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled={state.readonly}
                title={texts.toolbarClearFormat}
                aria-label={texts.toolbarClearFormat}
                onClick={() => actions.clearFormat()}
              >
                <ToolbarIcon name="eraser" />
              </button>
            </div>
          </div>
        </div>

        <span className={excelToolbarBase.divider} aria-hidden="true" />

        {/* 行1：字体(106) / 字号(48) / 字体色(34)；行2：B I U S / 边框(34) / 填充(34) */}
        <div className={excelToolbarBase.group}>
          <div className={excelToolbarBase.rows}>
            <div className={excelToolbarBase.row}>
              <div className="w-[6.625rem]">
                <button
                  type="button"
                  className={`${excelToolbarBase.selectTrigger} w-[6.625rem]`}
                  disabled
                  title={texts.toolbarFontFamilyTitle}
                  aria-label={texts.toolbarFontFamilyTitle}
                >
                  <span className={`${excelToolbarBase.selectLabel} ${excelToolbarBase.buttonLabel}`}>{texts.toolbarFontFamily}</span>
                  <ToolbarArrow />
                </button>
              </div>
              <div className="w-12">
                <CwDropdown
                  items={fontSizeItems}
                  size="small"
                  onSelect={(value) => actions.setFontSize(Number(value))}
                  triggerSlot={(scope) => (
                    <button
                      type="button"
                      className={`${excelToolbarBase.selectTrigger} w-12`}
                      disabled={state.readonly}
                      aria-label={texts.toolbarFontSize}
                      title={texts.toolbarFontSize}
                      onClick={scope.toggle}
                    >
                      <span className={`${excelToolbarBase.selectLabel} tabular-nums`}>{state.fontSize}</span>
                      <ToolbarArrow />
                    </button>
                  )}
                />
              </div>

              <div className="relative flex h-6 items-center">
                <button
                  type="button"
                  className={[excelToolbarBase.colorButton, fontColorOpen ? excelToolbarBase.buttonActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  disabled={state.readonly}
                  title={texts.toolbarFontColor}
                  aria-label={texts.toolbarFontColor}
                  aria-expanded={fontColorOpen}
                  onClick={() => setFontColorOpen((open) => !open)}
                >
                  <span className={excelToolbarBase.colorSwatch}>
                    <ToolbarIcon name="fontColor" />
                    <span
                      className={excelToolbarBase.colorBar}
                      style={{ backgroundColor: state.color || 'var(--cw-excel-text)' }}
                      aria-hidden="true"
                    />
                  </span>
                  <ToolbarArrow />
                </button>
                {fontColorOpen ? (
                  <>
                    <div className="fixed inset-0 z-[var(--z-index-sticky)]" onClick={() => setFontColorOpen(false)} />
                    <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
                      <CwExcelColorPalette
                        colors={EXCEL_TEXT_COLORS}
                        value={state.color}
                        defaultLabel={texts.toolbarDefaultColor}
                        defaultSwatch="var(--cw-excel-text)"
                        onSelect={applyFontColor}
                      />
                    </div>
                  </>
                ) : null}
              </div>
            </div>

            <div className={excelToolbarBase.row}>
              {markButtons.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={[excelToolbarBase.button, item.active ? excelToolbarBase.buttonActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  disabled={state.readonly}
                  title={item.label}
                  aria-label={item.label}
                  aria-pressed={item.active}
                  onClick={() => onMarkClick(item.key)}
                >
                  <ToolbarIcon name={item.icon} />
                </button>
              ))}

              <CwDropdown
                items={borderItems}
                size="small"
                onSelect={onBorderSelect}
                triggerSlot={(scope) => (
                  <button
                    type="button"
                    className={[excelToolbarBase.colorButton, state.hasBorder ? excelToolbarBase.buttonActive : '']
                      .filter(Boolean)
                      .join(' ')}
                    disabled={state.readonly}
                    title={texts.toolbarBorders}
                    aria-label={texts.toolbarBorders}
                    onClick={scope.toggle}
                  >
                    <ToolbarIcon name="border" />
                    <ToolbarArrow />
                  </button>
                )}
              />

              <div className="relative flex h-6 items-center">
                <button
                  type="button"
                  className={[excelToolbarBase.colorButton, fillColorOpen ? excelToolbarBase.buttonActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  disabled={state.readonly}
                  title={texts.toolbarFillColor}
                  aria-label={texts.toolbarFillColor}
                  aria-expanded={fillColorOpen}
                  onClick={() => setFillColorOpen((open) => !open)}
                >
                  <span className={excelToolbarBase.colorSwatch}>
                    <ToolbarIcon name="fill" />
                    <span
                      className={excelToolbarBase.colorBar}
                      style={{ backgroundColor: state.fill || 'transparent' }}
                      aria-hidden="true"
                    />
                  </span>
                  <ToolbarArrow />
                </button>
                {fillColorOpen ? (
                  <>
                    <div className="fixed inset-0 z-[var(--z-index-sticky)]" onClick={() => setFillColorOpen(false)} />
                    <div className="absolute left-0 top-full z-[var(--z-index-float)] mt-1">
                      <CwExcelColorPalette
                        colors={EXCEL_FILL_COLORS}
                        value={state.fill}
                        defaultLabel={texts.toolbarNoFill}
                        onSelect={applyFillColor}
                      />
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <span className={excelToolbarBase.divider} aria-hidden="true" />

        {/* 行1：垂直对齐 ×3 + 增加缩进；行2：水平对齐 ×3 + 减少缩进 */}
        <div className={excelToolbarBase.group}>
          <div className={excelToolbarBase.rows}>
            <div className={excelToolbarBase.row}>
              {verticalButtons.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={excelToolbarBase.button}
                  disabled
                  title={item.label}
                  aria-label={item.label}
                >
                  <ToolbarIcon name={item.icon} />
                </button>
              ))}
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled
                title={texts.toolbarIndentIncrease}
                aria-label={texts.toolbarIndentIncrease}
              >
                <ToolbarIcon name="indentIncrease" />
              </button>
            </div>

            <div className={excelToolbarBase.row}>
              {alignButtons.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className={[excelToolbarBase.button, state.align === item.value ? excelToolbarBase.buttonActive : '']
                    .filter(Boolean)
                    .join(' ')}
                  disabled={state.readonly}
                  title={item.label}
                  aria-label={item.label}
                  aria-pressed={state.align === item.value}
                  onClick={() => actions.setAlign(item.value)}
                >
                  <ToolbarIcon name={item.icon} />
                </button>
              ))}
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled
                title={texts.toolbarIndentDecrease}
                aria-label={texts.toolbarIndentDecrease}
              >
                <ToolbarIcon name="indentDecrease" />
              </button>
            </div>
          </div>
        </div>

        <span className={excelToolbarBase.divider} aria-hidden="true" />

        {/* 行1：溢出(102)；行2：合并单元格(102) */}
        <div className={excelToolbarBase.group}>
          <div className={excelToolbarBase.rows}>
            <div className={excelToolbarBase.row}>
              <div className="w-[6.375rem]">
                <button
                  type="button"
                  className={`${excelToolbarBase.selectTrigger} w-[6.375rem]`}
                  disabled
                  title={texts.toolbarOverflow}
                  aria-label={texts.toolbarOverflow}
                >
                  <span className={excelToolbarBase.selectValue}>
                    <ToolbarIcon name="wrap" />
                    <span className={`${excelToolbarBase.selectLabel} ${excelToolbarBase.buttonLabel}`}>
                      {texts.toolbarOverflow}
                    </span>
                  </span>
                  <ToolbarArrow />
                </button>
              </div>
            </div>
            <div className={excelToolbarBase.row}>
              <button
                type="button"
                className={`${excelToolbarBase.buttonWide} w-[6.375rem]`}
                disabled={state.readonly || !state.canMerge}
                title={state.merged ? texts.toolbarUnmergeCells : texts.toolbarMergeCells}
                aria-label={state.merged ? texts.toolbarUnmergeCells : texts.toolbarMergeCells}
                aria-pressed={state.merged ? true : undefined}
                onClick={() => actions.toggleMerge?.()}
              >
                <span className={excelToolbarBase.buttonLabelGroup}>
                  <ToolbarIcon name="merge" />
                  <span className={`${excelToolbarBase.selectLabel} ${excelToolbarBase.buttonLabel}`}>
                    {state.merged ? texts.toolbarUnmergeCells : texts.toolbarMergeCells}
                  </span>
                </span>
                <ToolbarArrow />
              </button>
            </div>
          </div>
        </div>

        <span className={excelToolbarBase.divider} aria-hidden="true" />

        {/* 行1：常规(120)；行2：货币 / 百分比 / 增减小数位 */}
        <div className={excelToolbarBase.group}>
          <div className={excelToolbarBase.rows}>
            <div className={excelToolbarBase.row}>
              <div className="w-[7.5rem]">
                <button
                  type="button"
                  className={`${excelToolbarBase.selectTrigger} w-[7.5rem]`}
                  disabled
                  title={texts.toolbarNumberFormat}
                  aria-label={texts.toolbarNumberFormat}
                >
                  <span className={`${excelToolbarBase.selectLabel} ${excelToolbarBase.buttonLabel}`}>
                    {texts.toolbarNumberFormat}
                  </span>
                  <ToolbarArrow />
                </button>
              </div>
            </div>
            <div className={excelToolbarBase.row}>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled
                title={texts.toolbarCurrency}
                aria-label={texts.toolbarCurrency}
              >
                <ToolbarIcon name="currency" />
              </button>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled
                title={texts.toolbarPercent}
                aria-label={texts.toolbarPercent}
              >
                <ToolbarIcon name="percent" />
              </button>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled
                title={texts.toolbarDecimalIncrease}
                aria-label={texts.toolbarDecimalIncrease}
              >
                <ToolbarIcon name="decimalIncrease" />
              </button>
              <button
                type="button"
                className={excelToolbarBase.button}
                disabled
                title={texts.toolbarDecimalDecrease}
                aria-label={texts.toolbarDecimalDecrease}
              >
                <ToolbarIcon name="decimalDecrease" />
              </button>
            </div>
          </div>
        </div>

        <span className={excelToolbarBase.divider} aria-hidden="true" />

        {/* 条件格式 / 重复项 / 筛选 / 更多 */}
        <div className={excelToolbarBase.group}>
          <button
            type="button"
            className={excelToolbarBase.bigButton}
            disabled
            title={texts.toolbarConditionalFormatting}
            aria-label={texts.toolbarConditionalFormatting}
          >
            <ToolbarIcon name="conditional" large />
            <span className={excelToolbarBase.bigButtonLabel}>{texts.toolbarConditionalFormatting}</span>
          </button>
          <button
            type="button"
            className={excelToolbarBase.bigButton}
            disabled
            title={texts.toolbarDuplicate}
            aria-label={texts.toolbarDuplicate}
          >
            <ToolbarIcon name="duplicate" large />
            <span className={excelToolbarBase.bigButtonLabel}>{texts.toolbarDuplicate}</span>
          </button>
          <button
            type="button"
            className={excelToolbarBase.bigButton}
            disabled
            title={texts.toolbarFilter}
            aria-label={texts.toolbarFilter}
          >
            <ToolbarIcon name="filter" large />
            <span className={excelToolbarBase.bigButtonLabel}>{texts.toolbarFilter}</span>
          </button>
          <button
            type="button"
            className={excelToolbarBase.bigButton}
            disabled
            title={texts.toolbarMore}
            aria-label={texts.toolbarMore}
          >
            <ToolbarIcon name="more" large />
            <span className={excelToolbarBase.bigButtonLabel}>{texts.toolbarMore}</span>
          </button>
        </div>

        <span className={excelToolbarBase.divider} aria-hidden="true" />

        {/* 评论 */}
        <div className={excelToolbarBase.group}>
          <button
            type="button"
            className={excelToolbarBase.bigButton}
            disabled
            title={texts.toolbarComment}
            aria-label={texts.toolbarComment}
          >
            <ToolbarIcon name="comment" large />
            <span className={excelToolbarBase.bigButtonLabel}>{texts.toolbarComment}</span>
          </button>
        </div>

        <div className={excelToolbarBase.grow} />

        {/* 模式切换（右端 28px 图标按钮） */}
        <button
          type="button"
          className={`${excelToolbarBase.button} h-7 w-7 self-center`}
          disabled
          title={texts.toolbarModeSwitch}
          aria-label={texts.toolbarModeSwitch}
        >
          <ToolbarIcon name="modeSwitch" />
        </button>
      </div>
    </div>
  )
}

export default CwExcelToolbar
