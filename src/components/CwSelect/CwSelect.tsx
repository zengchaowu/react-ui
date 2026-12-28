import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { FocusEvent as ReactFocusEvent, HTMLAttributes, Ref } from 'react'
import { CwPopup } from '../CwPopup'
import { CwIcon } from '../CwIcon/CwIcon'
import { createDimensions } from '@zengchaowu/ui-shared/components/CwPopup/plugins/dimensions'
import { createPosition } from '@zengchaowu/ui-shared/components/CwPopup/plugins/position'
import { createOffset } from '@zengchaowu/ui-shared/components/CwPopup/plugins/offset'
import { createFlip } from '@zengchaowu/ui-shared/components/CwPopup/plugins/flip'
import { createAdaptiveHeight } from '@zengchaowu/ui-shared/components/CwPopup/plugins/adaptive-height'
import { CW_SELECT_LIST_FALLBACK_MAX_HEIGHT } from '@zengchaowu/ui-shared/components/CwSelect/listLayout'
import { cwClearIconSize } from '@zengchaowu/ui-shared/functions/ui/cwClearIconSize'
import { scrollElementIntoCwDivViewport } from '@zengchaowu/ui-shared/components/CwDiv/scrollElementIntoCwDivViewport'
import { toggleMultiSelectValue } from '@zengchaowu/shared/functions/ui/selectMultipleTags'
import { useBrowserFocusVisible } from '../../hooks/useBrowserFocusVisible'
import type { CwSelectOption, CwSelectProps, CwSelectValue } from './types'
import {
  selectBase,
  CW_SELECT_POPUP_SHELL_CLASS,
  CW_SELECT_POPUP_TRIGGER_CLASS,
  CW_SELECT_EMBEDDED_ROOT_CLASS,
  CW_SELECT_EMBEDDED_SUFFIX_CLASS,
  CW_SELECT_EMBEDDED_ARROW_ICON_SIZE,
  CW_SELECT_PLAIN_ROOT_CLASS,
  CW_SELECT_PLAIN_TRIGGER_CLASS,
  CW_SELECT_PLAIN_SUFFIX_CLASS,
  CW_SELECT_PLAIN_ARROW_ICON_SIZE,
} from './styles'
import { useDefaultTexts } from './texts'
import { useCommonFormText } from '../../i18n/domains/commonForm'
import { useSelectKeyboard } from './hooks/useSelectKeyboard'
import { useSelectDerivedState } from './useSelectDerivedState'
import { useSelectTagsCollapse } from './useSelectTagsCollapse'
import CwSelectTrigger from './CwSelectTrigger'
import CwSelectDropdown from './CwSelectDropdown'
import { selectTagsBase } from './selectTagsStyles'

export interface CwSelectComponentProps
  extends CwSelectProps,
    Omit<
      HTMLAttributes<HTMLDivElement>,
      'children' | 'className' | 'onChange' | 'onFocus' | 'onBlur'
    > {}

const popupPlugins = [
  createDimensions(),
  createAdaptiveHeight({ padding: 14, minHeight: 60 }),
  createFlip({ padding: 8 }),
  createPosition(),
  createOffset({ offset: 6 }),
]

const PLAIN_DROPDOWN_MIN_PX = 120

interface CwSelectTagItem {
  label: string
  value: CwSelectValue
}

/**
 * 下拉选择（React 版）。
 *
 * 父级只保留编排：popup 开关、键盘交互、值变更与折叠测量；
 * 派生态在 `useSelectDerivedState`，标签折叠在 `useSelectTagsCollapse`，
 * 触发器与下拉层分别是 `CwSelectTrigger` / `CwSelectDropdown`。
 */
