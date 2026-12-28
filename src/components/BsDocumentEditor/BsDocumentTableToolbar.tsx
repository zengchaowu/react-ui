import { useState } from 'react'
import type {
  BsDocumentTableToolbarActions,
  BsDocumentTableToolbarState,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import { CW_GLASS_FROSTED_MENU_CHROME_CLASS } from '@zengchaowu/ui-shared/components/CwContextMenu/styles'
import { CwDropdown } from '../CwDropdown/CwDropdown'
import { CwIcon } from '../CwIcon/CwIcon'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

const buttonClass =
  'flex h-7 shrink-0 cursor-pointer items-center gap-1.5 rounded border-0 bg-transparent px-2 text-xs whitespace-nowrap text-[var(--text-color-primary)] transition-colors hover:bg-[var(--bg-color-component-hover)]'
const dividerClass = 'mx-1 h-4 w-px shrink-0 bg-[var(--border-color)]'

export interface BsDocumentTableToolbarProps {
  state: BsDocumentTableToolbarState
  actions: BsDocumentTableToolbarActions
}

/** 表格操作条：撑满宽度 / 均分列宽 / 表头开关 / 删除表格 */
export function BsDocumentTableToolbar({ state, actions }: BsDocumentTableToolbarProps) {
  const t = useCommonDocEditorText()
  const [menuOpen, setMenuOpen] = useState(false)
  const headerItems = [
    { value: 'row', label: t('commonDocEditor.tableHeaderRow'), selected: state.headerRow },
    { value: 'column', label: t('commonDocEditor.tableHeaderColumn'), selected: state.headerColumn },
  ]

  return (
    <div
      className={`${CW_GLASS_FROSTED_MENU_CHROME_CLASS} absolute -top-14 left-1/2 z-[var(--z-index-float)] flex w-auto -translate-x-1/2 items-center p-1 text-xs ![box-shadow:var(--shadow-2)] transition-opacity ${state.focused || menuOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
      data-selectionbar-target="table"
      data-selection-bar="true"
      contentEditable={false}
      role="toolbar"
      aria-label={t('commonDocEditor.tableActions')}
      onPointerDown={(event) => {
        event.stopPropagation()
        event.preventDefault()
      }}
      onMouseDown={(event) => event.preventDefault()}
    >
      <button type="button" tabIndex={-1} className={buttonClass} onClick={() => actions.fitWidth()}>
        <svg width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">
          <path fill="currentColor" d="M2 1.35h12a.65.65 0 1 1 0 1.3H2a.65.65 0 1 1 0-1.3Zm2.763 5.296a.645.645 0 1 0-.909-.91L1.59 8l2.264 2.264a.645.645 0 1 0 .91-.91l-.712-.711h3.857a.644.644 0 0 0 .09 0 .64.64 0 0 0 .092 0h3.857l-.712.712a.645.645 0 1 0 .91.909L14.408 8l-2.264-2.263a.645.645 0 1 0-.909.909l.711.711H8.091a.644.644 0 0 0-.091 0 .64.64 0 0 0-.091 0H4.052l.711-.711ZM1.35 14a.65.65 0 0 1 .65-.65h12a.65.65 0 1 1 0 1.3H2a.65.65 0 0 1-.65-.65Z" />
        </svg>
        <span>{t('commonDocEditor.tableFitWidth')}</span>
      </button>
      <span className={dividerClass} aria-hidden="true" />

      <CwDropdown
        open={menuOpen}
        onOpenChange={setMenuOpen}
        items={headerItems}
        size="small"
        onSelect={(value) => {
          if (value === 'row') actions.toggleHeaderRow()
          if (value === 'column') actions.toggleHeaderColumn()
        }}
        triggerSlot={({ open, toggle, menuId }) => (
          <button
            type="button"
            tabIndex={-1}
            className={buttonClass}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={toggle}
          >
            <svg width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">
              <rect x="1.5" y="1.5" width="13" height="13" rx="1.5" stroke="currentColor" />
              <path d="M1.5 5.5h13M5.5 5.5v9" stroke="currentColor" />
              <path d="M2 2h12v3H2zM2 6h3v8H2z" fill="currentColor" fillOpacity="0.12" />
            </svg>
            <span>{t('commonDocEditor.tableHeaderOptions')}</span>
            <CwIcon
              name="common--dir--arrow-down-line"
              prefix="icon"
              size={0.75}
              className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            />
          </button>
        )}
      />
      <span className={dividerClass} aria-hidden="true" />

      <button type="button" tabIndex={-1} className={buttonClass} onClick={() => actions.evenColumns()}>
        <svg width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">
          <path fill="currentColor" fillRule="evenodd" d="M1 13.75c0 .69.559 1.25 1.25 1.25h11.5c.69 0 1.25-.56 1.25-1.25v-3.5C15 9.56 14.44 9 13.75 9H2.25C1.558 9 1 9.56 1 10.25v3.5Zm12.7-.05H2.3v-3.4h11.4v3.4Zm-.77-8.55-1.39 1.39a.65.65 0 1 0 .919.92l2.96-2.96-2.96-2.96a.65.65 0 1 0-.92.92l1.391 1.39H3.07l1.39-1.39a.65.65 0 0 0-.92-.92L.58 4.5l2.96 2.96a.65.65 0 0 0 .919-.92l-1.39-1.39h9.861Z" clipRule="evenodd" />
        </svg>
        <span>{t('commonDocEditor.tableEvenColumns')}</span>
      </button>
      <span className={dividerClass} aria-hidden="true" />

      <button
        type="button"
        tabIndex={-1}
        className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`}
        disabled={!state.canMerge}
        title={t('commonDocEditor.tableMergeCells')}
        onClick={() => actions.mergeCells()}
      >
        <svg width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" stroke="currentColor" />
          <path d="M8 2.5v11" stroke="currentColor" strokeDasharray="1.5 1.5" />
          <path d="M3.5 8h2M12.5 8h-2M6.4 6.6 8 8l-1.6 1.4M9.6 6.6 8 8l1.6 1.4" stroke="currentColor" strokeLinecap="round" />
        </svg>
        <span>{t('commonDocEditor.tableMergeCells')}</span>
      </button>

      <button
        type="button"
        tabIndex={-1}
        className={`${buttonClass} disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent`}
        disabled={!state.canUnmerge}
        title={t('commonDocEditor.tableUnmergeCells')}
        onClick={() => actions.unmergeCells()}
      >
        <svg width="16" height="16" fill="none" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" stroke="currentColor" />
          <path d="M8 2.5v11" stroke="currentColor" />
          <path d="M5.4 8h-1.9M10.6 8h1.9M6.8 6.6 5.4 8l1.4 1.4M9.2 6.6 10.6 8l-1.4 1.4" stroke="currentColor" strokeLinecap="round" />
        </svg>
        <span>{t('commonDocEditor.tableUnmergeCells')}</span>
      </button>
      <span className={dividerClass} aria-hidden="true" />

      <button
        type="button"
        tabIndex={-1}
        className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded border-0 bg-transparent text-[var(--text-color-secondary)] transition-colors hover:bg-[var(--bg-color-component-hover)] hover:text-[var(--text-color-primary)]"
        aria-label={t('commonDocEditor.tableDelete')}
        title={t('commonDocEditor.tableDelete')}
        onClick={() => actions.deleteTable()}
      >
        <CwIcon name="common--action--trash-line" prefix="icon" size={1} />
      </button>
    </div>
  )
}

export default BsDocumentTableToolbar
