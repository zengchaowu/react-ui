import type { MouseEvent } from 'react'
import type { GitCommitEntry } from '@zengchaowu/shared/functions/git/gitTypes'

/**
 * BsCodeWorkspaceGitPanelGraphSection 对外契约：
 * SCM 面板底部 Graph 区块（折叠头 + 提交列表）。
 */
export interface BsCodeWorkspaceGitPanelGraphSectionProps {
  /** 提交列表 */
  commitList: GitCommitEntry[]
  /** 是否展开 */
  graphExpanded: boolean
  /** 头部展示的当前分支 */
  graphHeaderBranch: string
  /** 读取提交历史失败提示 */
  commitsError?: string
  /** 提交列表加载中 */
  commitsLoading?: boolean
  /** 还有更多提交未加载 */
  commitsHasMore?: boolean
  /** 当前仓库展示名 */
  commitsRepoLabel?: string
  /** 当前仓库路径 */
  commitsRepoPath?: string
  /** 折叠 / 展开 Graph（对应 Vue `toggle`） */
  onToggle?: () => void
  /** 点击仓库名切换仓库（对应 Vue `switch-graph-repo`） */
  onSwitchGraphRepo?: (event: MouseEvent<HTMLElement>) => void
  /** 悬停分支按钮时预取分支列表（对应 Vue `prefetch-branches`） */
  onPrefetchBranches?: (repoPath: string) => void
  /** 点击分支按钮切换分支（对应 Vue `switch-branch`） */
  onSwitchBranch?: (repoPath: string, event: MouseEvent<HTMLElement>) => void
}