export function CwSelect({
  options = [],
  value,
  multiple = false,
  placeholder,
  disabled = false,
  readonly = false,
  clearable = false,
  selectAll,
  size = 'medium',
  inputAppearance,
  align = 'left',
  tagsProps: tagsPropsProp,
  popupClass,
  popupTriggerClass,
  popupPlacement: popupPlacementProp,
  texts: textsProp,
  onChange,
  onSelectAllChange,
  onClear,
  onFocus,
  onBlur,
  onTagClick,
  onTagClose,
  onMoreClick,
  iconSlot,
  renderOption,
  renderValue,
  className,
  ...rest
}: CwSelectComponentProps) {
  const componentIdRef = useRef('')
  if (!componentIdRef.current) {
    componentIdRef.current = `cw-select-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 11)}`
  }
  const componentId = componentIdRef.current

  const modelValue = value ?? null
  const tagsProps = tagsPropsProp ?? {}

  const isPlainAppearance = inputAppearance === 'plain'

  /** plain / 右对齐：弹层右缘贴齐触发器右缘（CellForm） */
  const popupPlacement = popupPlacementProp ?? (isPlainAppearance
    ? 'bottom-end'
    : align === 'right'
      ? 'bottom-end'
      : align === 'left'
        ? 'bottom-start'
        : 'bottom')

  const styles = useMemo(() => {
    if (isPlainAppearance) {
      return {
        ...selectBase,
        root: CW_SELECT_PLAIN_ROOT_CLASS,
        suffix: CW_SELECT_PLAIN_SUFFIX_CLASS,
      }
    }
    if (inputAppearance === 'embedded') {
      return {
        ...selectBase,
        root: CW_SELECT_EMBEDDED_ROOT_CLASS,
        suffix: CW_SELECT_EMBEDDED_SUFFIX_CLASS,
      }
    }
    return selectBase
  }, [isPlainAppearance, inputAppearance])

  const selectPopupShellClass = popupClass ?? CW_SELECT_POPUP_SHELL_CLASS
  const selectPopupTriggerClass = popupTriggerClass
    ? popupTriggerClass
    : isPlainAppearance
      ? CW_SELECT_PLAIN_TRIGGER_CLASS
      : CW_SELECT_POPUP_TRIGGER_CLASS

  const defaultTexts = useDefaultTexts()
  const t = useCommonFormText()
  const texts = useMemo(
    () => ({ ...defaultTexts, ...(textsProp ?? {}) }),
    [defaultTexts, textsProp],
  )

  const tagsTexts = useMemo(
    () => ({
      placeholder: t('commonForm.selectTags.placeholder'),
      label: t('commonForm.selectTags.label'),
      selectAll: t('commonForm.select.selectAll'),
      more: t('commonForm.selectTags.more'),
      ...(texts.tagsTexts ?? {}),
    }),
    [texts, t],
  )

  const clearIconStylesResolved = useMemo(
    () => ({
      ...selectBase.clearIconStyles,
      size: cwClearIconSize(size),
    }),
    [size],
  )

  const optionSizeClass = useMemo(() => {
    const sizeMap = {
      small: styles.sizeSmall,
      medium: styles.sizeMedium,
      large: styles.sizeLarge,
    }
    return sizeMap[size || 'medium']
  }, [styles, size])

  const emptySizeClass = useMemo(() => {
    const sizeMap = {
      small: styles.emptySizeSmall,
      medium: styles.emptySizeMedium,
      large: styles.emptySizeLarge,
    }
    return sizeMap[size || 'medium']
  }, [styles, size])

  const selectAllOptionSizeClass = useMemo(() => {
    const sizeMap = {
      small: styles.selectAllOptionSizeSmall,
      medium: styles.selectAllOptionSizeMedium,
      large: styles.selectAllOptionSizeLarge,
    }
    return sizeMap[size || 'medium']
  }, [styles, size])

  const [popupVisible, setPopupVisible] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [triggerFocused, setTriggerFocused] = useState(false)
  const [triggerHovered, setTriggerHovered] = useState(false)
  const [hasKeyboardInteracted, setHasKeyboardInteracted] = useState(false)
  const [popupMaxHeight, setPopupMaxHeight] = useState<number | null>(null)

  const popupVisibleRef = useRef(popupVisible)
  popupVisibleRef.current = popupVisible
  const selectedIndexRef = useRef(selectedIndex)
  selectedIndexRef.current = selectedIndex

  const listInlineStyle = useMemo(() => {
    // 自适应高度给不出约束时（贴边、可用高度不足）用兜底上限，
    // 否则长列表会铺出窗口且没有可滚动区域，滚轮完全不起作用
    const maxHeight =
      popupMaxHeight != null && popupMaxHeight > 0
        ? popupMaxHeight
        : CW_SELECT_LIST_FALLBACK_MAX_HEIGHT
    return { maxHeight: `${maxHeight}px` } as Record<string, string>
  }, [popupMaxHeight])

  // 触发器宽度（plain 随文案收缩时可能很窄，下拉至少保持可读宽度）
  const [triggerWidth, setTriggerWidth] = useState('7.5rem')

  const handleTriggerResize = useCallback(
    (nextSize: { width: number; height: number }) => {
      const width = isPlainAppearance
        ? Math.max(nextSize.width, PLAIN_DROPDOWN_MIN_PX)
        : nextSize.width
      setTriggerWidth(`${width}px`)
    },
    [isPlainAppearance],
  )

  const derived = useSelectDerivedState({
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
  })

  const arrowIconStyle = useMemo(() => {
    const iconStyle = styles.arrowIconStyles || {}
    const iconSize = isPlainAppearance
      ? CW_SELECT_PLAIN_ARROW_ICON_SIZE
      : inputAppearance === 'embedded'
        ? CW_SELECT_EMBEDDED_ARROW_ICON_SIZE
        : (iconStyle.size ?? 1)
    return {
      ...iconStyle,
      size: iconSize,
      class: [iconStyle.class || '', popupVisible ? styles.arrowOpen : '']
        .filter(Boolean)
        .join(' '),
    }
  }, [styles, isPlainAppearance, inputAppearance, popupVisible])

  const resolveOpenSelectedIndex = useCallback(() => {
    if (multiple) {
      if (derived.selectedValues.length === 0) return -1
      return options.findIndex((opt) => derived.selectedValues.includes(opt.value))
    }
    return options.findIndex((opt) => opt.value === modelValue)
  }, [multiple, derived.selectedValues, options, modelValue])

  /** 打开后对准选中项；等自适应高度落地后再滚一次 */
  const scrollOpenSelectedIntoView = useCallback(
    (index: number) => {
      if (index < 0) return
      const run = () => {
        scrollElementIntoCwDivViewport(
          document.getElementById(`${componentId}-option-${index}`),
          { block: 'center' },
        )
      }
      requestAnimationFrame(() => {
        run()
        requestAnimationFrame(run)
      })
    },
    [componentId],
  )

  const openPopup = useCallback(() => {
    if (disabled || readonly) return
    setPopupVisible(true)
    setHasKeyboardInteracted(false)
  }, [disabled, readonly])

  const closePopup = useCallback(() => {
    setPopupVisible(false)
  }, [])

  const handlePopupVisibleChange = useCallback((visible: boolean) => {
    setPopupVisible(visible)
  }, [])

  const handleTriggerClick = useCallback(() => {
    if (disabled || readonly) return
    if (!popupVisibleRef.current) openPopup()
    else closePopup()
  }, [disabled, readonly, openPopup, closePopup])

  const emitChange = useCallback(
    (
      nextValue: CwSelectValue | CwSelectValue[] | null,
      option?: CwSelectOption | CwSelectOption[] | null,
    ) => {
      onChange?.(nextValue, option)
    },
    [onChange],
  )

  const selectedOptionsOf = useCallback(
    (values: CwSelectValue[]) =>
      values
        .map((v) => options.find((opt) => opt.value === v))
        .filter((opt): opt is CwSelectOption => Boolean(opt)),
    [options],
  )

  const enabledOptionsOf = useCallback(
    () => options.filter((opt) => !opt.disabled),
    [options],
  )

  const allSelectedOf = useCallback(
    (values: CwSelectValue[]) => {
      const enabledOptions = enabledOptionsOf()
      return (
        enabledOptions.length > 0 &&
        values.length === enabledOptions.length &&
        enabledOptions.every((opt) => values.includes(opt.value))
      )
    },
    [enabledOptionsOf],
  )

  const handleOptionClick = useCallback(
    (option: CwSelectOption) => {
      if (option.disabled || readonly) return

      if (multiple) {
        // 多选模式：切换选中状态，不关闭弹出层
        const currentValues = Array.isArray(modelValue) ? [...modelValue] : []
        const nextValues = toggleMultiSelectValue(currentValues, option.value)
        emitChange(nextValues, selectedOptionsOf(nextValues))
        onSelectAllChange?.(allSelectedOf(nextValues))
      } else {
        // 单选模式：直接选中并关闭弹出层
        emitChange(option.value, option)
        closePopup()
      }
    },
    [
      readonly,
      multiple,
      modelValue,
      emitChange,
      selectedOptionsOf,
      allSelectedOf,
      onSelectAllChange,
      closePopup,
    ],
  )

  const emitClear = useCallback(() => {
    const clearedValue: CwSelectValue[] | null = multiple ? [] : null
    emitChange(clearedValue, multiple ? [] : null)
    // 清除时也要更新全选状态；显式传 selectAll=false 时不回调（对齐原行为）
    if (multiple && selectAll !== false) onSelectAllChange?.(false)
  }, [multiple, selectAll, emitChange, onSelectAllChange])

  const handleClear = useCallback(() => {
    if (disabled || readonly) return
    emitClear()
    onClear?.()
  }, [disabled, readonly, emitClear, onClear])

  /**
   * 本次打开周期是否已对准过选中项。
   *
   * 滚动容器（文档编辑器正文就是这种）里弹层尺寸会随滚动反复上报，
   * 每次都重新滚动到选中项会把用户的滚动拉回原位，表现成「滚一点就卡住 / 回弹」。
   */
  const alignedForOpenRef = useRef(false)

  const handleMaxHeightChange = useCallback(
    (height: number | null) => {
      setPopupMaxHeight(height)
      // 自适应高度首次落地后视口才稳定，这时对准选中项一次即可
      if (popupVisibleRef.current && !alignedForOpenRef.current && selectedIndexRef.current >= 0) {
        alignedForOpenRef.current = true
        requestAnimationFrame(() =>
          scrollOpenSelectedIntoView(selectedIndexRef.current),
        )
      }
    },
    [scrollOpenSelectedIntoView],
  )

  // 处理全选状态变化（来自标签区）
  const handleSelectAllChange = useCallback(
    (nextSelectAll: boolean) => {
      if (nextSelectAll) {
        const enabledOptions = enabledOptionsOf()
        emitChange(
          enabledOptions.map((opt) => opt.value),
          enabledOptions,
        )
        onSelectAllChange?.(true)
      } else {
        emitChange([], [])
        onSelectAllChange?.(false)
      }
    },
    [enabledOptionsOf, emitChange, onSelectAllChange],
  )

  // 处理全选 Checkbox 切换（来自选项列表顶部）
  const handleSelectAllToggle = useCallback(() => {
    if (disabled || readonly) return
    const enabledOptions = enabledOptionsOf()
    if (enabledOptions.length === 0) return

    if (derived.isSelectAll) {
      emitChange([], [])
      onSelectAllChange?.(false)
    } else {
      emitChange(
        enabledOptions.map((opt) => opt.value),
        enabledOptions,
      )
      onSelectAllChange?.(true)
    }
  }, [disabled, readonly, enabledOptionsOf, derived.isSelectAll, emitChange, onSelectAllChange])

  const handleTagClick = useCallback(
    (tag: CwSelectTagItem, event: MouseEvent) => {
      const option = options.find((opt) => opt.value === tag.value)
      if (option) onTagClick?.(option, event)
    },
    [options, onTagClick],
  )

  const handleTagClose = useCallback(
    (tag: CwSelectTagItem, event: MouseEvent) => {
      const option = options.find((opt) => opt.value === tag.value)
      if (!option) return
      // 从选中值中移除
      const nextValues = derived.selectedValues.filter(
        (currentValue) => currentValue !== tag.value,
      )
      emitChange(nextValues, selectedOptionsOf(nextValues))
      onSelectAllChange?.(allSelectedOf(nextValues))
      onTagClose?.(option, event)
    },
    [options, derived.selectedValues, emitChange, selectedOptionsOf, allSelectedOf, onSelectAllChange, onTagClose],
  )

  const tagsWrapperRef = useRef<HTMLDivElement | null>(null)
  const tagsContainerRef = useRef<HTMLDivElement | null>(null)
  const {
    isFocusVisible,
    handleFocus: handleFocusVisibleFocus,
    handleBlur: handleFocusVisibleBlur,
  } = useBrowserFocusVisible()

  const collapseSelectAll = tagsProps.collapseSelectAll ?? true
  const showCollapsedSelectAll = derived.isSelectAll && collapseSelectAll

  const selectedTags = useMemo(
    () =>
      options
        .filter((opt) => derived.selectedValues.includes(opt.value))
        .map((opt) => ({ label: opt.label, value: opt.value })),
    [options, derived.selectedValues],
  )

  const { visibleTags, showMoreTag, moreCount } = useSelectTagsCollapse({
    selectedTags,
    maxRows: tagsProps.maxRows,
    showCollapsedSelectAll,
    containerRef: tagsContainerRef,
  })

  const displayMoreText = (tagsProps.moreText ?? tagsTexts.more ?? '+{count}').replace(
    '{count}',
    moreCount.toString(),
  )

  const wrapperSize = tagsProps.size ?? size ?? 'medium'
  const wrapperSizeClass =
    wrapperSize === 'large'
      ? selectTagsBase.sizeLarge
      : wrapperSize === 'small'
        ? selectTagsBase.sizeSmall
        : selectTagsBase.sizeMedium
  const placeholderSizeClass =
    wrapperSize === 'large'
      ? selectTagsBase.placeholderSizeLarge
      : wrapperSize === 'small'
        ? selectTagsBase.placeholderSizeSmall
        : selectTagsBase.placeholderSizeMedium
  const effectiveTagSize = tagsProps.tagSize ?? (wrapperSize === 'large' ? 'medium' : 'small')
  const tagClosable = (tagsProps.closable ?? true) && !disabled && !readonly

  const handleTagsWrapperFocus = (event: ReactFocusEvent<HTMLDivElement>) => {
    if (disabled) return
    setTriggerFocused(true)
    handleFocusVisibleFocus()
    onFocus?.(event.nativeEvent)
  }

  const handleTagsWrapperBlur = (event: ReactFocusEvent<HTMLDivElement>) => {
    setTriggerFocused(false)
    handleFocusVisibleBlur()
    onBlur?.(event.nativeEvent)
  }

  // 打开弹出层后定位选中项（对齐 Vue openPopup 中的 nextTick 行为）
  useEffect(() => {
    if (!popupVisible) {
      setSelectedIndex(-1)
      setPopupMaxHeight(null)
      // 关闭时复位，避免上一次的对准把下一次挡掉
      alignedForOpenRef.current = false
      return
    }
    const indexToShow = resolveOpenSelectedIndex()
    if (indexToShow >= 0) {
      setSelectedIndex(indexToShow)
      scrollOpenSelectedIntoView(indexToShow)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [popupVisible])

  useSelectKeyboard({
    popupVisible,
    triggerFocused,
    options,
    selectedIndex,
    setSelectedIndex,
    clearable,
    disabled,
    readonly,
    onSelect: (index) => {
      if (index >= 0 && index < options.length) {
        const option = options[index]
        if (option) handleOptionClick(option)
      }
    },
    onOpen: openPopup,
    onClose: closePopup,
    onClear: emitClear,
    componentId,
    onKeyboardInteract: () => setHasKeyboardInteracted(true),
  })

  const suffixNode = (
    <div className={styles.suffix}>
      {/* 清除按钮 */}
      {derived.showClearButton ? (
        <div
          className={styles.clearButton}
          aria-label={texts.clear}
          role="button"
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            event.stopPropagation()
            handleClear()
          }}
        >
          <CwIcon
            name="common--status--close-circle-filled"
            prefix="icon"
            size={clearIconStylesResolved.size ?? 1}
            className={clearIconStylesResolved.class}
          />
        </div>
      ) : null}
      {/* 下拉箭头 */}
      <CwIcon
        name="common--dir--arrow-down-line"
        prefix="icon"
        size={arrowIconStyle.size ?? 1}
        className={arrowIconStyle.class}
      />
    </div>
  )

  const tagsWrapperRefTyped = tagsWrapperRef as Ref<HTMLDivElement>
  const tagsContainerRefTyped = tagsContainerRef as Ref<HTMLDivElement>

  return (
    <div
      className={[
        styles.root,
        disabled
          ? styles.rootDisabled
          : readonly
            ? styles.rootReadonly
            : styles.rootNormal,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      <CwPopup
        modelValue={popupVisible}
        placement={popupPlacement}
        trigger="manual"
        plugins={popupPlugins}
        closeOnClickOutside={true}
        popupClass={selectPopupShellClass}
        triggerClass={selectPopupTriggerClass}
        onVisibleChange={handlePopupVisibleChange}
        onTriggerResize={handleTriggerResize}
        onMaxHeightChange={handleMaxHeightChange}
        triggerSlot={
          <CwSelectTrigger
            state={{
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
              displayValue: derived.displayValue,
              selectedOption: derived.selectedOption,
              renderValue,
              iconSlot,
              suffix: suffixNode,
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
              tagsWrapperRef: tagsWrapperRefTyped,
              tagsContainerRef: tagsContainerRefTyped,
            }}
            actions={{
              onTriggerClick: handleTriggerClick,
              onTriggerHoverChange: setTriggerHovered,
              onTagsWrapperFocus: handleTagsWrapperFocus,
              onTagsWrapperBlur: handleTagsWrapperBlur,
              onSelectAllClose: () => handleSelectAllChange(false),
              onTagClose: handleTagClose,
              onTagClick: handleTagClick,
              onMoreClick: (event) => onMoreClick?.(event),
              onInputFocus: (event: FocusEvent) => {
                setTriggerFocused(true)
                onFocus?.(event)
              },
              onInputBlur: (event: FocusEvent) => {
                setTriggerFocused(false)
                onBlur?.(event)
              },
            }}
          />
        }
      >
        <CwSelectDropdown
          state={{
            options,
            multiple,
            disabled,
            readonly,
            size,
            componentId,
            selectAllCheckboxValue: derived.selectAllCheckboxValue,
            selectAllOptionSizeClass,
            emptySizeClass,
            styles,
            width: triggerWidth,
            listInlineStyle,
            emptyText: texts.empty,
            selectAllLabel: tagsTexts.selectAll,
            renderOption,
            isOptionSelected: derived.isOptionSelected,
            optionClassList: derived.optionClassList,
          }}
          actions={{
            onSelectAllToggle: handleSelectAllToggle,
            onOptionClick: handleOptionClick,
          }}
        />
      </CwPopup>
    </div>
  )
}

export default CwSelect