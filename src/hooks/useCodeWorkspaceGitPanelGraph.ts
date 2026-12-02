/**
 * Git 侧栏 Graph 区（提交列表 + 可拖分栏 + twisty 折叠）状态
 * （React 版，对应 vue-ui `useCodeWorkspaceGitPanelGraph`）。
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import type { GitCommitEntry } from '@zengchaowu/shared/functions/git/gitTypes'

/** 折叠后底部 GRAPH 标题行高度（与 CwTree small 根行接近） */
export const GRAPH_HEADER_ROW = '1.5rem'

/** Changes 占比默认值（约 58% 给变更，其余给 Graph） */
const DEFAULT_CHANGES_PANE_SIZE = '58%'

export interface GitPanelGraphProps {
  loadedOnce: boolean
  isRepo: boolean
  error: string
  commits?: GitCommitEntry[]
  /** Graph 当前仓分支名 */
  commitsRepoBranch?: string
}

/**
 * Git 侧栏 Graph 区状态：提交列表、折叠与分栏比例。
 *
 * @param props - 面板 props（只读）
 */
export function useCodeWorkspaceGitPanelGraph(props: GitPanelGraphProps) {
  const commitList = useMemo(() => props.commits ?? [], [props.commits])

  /** 仓库已就绪时展示 Graph 区（可拖分栏，对齐 VS Code GRAPH） */
  const showCommitsSection = Boolean(props.loadedOnce && props.isRepo && !props.error)

  /** GRAPH 头右侧分支 */
  const graphHeaderBranch = useMemo(
    () => String(props.commitsRepoBranch ?? '').trim(),
    [props.commitsRepoBranch],
  )

  /** Changes 占比（可拖） */
  const [changesPaneSize, setChangesPaneSizeState] = useState<string | number>(
    DEFAULT_CHANGES_PANE_SIZE,
  )
  /** Graph 视图展开（对齐 VS Code view twisty） */
  const [graphExpanded, setGraphExpanded] = useState(true)
  const savedChangesPaneSizeRef = useRef<string | number>(DEFAULT_CHANGES_PANE_SIZE)

  const setChangesPaneSize = useCallback((value: string | number) => {
    setChangesPaneSizeState(value)
  }, [])

  const toggleGraphExpanded = useCallback(() => {
    if (graphExpanded) {
      savedChangesPaneSizeRef.current = changesPaneSize
      setGraphExpanded(false)
      // 第一栏让出标题行高度，避免第二栏被压成 0
      setChangesPaneSizeState(`calc(100% - ${GRAPH_HEADER_ROW})`)
    } else {
      setGraphExpanded(true)
      setChangesPaneSizeState(savedChangesPaneSizeRef.current)
    }
  }, [changesPaneSize, graphExpanded])

  return {
    commitList,
    showCommitsSection,
    graphHeaderBranch,
    changesPaneSize,
    graphExpanded,
    GRAPH_HEADER_ROW,
    setChangesPaneSize,
    toggleGraphExpanded,
  }
}