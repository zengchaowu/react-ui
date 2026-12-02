/** BsCodeWorkspaceGitDiffEditor 对外契约：只读 Git diff（MergeView + 右侧变更定位条）。 */
export interface BsCodeWorkspaceGitDiffEditorProps {
  /** 原内容（HEAD 侧） */
  original: string
  /** 修改后内容（工作区侧） */
  modified: string
  /** 文件路径，用于推断语言 */
  path: string
}

export type DiffOverviewKind = 'add' | 'del' | 'mod'

export interface DiffOverviewMarker {
  index: number
  kind: DiffOverviewKind
  /** 相对整份 diff 内容高度的 0–100 */
  topPct: number
  /** 标记自身高度占比，至少可见 */
  heightPct: number
}