import type { CSSProperties } from 'react'
import { CwCheckbox } from '../CwCheckbox/CwCheckbox'
import { CwDiv } from '../CwDiv/CwDiv'
import type { CwSelectOption, CwSelectProps } from './types'
import type { selectBase } from './styles'
import { TRUNCATE_TEXT_CLASS } from './selectTagsStyles'

/** 下拉列表展示态 */
export interface CwSelectDropdownState {
  options: CwSelectOption[]
  multiple: boolean
  disabled: boolean
  readonly: boolean
  size: CwSelectProps['size']
  componentId: string
  selectAllCheckboxValue: boolean | 'indeterminate'
  selectAllOptionSizeClass: string | undefined
  emptySizeClass: string | undefined
  styles: typeof selectBase
  /** 下拉宽度（触发器宽度，plain 至少 120px） */
  width: string
  listInlineStyle: CSSProperties
  /** 空态文案（i18n 由父级注入） */
  emptyText: string | undefined | undefined
  /** 全选行文案（i18n 由父级注入） */
  selectAllLabel: string | undefined
  renderOption: CwSelectProps['renderOption']
  isOptionSelected: (option: CwSelectOption) => boolean
  optionClassList: (option: CwSelectOption, index: number) => string
}

/** 下拉列表回调 */
export interface CwSelectDropdownActions {
  onSelectAllToggle: () => void
  onOptionClick: (option: CwSelectOption) => void
}

/**
 * CwSelect 下拉层：全选行 + 选项列表（可自定义 option 渲染）+ 空态。
 */
export default function CwSelectDropdown({
  state,
  actions,
}: {
  state: CwSelectDropdownState
  actions: CwSelectDropdownActions
}) {
  const {
    options,
    multiple,
    disabled,
    readonly,
    size,
    componentId,
    selectAllCheckboxValue,
    selectAllOptionSizeClass,
    emptySizeClass,
    styles,
    width,
    listInlineStyle,
    emptyText,
    selectAllLabel,
    renderOption,
    isOptionSelected,
    optionClassList,
  } = state

  return (
    <div className={styles.dropdown} style={{ width }} onWheel={(event) => event.stopPropagation()}>
      <CwDiv
        id={`${componentId}-listbox`}
        role="listbox"
        className={styles.list}
        contentClass={styles.listContent}
        style={listInlineStyle}
      >
        {options.length > 0 ? (
          <>
            {/* 多选模式：全选 Checkbox */}
            {multiple ? (
              <div
                className={[
                  styles.option,
                  selectAllOptionSizeClass,
                  styles.selectAllOption || '',
                  styles.optionNormal,
                ]
                  .filter(Boolean)
                  .join(' ')}
                role="option"
                onClick={(event) => {
                  event.stopPropagation()
                  actions.onSelectAllToggle()
                }}
              >
                <CwCheckbox
                  value={selectAllCheckboxValue}
                  disabled={disabled}
                  readonly={readonly}
                  size={size}
                  appearance="block"
                >
                  {selectAllLabel}
                </CwCheckbox>
              </div>
            ) : null}
            {options.map((option, index) => (
              <div
                key={String(option.value)}
                id={`${componentId}-option-${index}`}
                role="option"
                className={optionClassList(option, index)}
                aria-selected={isOptionSelected(option) ? 'true' : 'false'}
                aria-disabled={option.disabled ? 'true' : 'false'}
                onClick={() => actions.onOptionClick(option)}
              >
                {/* 自定义选项内容（富文本 / 多行等），未提供时回退为纯文本 */}
                {renderOption ? (
                  <div className="block w-full min-w-0">
                    {renderOption({
                      option,
                      index,
                      selected: isOptionSelected(option),
                      disabled: !!option.disabled,
                    })}
                  </div>
                ) : (
                  <span className={TRUNCATE_TEXT_CLASS}>{option.label}</span>
                )}
              </div>
            ))}
          </>
        ) : (
          <div className={[styles.empty, emptySizeClass].filter(Boolean).join(' ')}>
            {emptyText}
          </div>
        )}
      </CwDiv>
    </div>
  )
}