import type { ReactNode } from 'react'

export interface CwChatShellCachedRouterViewProps {
  /** 覆盖默认缓存帧数时使用（React 侧仅供 props 对齐，见组件注释） */
  max?: number
  /** 当前路由渲染内容 */
  children?: ReactNode
}