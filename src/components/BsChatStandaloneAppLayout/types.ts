import type { HTMLAttributes, ReactNode } from 'react'

/** BsChatStandaloneAppLayout 对外契约：独立客户端根布局 + Electron 标题栏。 */
export interface BsChatStandaloneAppLayoutProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'className' | 'children'> {
  /** 应用名（Electron 标题栏） */
  productName?: string
  /** 是否 Electron 独立客户端 */
  isElectronApp?: boolean
  className?: string
  /** 默认插槽 */
  children?: ReactNode
}