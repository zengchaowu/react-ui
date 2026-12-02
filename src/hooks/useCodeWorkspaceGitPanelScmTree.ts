/**
 * Git 侧栏 SCM 变更树（CHANGES → 仓库 → Staged/Changes → 文件）状态与交互
 * （React 版，对应 vue-ui `useCodeWorkspaceGitPanelScmTree`）。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import {
  buildGitStatusTreeNodes,
  gitStatusDefaultExpandedKeys,
} from '@zengchaowu/shared/functions/git/buildGitStatusTreeNodes'
import type { GitStatusTreeNode } from '@zengchaowu/shared/functions/git/buildGitStatusTreeNodes'
import { gitTreeDecorationFromEntry } from '@zengchaowu/shared/functions/git/gitDecorations'
import type { GitRepoGroup, GitTreeDecoration } from '@zengchaowu/shared/functions/git/gitTypes'
import { gitTreeDecorationClass } from '@zengchaowu/shared/functions/codeWorkspace/gitDecorationClasses'
import type { CwTreeNode, CwTreeSelectInfo } from '../components/CwTree'

export interface GitPanelScmTreeProps {
  repos: GitRepoGroup[]
  selectedPath: string | null
}

export interface GitPanelScmTreeHandlers {
  openFile: (path: string, staged: boolean) => void
  stageAll: (repoPath: string) => void
  unstageAll: (repoPath: string) => void
}

function repoHasChanges(repo: GitRepoGroup): boolean {
  return repo.staged.length > 0 || repo.unstaged.length > 0 || repo.untracked.length > 0
}

function asGitNode(node: CwTreeNode): GitStatusTreeNode {
  return node as unknown as GitStatusTreeNode
}

/** 右键 / contextmenu 触发（Vue 版用 `instanceof MouseEvent`，React 合成事件需看 nativeEvent） */
function isContextMenuPointerEvent(ev: unknown): boolean {
  if (!ev || typeof ev !== 'object') return false
  const native =
    (ev as { nativeEvent?: unknown }).nativeEvent ?? (ev as unknown)
  const e = native as { button?: number; type?: string }
  return e.button === 2 || e.type === 'contextmenu'
}

/**
 * Git 侧栏 SCM 变更树：树数据、展开态与行内操作。
 *
 * @param props - 面板 props（只读）
 * @param handlers - 打开文件 / 整仓暂存 / 取消暂存回调
 */
export function useCodeWorkspaceGitPanelScmTree(
  props: GitPanelScmTreeProps,
  handlers: GitPanelScmTreeHandlers,
) {
  const handlersRef = useRef(handlers)
  handlersRef.current = handlers

  /** true=全部仓库（含干净 submodule）；false=只显示有变更的 */
  const [showAllRepos, setShowAllRepos] = useState(true)

  const visibleRepos = useMemo(
    () => (showAllRepos ? props.repos : props.repos.filter(repoHasChanges)),
    [props.repos, showAllRepos],
  )

  const treeData = useMemo(() => {
    const nodes = buildGitStatusTreeNodes(visibleRepos)
    if (nodes.length > 0 || props.repos.length === 0) return nodes
    // 筛掉干净仓后仍保留 CHANGES 行，否则筛选按钮会一起消失
    return [
      {
        key: 'section:changes',
        label: 'CHANGES',
        nodeKind: 'section' as const,
        selectable: false,
        isLeaf: true,
      },
    ]
  }, [props.repos.length, visibleRepos])

  /** CHANGES 默认折叠；刷新时保留用户已展开的节点 */
  const [expandedKeys, setExpandedKeys] = useState<(string | number)[]>([])
  const scmExpandInitializedRef = useRef(false)

  useEffect(() => {
    if (treeData.length === 0) {
      scmExpandInitializedRef.current = false
      setExpandedKeys([])
      return
    }
    if (!scmExpandInitializedRef.current) {
      setExpandedKeys(gitStatusDefaultExpandedKeys(treeData))
      scmExpandInitializedRef.current = true
    }
  }, [treeData])

  /** 选中由 node-click 驱动 */
  const treeSelectedKeys = useMemo<(string | number)[]>(
    () => (props.selectedPath ? [props.selectedPath] : []),
    [props.selectedPath],
  )

  const fileDecoration = useCallback(
    (node: GitStatusTreeNode): GitTreeDecoration | null => {
      if (node.nodeKind !== 'file') return null
      return gitTreeDecorationFromEntry(node.gitStatus, node.gitStaged)
    },
    [],
  )

  const fileLabelClass = useCallback(
    (node: GitStatusTreeNode): string => {
      const deco = fileDecoration(node)
      const gitClass = gitTreeDecorationClass(deco)
      return gitClass || 'text-[var(--text-color-explorer)]'
    },
    [fileDecoration],
  )

  const resolveFileOpen = useCallback(
    (node: CwTreeNode): { path: string; staged: boolean } | null => {
      const n = asGitNode(node)
      if (n.nodeKind && n.nodeKind !== 'file') return null
      const path = String(n.gitPath || (n.nodeKind === 'file' ? n.key : '') || '').trim()
      if (!path) return null
      if (
        path.startsWith('repo:') ||
        path.startsWith('changes:') ||
        path.startsWith('staged:') ||
        path.startsWith('section:')
      )
        return null
      return { path, staged: Boolean(n.gitStaged) }
    },
    [],
  )

  const openGitFile = useCallback(
    (node: CwTreeNode) => {
      const hit = resolveFileOpen(node)
      if (!hit) return
      handlersRef.current.openFile(hit.path, hit.staged)
    },
    [resolveFileOpen],
  )

  const onStageGroup = useCallback((node: CwTreeNode) => {
    const n = asGitNode(node)
    handlersRef.current.stageAll(String(n.repoPath ?? ''))
  }, [])

  const onUnstageGroup = useCallback((node: CwTreeNode) => {
    const n = asGitNode(node)
    handlersRef.current.unstageAll(String(n.repoPath ?? ''))
  }, [])

  const onNodeSelect = useCallback(
    (_keys: (string | number)[], info: CwTreeSelectInfo) => {
      if (isContextMenuPointerEvent(info.event)) return
      openGitFile(info.node)
    },
    [openGitFile],
  )

  /** 双击/三击的默认行为是选中单词或整行，SCM 里不需要 */
  const onPanelMouseDown = useCallback((event: ReactMouseEvent<HTMLElement>) => {
    if (event.detail > 1) event.preventDefault()
  }, [])

  return {
    showAllRepos,
    setShowAllRepos,
    visibleRepos,
    treeData,
    expandedKeys,
    setExpandedKeys,
    treeSelectedKeys,
    asGitNode,
    fileDecoration,
    fileLabelClass,
    resolveFileOpen,
    openGitFile,
    onStageGroup,
    onUnstageGroup,
    onNodeSelect,
    onPanelMouseDown,
  }
}