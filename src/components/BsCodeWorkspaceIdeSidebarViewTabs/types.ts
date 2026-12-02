import type { CodeWorkspaceSidebarMode } from '@zengchaowu/shared/functions/codeWorkspace/sidebarMode'

/** BsCodeWorkspaceIdeSidebarViewTabs 对外契约：侧栏顶部图标切换（文件 / 搜索 / 源代码管理）。 */
export interface BsCodeWorkspaceIdeSidebarViewTabsProps {
  /** 当前侧栏视图 */
  mode: CodeWorkspaceSidebarMode
  /** 切换视图（对应 Vue `select`） */
  onSelect?: (mode: CodeWorkspaceSidebarMode) => void
}