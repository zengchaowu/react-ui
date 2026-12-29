import type { ReactNode } from 'react'
import type { CwFloatingEntryTexts } from './CwFloatingEntryTexts'

export interface CwFloatingEntryProps {
  /** 入口与标题栏图标名 */
  icon: string
  /** 入口 aria-label / 浮窗标题，由业务传入 */
  label: string
  /** 浮窗尺寸与入口位置的持久化 key；不传则不持久化（入口位置写 `<key>.launcher`） */
  storageKey?: string
  /** 首次打开前执行，用于按需加载面板依赖 */
  ensureReady?: () => Promise<unknown>
  /** 入口按钮初始位置（未拖动过时生效），默认左下角，如 `bottom-24 left-4` */
  launcherClass?: string
  /** 浮窗层级 */
  zIndexClass?: string
  /** 入口按钮未读数角标（0 不显示，>99 显示 99+） */
  badgeCount?: number
  /** 受控展开：传入时以外部为准，不传则用内部状态 */
  open?: boolean
  /** 受控展开回写（Vue `update:open`）：入口点击 / 标题栏关闭 / Esc 都会触发 */
  onOpenChange?: (open: boolean) => void
  texts?: CwFloatingEntryTexts
  /** 浮窗内容（Vue 默认插槽） */
  children?: ReactNode
  /** `ensureReady` 抛错时回调（Vue `error`） */
  onError?: (error: unknown) => void
}