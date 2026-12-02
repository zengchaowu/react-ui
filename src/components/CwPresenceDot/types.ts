import type { HTMLAttributes } from 'react'

export interface CwPresenceDotProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, 'title' | 'children'> {
  /** 在线态 */
  online: boolean
  /** 圆点尺寸 */
  size?: 'sm' | 'md'
  /** 自定义提示文案；为空时按 online 取 i18n 文案 */
  title?: string
  /** 外描边 class（默认与容器底色一致） */
  ringClass?: string
}