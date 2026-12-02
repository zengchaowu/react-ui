import type { ButtonHTMLAttributes } from 'react'
import type {
  CwSoundToggleStyles,
  CwSoundToggleTexts,
} from '@zengchaowu/ui-shared/components/CwSoundToggle/types'

export interface CwSoundToggleProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'value' | 'onChange' | 'title' | 'children'
  > {
  /** 是否静音（与 AudioManager.muted 直接绑定，对应 Vue `v-model`） */
  value?: boolean
  /** 禁用 */
  disabled?: boolean
  /** 按钮尺寸 */
  size?: 'small' | 'medium' | 'large'
  /** 自定义文案 */
  texts?: Partial<CwSoundToggleTexts>
  /** 静音状态变化（Vue `update:modelValue` / `change`） */
  onChange?: (value: boolean) => void
}

export type { CwSoundToggleStyles, CwSoundToggleTexts }

/** 对应 Vue `CwSoundToggle` 的 emits：静音状态变化与切换 */
export interface CwSoundToggleEmits {
  onChange?: (value: boolean) => void
}