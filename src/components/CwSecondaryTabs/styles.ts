import type { CwSecondaryTabsStyles } from './types'

export const secondaryTabsBase: CwSecondaryTabsStyles = {
  // 根是 CwDiv（自带统一滚动条），tab 排在内部条带里，溢出时由 CwDiv 横向滚动
  root: 'cw-secondary-tabs w-full box-border bg-transparent px-3 py-2',
  strip: 'flex w-max min-w-full items-center gap-2',
  stripEqualWidth: 'flex w-full flex-wrap items-center gap-2',
  tab:
    'border-none rounded-lg py-1.5 px-4 flex items-center justify-center cursor-pointer box-border bg-[var(--bg-color-secondarycontainer)] outline-none transition-colors select-none',
  tabEqualWidth: 'flex-1 min-w-0 flex-[1_0_0]',
  tabStats: 'p-2 gap-0.5 items-end bg-[var(--bg-color-container)]',
  tabActive:
    'bg-[var(--bg-color-component)] text-[var(--brand-color-6)] font-semibold',
  tabDisabled: 'cursor-not-allowed opacity-60',
  tabText:
    'text-sm leading-5 text-center whitespace-nowrap text-[var(--text-color-primary)]',
  tabTextActive: '',
  tabTextStats: 'text-xs leading-4',
}

/** outline 外观：描边 + 选中实心品牌蓝填充、白字；tab 完整替换默认底色/边框 */
export const secondaryTabsOutline: Pick<
  CwSecondaryTabsStyles,
  'tab' | 'tabActive' | 'tabTextActive'
> = {
  tab:
    'rounded-lg py-1.5 px-4 flex items-center justify-center cursor-pointer box-border border border-solid border-[var(--border-color)] bg-transparent outline-none transition-colors select-none',
  tabActive:
    '!border-[var(--brand-color-6)] !bg-[var(--brand-color-6)] font-semibold',
  tabTextActive: '!text-[var(--button-primary-onbrand-fg)]',
}

/** 按 appearance 合成最终样式（只覆盖与默认外观不同的键） */
export function resolveSecondaryTabsStyles(
  appearance: 'default' | 'outline' = 'default',
): CwSecondaryTabsStyles {
  if (appearance !== 'outline') return secondaryTabsBase
  return { ...secondaryTabsBase, ...secondaryTabsOutline }
}
