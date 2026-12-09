import type { ButtonHTMLAttributes } from 'react'
import type {
  CwFloatingIconToggleActions,
  CwFloatingIconToggleBadge,
  CwFloatingIconToggleState,
  CwFloatingIconToggleStyles,
} from '@zengchaowu/ui-shared/components/CwFloatingIconToggle/types'

export type {
  CwFloatingIconToggleActions,
  CwFloatingIconToggleBadge,
  CwFloatingIconToggleState,
  CwFloatingIconToggleStyles,
}

export interface CwFloatingIconToggleProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    'title' | 'children' | 'disabled' | 'onFocus' | 'onBlur' | 'draggable'
  > {
  /** 主按钮 / 副按钮的视觉状态与文案 */
  state: CwFloatingIconToggleState
  /** 主按钮 / 副按钮的动作 */
  actions: CwFloatingIconToggleActions
  /** 主按钮尺寸 */
  size?: 'medium' | 'large'
  /** 悬浮位置（Tailwind 定位 class，容器已固定定位） */
  positionClass?: string
  /** 层级 class */
  zIndexClass?: string
  /** 是否允许拖动挪位，默认 true */
  draggable?: boolean
  /** 拖动后位置的持久化 key；不传则只在本次会话生效 */
  storageKey?: string
  /** 位移超过该值才判定为拖动，默认 4px */
  dragThreshold?: number
  /** 与视口边缘的最小间距，默认 0 */
  viewportMargin?: number
}