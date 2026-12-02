import type { ComponentType } from 'react'
import type { ShowDynamicDialogReturn } from '../CwDynamicDialog/showDynamicDialog'

/** 窄屏子页句柄：close 关闭当前页，promise 在页面结束时返回 'close' | 'cancel' */
export type CwNarrowStackHandle = ShowDynamicDialogReturn

/** push 子页选项 */
export type CwNarrowStackPushOptions = {
  /** 不播滑入转场直出新页（如窄屏侧栏展开时点搜索，避免与侧栏位移动画叠加错乱） */
  silent?: boolean
}

/** 可 push 的页面组件（Vue `Component` 的 React 等价物） */
export type CwNarrowStackComponent = ComponentType<Record<string, unknown>>

/** CwNarrowStackHost 注册给全局的 API */
export type CwNarrowStackHostApi = {
  push: (
    component: CwNarrowStackComponent,
    props?: Record<string, unknown>,
    options?: CwNarrowStackPushOptions,
  ) => CwNarrowStackHandle
}

let host: CwNarrowStackHostApi | null = null

/** 由 CwNarrowStackHost 在挂载/卸载时注册或清空 */
export function registerCwNarrowStackHost(next: CwNarrowStackHostApi | null): void {
  host = next
}

/** 当前页面是否已挂 CwNarrowStackHost（窄屏走子页，宽屏走弹窗） */
export function hasCwNarrowStackHost(): boolean {
  return host != null
}

/** 窄屏已挂 CwNarrowStackHost 时 push 子页；否则返回 null，调用方自行回退 */
export function tryPushCwNarrowStackPage(
  component: CwNarrowStackComponent,
  props?: Record<string, unknown>,
  options?: CwNarrowStackPushOptions,
): CwNarrowStackHandle | null {
  if (!host) return null
  return host.push(component, props, options)
}