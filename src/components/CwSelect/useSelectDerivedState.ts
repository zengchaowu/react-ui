import { useMemo } from 'react'
import { resolveSelectAllState } from '@zengchaowu/shared/functions/ui/selectMultipleTags'
import type { CwSelectOption, CwSelectValue } from './types'
import type { selectBase } from './styles'

/** `useSelectDerivedState` 的注入项 */
export interface UseSelectDerivedStateDeps {
  options: CwSelectOption[]
  modelValue: CwSelectValue | CwSelectValue[] | null
  multiple: boolean
  clearable: boolean
  disabled: boolean
  readonly: boolean
  styles: typeof selectBase
  popupVisible: boolean
  triggerFocused: boolean
  triggerHovered: boolean
  hasKeyboardInteracted: boolean
  selectedIndex: number
  optionSizeClass: string | undefined
}

/**
 * CwSelect 的派生状态：显示值、选中集合、全选态、清除按钮与选项类名。
 *
 * 全部是纯派生（`useMemo`），不持有可变状态。
 */
export function useSelectDerivedState(deps: UseSelectDerivedStateDeps) {
  const {
    options,
    modelValue,
    multiple,
    clearable,
    disabled,
    readonly,
    styles,
    popupVisible,
    triggerFocused,
    triggerHovered,
    hasKeyboardInteracted,
    selectedIndex,
    optionSizeClass,
  } = deps

  const displayValue = useMemo(() => {
    if (multiple) return ''
    // null / undefined 才是未选择。空字符串可以是合法选项（例如「所有类型」）。
    if (modelValue === null || modelValue === undefined) return ''
    if (Array.isArray(modelValue)) return ''
    const option = options.find((opt) => opt.value === modelValue)
    return option?.label || ''
  }, [multiple, modelValue, options])

  /** 单选模式下当前选中的选项（供 renderValue 使用） */
  const selectedOption = useMemo(() => {
    if (multiple) return undefined
    if (modelValue === null || modelValue === undefined) return undefined
    if (Array.isArray(modelValue)) return undefined
    return options.find((opt) => opt.value === modelValue)
  }, [multiple, modelValue, options])

  const selectedValues = useMemo<CwSelectValue[]>(() => {
    if (!multiple) return []
    return Array.isArray(modelValue) ? modelValue : []
  }, [multiple, modelValue])

  const enabledOptionValues = useMemo(
    () => options.filter((opt) => !opt.disabled).map((opt) => String(opt.value)),
    [options],
  )

  const selectAllState = useMemo(
    () => resolveSelectAllState(enabledOptionValues, selectedValues.map(String)),
    [enabledOptionValues, selectedValues],
  )

  const isOptionSelected = useMemo(
    () => (option: CwSelectOption) =>
      multiple ? selectedValues.includes(option.value) : option.value === modelValue,
    [multiple, selectedValues, modelValue],
  )

  // 判断是否显示清除按钮（触发器聚焦 / 悬停 / 下拉展开时显示）
  const showClearButton = useMemo(() => {
    if (!clearable || disabled || readonly) return false
    const hasValue = multiple
      ? selectedValues.length > 0
      : modelValue !== null && modelValue !== undefined && modelValue !== ''
    if (!hasValue) return false
    return triggerFocused || triggerHovered || popupVisible
  }, [
    clearable,
    disabled,
    readonly,
    multiple,
    selectedValues.length,
    modelValue,
    triggerFocused,
    triggerHovered,
    popupVisible,
  ])

  const optionClassList = useMemo(
    () => (option: CwSelectOption, index: number) => {
      const optionDisabled = !!option.disabled
      const selected = !optionDisabled && isOptionSelected(option)
      const focused = hasKeyboardInteracted && index === selectedIndex && !optionDisabled
      const focusClass = focused
        ? selected
          ? styles.optionFocusOnSelected
          : styles.optionFocus
        : ''
      return [
        styles.option,
        optionSizeClass,
        optionDisabled
          ? styles.optionDisabled
          : selected && !focused
            ? styles.optionSelected
            : styles.optionNormal,
        // 未选中才挂 hover:6%，选中用 optionSelected 自带 hover:16%
        !optionDisabled && !selected && !focused ? styles.optionHover : '',
        focusClass,
      ]
        .filter(Boolean)
        .join(' ')
    },
    [hasKeyboardInteracted, isOptionSelected, selectedIndex, styles, optionSizeClass],
  )

  return {
    displayValue,
    selectedOption,
    selectedValues,
    isSelectAll: selectAllState.all,
    selectAllCheckboxValue: selectAllState.checkbox,
    isOptionSelected,
    showClearButton,
    optionClassList,
  }
}