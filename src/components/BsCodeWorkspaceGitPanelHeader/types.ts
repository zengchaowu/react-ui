/** BsCodeWorkspaceGitPanelHeader 对外契约：SCM 面板标题行（更改 + 刷新）。 */
export interface BsCodeWorkspaceGitPanelHeaderProps {
  /** 刷新中：按钮禁用 */
  loading: boolean
  /** 点击刷新（对应 Vue `refresh`） */
  onRefresh?: () => void
}