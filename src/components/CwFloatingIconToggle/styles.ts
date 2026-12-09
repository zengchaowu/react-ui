import type { CwFloatingIconToggleStyles } from '@zengchaowu/ui-shared/components/CwFloatingIconToggle/types'
import { INTERACTIVE_FOCUS_CLASS } from '@zengchaowu/ui-shared/functions/ui/focusStyles'

export const floatingIconToggleBase: CwFloatingIconToggleStyles = {
  root: 'fixed flex touch-none select-none items-center gap-2',
  main: 'relative inline-flex touch-none select-none items-center justify-center rounded-full border shadow-lg outline-none transition-colors',
  mainIdle:
    'cursor-pointer border-[var(--border-color-1)] bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-secondary)] hover:text-[var(--text-color-primary)]',
  mainActive:
    'cursor-pointer border-transparent bg-[var(--brand-color-6)] text-[var(--text-color-anti)]',
  mainDisabled:
    'cursor-not-allowed border-[var(--border-color-1)] bg-[var(--bg-color-component-disabled)] text-[var(--text-color-disabled)]',
  mainFocused: INTERACTIVE_FOCUS_CLASS,
  mainSizeMedium: 'h-12 w-12',
  mainSizeLarge: 'h-14 w-14',
  icon: 'flex items-center justify-center',
  badge:
    'pointer-events-none absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[var(--bg-color-secondarycontainer)]',
  badgeWaiting: 'bg-[var(--warning-color-6)]',
  badgeError: 'bg-[var(--error-color-6)]',
  secondary:
    'inline-flex touch-none select-none items-center justify-center rounded-full border shadow outline-none transition-colors',
  secondaryIdle:
    'cursor-pointer border-[var(--border-color-1)] bg-[var(--bg-color-secondarycontainer)] text-[var(--text-color-secondary)] hover:text-[var(--text-color-primary)]',
  secondaryActive:
    'cursor-pointer border-transparent bg-[var(--brand-color-6)] text-[var(--text-color-anti)]',
  secondaryDisabled:
    'cursor-not-allowed border-[var(--border-color-1)] bg-[var(--bg-color-component-disabled)] text-[var(--text-color-disabled)]',
  secondaryFocused: INTERACTIVE_FOCUS_CLASS,
  secondarySize: 'h-8 w-8',
  secondaryIcon: 'flex items-center justify-center',
}