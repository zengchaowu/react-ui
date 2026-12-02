/** 代码工作区「仓库搜索」单条命中（相对路径 / 行号 / 预览行） */
export type BsCodeWorkspaceSearchHit = {
  path: string
  line: number
  preview: string
}

/** BsCodeWorkspaceSearchPanel 对外契约：关键词 / glob 搜索 + 结果列表。 */
export interface BsCodeWorkspaceSearchPanelProps {
  /** 关键词 / 正则 */
  query: string
  /** 文件过滤 glob */
  glob: string
  /** 检索中 */
  searching: boolean
  /** 已至少检索一次 */
  searchedOnce: boolean
  /** 错误文案（空串表示无错误） */
  error: string
  /** 命中列表 */
  hits: BsCodeWorkspaceSearchHit[]
  /** 命中已截断 */
  truncated: boolean
  /** 命中总数 */
  hitCount: number
  /** 打开侧栏时聚焦输入框 */
  focusToken?: number
  /** 外层已有「文件 / 搜索」切换时隐藏标题 */
  hideTitle?: boolean
  /** 等价 Vue `@update:query` */
  onQueryChange?: (value: string) => void
  /** 等价 Vue `@update:glob` */
  onGlobChange?: (value: string) => void
  /** 等价 Vue `@search` */
  onSearch?: () => void
  /** 等价 Vue `@open-hit` */
  onOpenHit?: (hit: BsCodeWorkspaceSearchHit) => void
}