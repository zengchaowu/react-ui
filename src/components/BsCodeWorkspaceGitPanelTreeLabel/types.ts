import type { CwTreeNode } from '../CwTree'
import type { GitStatusTreeNode } from '@zengchaowu/shared/functions/git/buildGitStatusTreeNodes'

/** BsCodeWorkspaceGitPanelTreeLabel 对外契约：Git 状态树节点标签。 */
export interface BsCodeWorkspaceGitPanelTreeLabelProps {
  /** 树节点（Git 状态树扩展字段见 GitStatusTreeNode） */
  node: CwTreeNode
  /** 文件名的状态色 class（modified / added / untracked…） */
  fileLabelClass: (node: GitStatusTreeNode) => string
}