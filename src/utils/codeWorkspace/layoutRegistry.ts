/**
 * 代码工作区布局注册表：IDE / 房间布局组件映射（React 版）。
 * 业务侧 3D 头像资源注册由宿主入口负责，本模块不引入业务资源。
 */
import type { ComponentType } from 'react'

import { BsCodeWorkspaceIdeLayout } from '../../components/BsCodeWorkspaceIdeLayout'
import { BsCodeWorkspaceRoomLayout } from '../../components/BsCodeWorkspaceRoomLayout'
import { translateCwText } from '../../i18n'
// 副作用：注册 codeWorkspace 域文案（布局 label 在模块加载期取值）
import '../../i18n/domains/codeWorkspace'
import {
  DEFAULT_CODE_WORKSPACE_LAYOUT_ID,
  type CodeWorkspaceLayoutId,
  isCodeWorkspaceLayoutId,
} from '@zengchaowu/shared/functions/codeWorkspace/layoutTypes'

/** 布局根组件：宿主按 state + actions 组装，故此处不约束 props 形状 */
export type CodeWorkspaceLayoutComponent = ComponentType<any>

export interface CodeWorkspaceLayoutDefinition {
  id: CodeWorkspaceLayoutId
  label: string
  component: CodeWorkspaceLayoutComponent
}

const layouts = new Map<CodeWorkspaceLayoutId, CodeWorkspaceLayoutDefinition>()

/**
 * 注册一个代码工作区布局。
 *
 * @param def - 布局定义
 */
export function registerLayout(def: CodeWorkspaceLayoutDefinition): void {
  layouts.set(def.id, def)
}

/**
 * 取布局定义，未知 id 回退默认布局。
 *
 * @param id - 布局 id
 * @returns 布局定义
 */
export function getLayout(id: string | null | undefined): CodeWorkspaceLayoutDefinition {
  if (isCodeWorkspaceLayoutId(id)) {
    const found = layouts.get(id)
    if (found) return found
  }
  return layouts.get(DEFAULT_CODE_WORKSPACE_LAYOUT_ID)!
}

/**
 * 按注册顺序列出全部布局。
 *
 * @returns 布局定义数组
 */
export function listLayouts(): CodeWorkspaceLayoutDefinition[] {
  return Array.from(layouts.values())
}

/**
 * 取布局对应的根组件。
 *
 * @param id - 布局 id
 * @returns 布局根组件
 */
export function resolveLayoutComponent(
  id: string | null | undefined,
): CodeWorkspaceLayoutComponent {
  return getLayout(id).component
}

registerLayout({
  id: 'ide',
  label: 'IDE',
  component: BsCodeWorkspaceIdeLayout,
})

registerLayout({
  id: 'room',
  label: translateCwText('codeWorkspace.layout.room'),
  component: BsCodeWorkspaceRoomLayout,
})

export {
  DEFAULT_CODE_WORKSPACE_LAYOUT_ID,
  isCodeWorkspaceLayoutId,
  type CodeWorkspaceLayoutId,
} from '@zengchaowu/shared/functions/codeWorkspace/layoutTypes'