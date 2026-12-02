import type { CwSoundToggleStyles } from '@zengchaowu/ui-shared/components/CwSoundToggle/types'
import { INTERACTIVE_FOCUS_CLASS } from '@zengchaowu/ui-shared/functions/ui/focusStyles'

export const soundToggleBase: CwSoundToggleStyles = {
  root: 'cw-sound-toggle inline-flex items-center justify-center rounded-full border transition-colors outline-none',
  rootNormal:
    'bg-[var(--bg-color-container)] border-[var(--border-color)] text-[var(--text-color-secondary)] cursor-pointer hover:text-[var(--text-color-primary)]',
  rootMuted:
    'bg-[var(--bg-color-component)] border-[var(--border-color)] text-[var(--text-color-disabled)] cursor-pointer',
  rootDisabled:
    'bg-[var(--bg-color-component-disabled)] border-[var(--border-color)] text-[var(--text-color-disabled)] cursor-not-allowed',
  rootFocused: INTERACTIVE_FOCUS_CLASS,
  sizeSmall: 'w-7 h-7',
  sizeMedium: 'w-9 h-9',
  sizeLarge: 'w-11 h-11',
  icon: 'flex items-center justify-center',
}