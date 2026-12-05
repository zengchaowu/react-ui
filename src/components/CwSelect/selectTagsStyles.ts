import { FORM_CONTROL_FOCUS_CLASS } from '@zengchaowu/ui-shared/functions/ui/focusStyles'

/**
 * 多选标签结构样式（对齐 vue-ui CwSelectTags）。
 * 抽到独立模块，供 Trigger 与故事复用。
 */
export const selectTagsBase = {
  tagsWrapper: 'flex items-center rounded-md overflow-hidden outline-none border',
  tagsWrapperNormal:
    'border-[var(--border-color)] cursor-text bg-[var(--bg-color-container)]',
  tagsWrapperReadonly:
    'border-[var(--border-color)] cursor-default bg-[var(--bg-color-container)]',
  tagsWrapperFocus: FORM_CONTROL_FOCUS_CLASS,
  tagsWrapperDisabled:
    'border-[var(--border-color)] bg-[var(--bg-color-component-disabled)] cursor-not-allowed',
  tagsContainer: 'flex min-w-0 flex-1 flex-wrap items-center gap-1 px-2 py-1.5',
  tagItem: '',
  moreTag: 'inline-flex items-center gap-1 cursor-pointer',
  placeholder: 'flex items-center text-[var(--text-color-placeholder)]',
  placeholderDisabled: 'text-[var(--text-color-disabled)]',
  sizeSmall: 'min-h-7',
  sizeMedium: 'min-h-9',
  sizeLarge: 'min-h-11',
  placeholderSizeSmall: 'text-xs',
  placeholderSizeMedium: 'text-sm',
  placeholderSizeLarge: 'text-base',
}

/** 单选展示值的截断样式 */
export const TRUNCATE_TEXT_CLASS =
  'cw-truncate-text block w-full min-w-0 max-w-full overflow-hidden text-ellipsis whitespace-nowrap'