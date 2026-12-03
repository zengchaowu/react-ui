import type { CwDocVersionItem, CwDocVersionListActions } from '../CwDocVersionList/types'

/** 版本面板状态：由宿主（业务包）把接口数据与权限聚合成一个对象 */
export type CwWorkDocVersionPanelState = {
  items: CwDocVersionItem[]
  loading: boolean
  /** 正在回退的版本 id */
  busyId: string | null
  canRestore: boolean
  /** 不可回退的版本 id（发布构建版本），交给列表置灰 */
  restoreDisabledIds?: string[]
  /** 正文是否为实时协同（crdt）：决定提示语与「回退会同步在线端」说明 */
  realtimeCollab: boolean
  /** 无正文类型（如测试文件）：不展示版本列表，只给一句说明 */
  unsupported: boolean
}

/** 版本面板动作 */
export type CwWorkDocVersionPanelActions = Required<Pick<CwDocVersionListActions, 'onRestore'>>

export type CwWorkDocVersionPanelProps = {
  state: CwWorkDocVersionPanelState
  actions: CwWorkDocVersionPanelActions
  /** 额外 class，合并到根节点（Vue 为透传 attrs.class） */
  className?: string
}