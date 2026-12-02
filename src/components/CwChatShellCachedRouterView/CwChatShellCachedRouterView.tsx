import type { CwChatShellCachedRouterViewProps } from './types'

/**
 * Vue 版用 `RouterView` + `KeepAlive` 缓存路由组件；React 没有等价运行时
 * （keep-alive 需要宿主自行维护状态或使用路由库能力），因此这里只把
 * `children` 原样渲染，`max` 仅保留用于 props 对齐，不做缓存裁剪。
 */
export default function CwChatShellCachedRouterView({
  children,
}: CwChatShellCachedRouterViewProps) {
  return <>{children}</>
}