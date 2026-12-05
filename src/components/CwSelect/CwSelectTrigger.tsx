import type { FocusEvent, ReactNode, Ref } from 'react'
import { CwInput } from '../CwInput/CwInput'
import { CwTag } from '../CwTag/CwTag'
import { CW_TEXT_OPTICAL_CENTER_INPUT_CLASS } from '@zengchaowu/ui-shared/functions/ui/textOpticalCenterStyles'
import type { CwSelectOption, CwSelectProps, CwSelectTexts, CwSelectValue } from './types'
import { selectTagsBase } from './selectTagsStyles'

/** 多选标签项 */
export interface CwSelectTagItem {
  label: string
  value: CwSelectValue
}

/** 触发器展示态（父级计算后整体传入） */
export interface CwSelectTriggerState {
  multiple: boolean
  disabled: boolean
  readonly: boolean
  placeholder: string | undefined
  size: CwSelectProps['size']
  align: CwSelectProps['align']
  inputAppearance: CwSelectProps['inputAppearance']
  componentId: string
  popupVisible: boolean
  selectedIndex: number
  /** 单选展示值 */
  displayValue: string
  /** 单选当前选项（renderValue 用） */
  selectedOption: CwSelectOption | undefined
  renderValue: CwSelectProps['renderValue']
  iconSlot: ReactNode | undefined
  /** 清除按钮 + 下拉箭头 */
  suffix: ReactNode
  texts: CwSelectTexts
  styles: { suffix: string }
  /* -------------------------------- 多选 -------------------------------- */
  tagsProps: NonNullable<CwSelectProps['tagsProps']>
  tagsTexts: { selectAll: string; more: string; placeholder: string; label: string }
  isFocusVisible: boolean
  showCollapsedSelectAll: boolean
  visibleTags: CwSelectTagItem[]
  showMoreTag: boolean
  displayMoreText: string
  wrapperSizeClass: string
  placeholderSizeClass: string
  effectiveTagSize: 'small' | 'medium' | 'large'
  tagClosable: boolean
  tagsWrapperRef: Ref<HTMLDivElement>
  tagsContainerRef: Ref<HTMLDivElement>
}

/** 触发器回调 */
export interface CwSelectTriggerActions {
  onTriggerClick: () => void
  onTriggerHoverChange: (hovered: boolean) => void
  onTagsWrapperFocus: (event: FocusEvent<HTMLDivElement>) => void
  onTagsWrapperBlur: (event: FocusEvent<HTMLDivElement>) => void
  onSelectAllClose: () => void
  onTagClose: (tag: CwSelectTagItem, event: MouseEvent) => void
  onTagClick: (tag: CwSelectTagItem, event: MouseEvent) => void
  onMoreClick: (event: MouseEvent) => void
  onInputFocus: (event: globalThis.FocusEvent) => void
  onInputBlur: (event: globalThis.FocusEvent) => void
}

/**
 * CwSelect 触发器：多选渲染标签组（含「+N」折叠与全选折叠），单选复用 CwInput。
 *
 * 纯展示 + 事件转发，状态与回调由父级聚合。
 */
