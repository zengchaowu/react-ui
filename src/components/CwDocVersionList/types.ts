/** 文档版本条目的来源 */
export type CwDocVersionSource = 'ai' | 'edit' | 'restore' | 'manual'

/** 单条版本：展示字段由宿主（shared 归一化）提供 */
export type CwDocVersionItem = {
  id: string
  versionNo: number
  source: CwDocVersionSource
  label: string | null
  /** 操作人 id（当前不展示，保留给悬浮提示 / 后续扩展） */
  createdBy: string | null
  /** 已格式化的展示时间；空串时显示占位文案 */
  displayTime: string
}

export type CwDocVersionListState = {
  items: CwDocVersionItem[]
  loading: boolean
  /** 正在回退的版本 id */
  busyId: string | null
  /** 是否显示回退按钮 */
  canRestore: boolean
}

export type CwDocVersionListActions = {
  onRestore?: (item: CwDocVersionItem) => void
}

export type CwDocVersionListProps = {
  state: CwDocVersionListState
  actions?: CwDocVersionListActions
  /** 额外 class，合并到根节点（Vue 为透传 attrs.class） */
  className?: string
}