export default function CwSelectTrigger({
  state,
  actions,
}: {
  state: CwSelectTriggerState
  actions: CwSelectTriggerActions
}) {
  const {
    multiple,
    disabled,
    readonly,
    placeholder,
    size,
    align,
    inputAppearance,
    componentId,
    popupVisible,
    selectedIndex,
    displayValue,
    selectedOption,
    renderValue,
    iconSlot,
    suffix,
    texts,
    styles,
    tagsProps,
    tagsTexts,
    isFocusVisible,
    showCollapsedSelectAll,
    visibleTags,
    showMoreTag,
    displayMoreText,
    wrapperSizeClass,
    placeholderSizeClass,
    effectiveTagSize,
    tagClosable,
    tagsWrapperRef,
    tagsContainerRef,
  } = state

  return (
    <div
      onClick={actions.onTriggerClick}
      onMouseEnter={() => actions.onTriggerHoverChange(true)}
      onMouseLeave={() => actions.onTriggerHoverChange(false)}
      role="combobox"
      aria-expanded={popupVisible}
      aria-haspopup={true}
      aria-disabled={disabled ? 'true' : 'false'}
      aria-readonly={readonly ? 'true' : 'false'}
      aria-controls={`${componentId}-listbox`}
      aria-activedescendant={
        popupVisible && selectedIndex >= 0
          ? `${componentId}-option-${selectedIndex}`
          : undefined
      }
    >
      {multiple ? (
        <div
          className={[
            'cw-select-tags w-full',
            disabled ? 'cursor-not-allowed' : readonly ? 'cursor-default' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <div
            ref={tagsWrapperRef}
            className={[
              selectTagsBase.tagsWrapper,
              wrapperSizeClass,
              disabled
                ? selectTagsBase.tagsWrapperDisabled
                : readonly
                  ? selectTagsBase.tagsWrapperReadonly
                  : selectTagsBase.tagsWrapperNormal,
              isFocusVisible && !disabled ? selectTagsBase.tagsWrapperFocus : '',
            ]
              .filter(Boolean)
              .join(' ')}
            tabIndex={disabled ? undefined : 0}
            role="button"
            aria-disabled={disabled ? 'true' : 'false'}
            onFocus={actions.onTagsWrapperFocus}
            onBlur={actions.onTagsWrapperBlur}
          >
            <div ref={tagsContainerRef} className={selectTagsBase.tagsContainer}>
              {showCollapsedSelectAll ? (
                <CwTag
                  content={tagsProps.selectAllText ?? tagsTexts.selectAll}
                  closable={tagClosable}
                  disabled={disabled}
                  readonly={readonly}
                  type={tagsProps.tagType ?? 'default'}
                  size={effectiveTagSize}
                  className={selectTagsBase.tagItem}
                  onClose={actions.onSelectAllClose}
                />
              ) : visibleTags.length > 0 ? (
                <>
                  {visibleTags.map((tag) => (
                    <CwTag
                      key={String(tag.value)}
                      data-cw-select-tag="true"
                      content={tag.label}
                      closable={tagClosable}
                      disabled={disabled}
                      readonly={readonly}
                      type={tagsProps.tagType ?? 'default'}
                      size={effectiveTagSize}
                      className={[selectTagsBase.tagItem, 'tag-item']
                        .filter(Boolean)
                        .join(' ')}
                      onClose={(event) => actions.onTagClose(tag, event)}
                      onClick={(event) => actions.onTagClick(tag, event)}
                    />
                  ))}
                  {showMoreTag ? (
                    <CwTag
                      content={displayMoreText}
                      closable={false}
                      disabled={disabled}
                      readonly={readonly}
                      type={tagsProps.tagType ?? 'default'}
                      size={effectiveTagSize}
                      className={[selectTagsBase.tagItem, selectTagsBase.moreTag]
                        .filter(Boolean)
                        .join(' ')}
                      onClick={(event: MouseEvent) => actions.onMoreClick(event)}
                    />
                  ) : null}
                </>
              ) : (
                <div
                  className={[
                    selectTagsBase.placeholder,
                    placeholderSizeClass,
                    disabled ? selectTagsBase.placeholderDisabled : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {placeholder ?? texts.placeholder}
                </div>
              )}
            </div>
            {suffix}
          </div>
        </div>
      ) : (
        <CwInput
          value={displayValue}
          placeholder={placeholder ?? texts.placeholder}
          disabled={disabled}
          readonly={true}
          clearable={false}
          size={size}
          appearance={inputAppearance}
          align={align}
          texts={texts.inputTexts}
          className={CW_TEXT_OPTICAL_CENTER_INPUT_CLASS}
          iconSlot={iconSlot}
          suffixSlot={suffix}
          displaySlot={
            renderValue
              ? selectedOption
                ? renderValue({ option: selectedOption, label: displayValue })
                : (
                    <span className="text-[var(--text-color-placeholder)]">
                      {placeholder ?? texts.placeholder}
                    </span>
                  )
              : undefined
          }
          onFocus={actions.onInputFocus}
          onBlur={actions.onInputBlur}
        />
      )}
    </div>
  )
}