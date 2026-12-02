/**
 * 代码工作区 Git 侧栏：Electron `projectGitStatus` / DiffSides / log / checkout
 * （React 版，对应 vue-ui `useCodeWorkspaceGit`，由状态 / 分支 / 提交 / Diff / 操作五域组合）。
 */
import { useCallback, useEffect, useRef } from 'react'
import {
  projectUsesDisk,
  projectViewerLocalRootPath,
} from '@zengchaowu/shared/functions/im/imCodeProjectPath'
import { normalizeGitPath } from '@zengchaowu/shared/functions/git/gitPath'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { useCodeWorkspaceGitDiff } from './useCodeWorkspaceGitDiff'
import { useCodeWorkspaceGitBranches } from './useCodeWorkspaceGitBranches'
import { useCodeWorkspaceGitCommits } from './useCodeWorkspaceGitCommits'
import { useCodeWorkspaceGitStatus } from './useCodeWorkspaceGitStatus'
import { useCodeWorkspaceGitActions } from './useCodeWorkspaceGitActions'

// 类型与装饰工具仍从本模块对外暴露
export type {
  GitChangeEntry,
  GitCommitEntry,
  GitDiffTarget,
  GitDiscardKind,
  GitRepoGroup,
  GitTreeDecoration,
} from '@zengchaowu/shared/functions/git/gitTypes'

/** 仅需具备机器绑定与本地根路径的项目对象 */
type CodeWorkspaceDiskProject = NonNullable<Parameters<typeof projectUsesDisk>[0]>

/**
 * 代码工作区 Git 侧栏组合 hook。
 *
 * @param project - 项目（读取本机根路径）
 * @param options - Graph 跟随路径
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceGit<P extends CodeWorkspaceDiskProject>(
  project: P | null,
  options:
    | {
        /** 当前打开文件（工作区相对路径；Git Diff tab key 也可），用于 Graph 跟随所属仓 */
        graphFocusPath?: string | null
      }
    | undefined,
  deps: CodeWorkspaceElectronDeps,
) {
  const rootAbs =
    project && projectUsesDisk(project) ? projectViewerLocalRootPath(project) || '' : ''

  /** Diff 域：两栏内容、缓存与选中 */
  const diffApi = useCodeWorkspaceGitDiff({ rootAbs }, deps)

  // Vue 版用 `let commitsApi` 延迟赋值解决五域之间的循环回调，React 版改为 ref 承接
  const commitsApiRef = useRef<ReturnType<typeof useCodeWorkspaceGitCommits> | null>(null)
  const branchesApiRef = useRef<ReturnType<typeof useCodeWorkspaceGitBranches> | null>(null)

  const refreshCommitsFromStatus = useCallback((limit?: number, force?: boolean) => {
    void commitsApiRef.current?.refreshCommits(limit, force)
  }, [])
  const clearCommitsFromStatus = useCallback(() => {
    commitsApiRef.current?.clearCommits()
  }, [])
  const prefetchBranchesFromStatus = useCallback((repoPath: string) => {
    branchesApiRef.current?.prefetchBranches(repoPath)
  }, [])

  // 状态域：status 拉取 / 刷新策略 / 乐观更新
  const statusApi = useCodeWorkspaceGitStatus(
    {
      rootAbs,
      refreshCommits: refreshCommitsFromStatus,
      clearCommits: clearCommitsFromStatus,
      prefetchBranches: prefetchBranchesFromStatus,
      clearDiffCache: diffApi.clearDiffCache,
      resetDiff: diffApi.resetDiff,
    },
    deps,
  )

  const setBranch = statusApi.setBranch
  const setRepos = statusApi.setRepos

  /**
   * checkout 后立刻改分支名，再安静刷该仓 status（不扫全部 submodule）。
   */
  const applyOptimisticCheckout = useCallback(
    (repoPath: string, nextBranch: string) => {
      const scope = normalizeGitPath(repoPath)
      const name = String(nextBranch || '').trim()
      if (!name) return
      if (!scope) setBranch(name)
      if (statusApi.repos.length) {
        setRepos(
          statusApi.repos.map((r) =>
            normalizeGitPath(r.path) === scope ? { ...r, branch: name } : r,
          ),
        )
      }
      const commitsApi = commitsApiRef.current
      const graphKey = normalizeGitPath(commitsApi?.commitsRepoPath ?? '')
      if (graphKey === scope) commitsApi?.setCommitsRepoBranch(name)
    },
    [setBranch, setRepos, statusApi.repos],
  )

  const branchesApi = useCodeWorkspaceGitBranches(
    {
      rootAbs,
      repos: statusApi.repos,
      refreshCommits: refreshCommitsFromStatus,
      scheduleQuietRefresh: statusApi.scheduleQuietRefresh,
      suppressWatcherGitRefresh: statusApi.suppressWatcherGitRefresh,
      applyOptimisticCheckout,
    },
    deps,
  )

  const commitsApi = useCodeWorkspaceGitCommits(
    {
      rootAbs,
      repos: statusApi.repos,
      graphFocusPath: options?.graphFocusPath,
      repoPathForFile: statusApi.repoPathForFile,
      prefetchBranches: branchesApi.prefetchBranches,
      canRefresh: () => statusApi.isRepo || statusApi.loadedOnce,
    },
    deps,
  )

  commitsApiRef.current = commitsApi
  branchesApiRef.current = branchesApi

  // 操作域：discard / stage / unstage
  const { discardChanges, stagePaths } = useCodeWorkspaceGitActions(
    {
      rootAbs,
      selectedDiff: diffApi.selectedDiff,
      resetDiff: diffApi.resetDiff,
      clearDiffCacheForPath: diffApi.clearDiffCacheForPath,
      clearDiffCacheInRepo: diffApi.clearDiffCacheInRepo,
      applyOptimisticStage: statusApi.applyOptimisticStage,
      applyOptimisticDiscard: statusApi.applyOptimisticDiscard,
      refreshAfterMutation: statusApi.refreshAfterMutation,
      repoPathForFile: statusApi.repoPathForFile,
      suppressWatcherGitRefresh: statusApi.suppressWatcherGitRefresh,
    },
    deps,
  )

  // 工作目录切换：重置 status / commits / 分支缓存 / Diff（Vue 版为 watch(rootAbs)）
  const latestApisRef = useRef({ statusApi, commitsApi, branchesApi, diffApi })
  latestApisRef.current = { statusApi, commitsApi, branchesApi, diffApi }
  const prevRootAbsRef = useRef(rootAbs)
  useEffect(() => {
    if (rootAbs === prevRootAbsRef.current) return
    prevRootAbsRef.current = rootAbs
    const apis = latestApisRef.current
    apis.statusApi.resetStatusState()
    apis.commitsApi.clearCommits()
    apis.commitsApi.resetGraphState()
    apis.branchesApi.clearBranchCache()
    apis.diffApi.clearDiffCache()
    apis.diffApi.resetDiff()
  }, [rootAbs])

  return {
    loading: statusApi.loading,
    loadedOnce: statusApi.loadedOnce,
    error: statusApi.error,
    isRepo: statusApi.isRepo,
    branch: statusApi.branch,
    repos: statusApi.repos,
    staged: statusApi.staged,
    unstaged: statusApi.unstaged,
    untracked: statusApi.untracked,
    commits: commitsApi.commits,
    commitsLoading: commitsApi.commitsLoading,
    commitsError: commitsApi.commitsError,
    commitsHasMore: commitsApi.commitsHasMore,
    commitsRepoPath: commitsApi.commitsRepoPath,
    commitsRepoLabel: commitsApi.commitsRepoLabel,
    commitsRepoBranch: commitsApi.commitsRepoBranch,
    pathStatusMap: statusApi.pathStatusMap,
    statusForPath: statusApi.statusForPath,
    selectedDiff: diffApi.selectedDiff,
    diffOriginal: diffApi.diffOriginal,
    diffModified: diffApi.diffModified,
    diffOriginalLabel: diffApi.diffOriginalLabel,
    diffModifiedLabel: diffApi.diffModifiedLabel,
    diffLoading: diffApi.diffLoading,
    diffError: diffApi.diffError,
    prefetchStatus: statusApi.prefetchStatus,
    refreshFull: statusApi.refreshFull,
    refreshIfStale: statusApi.refreshIfStale,
    refreshForPaths: statusApi.refreshForPaths,
    refreshCommits: commitsApi.refreshCommits,
    openBranchPicker: branchesApi.openBranchPicker,
    openGraphRepoPicker: commitsApi.openGraphRepoPicker,
    prefetchBranches: branchesApi.prefetchBranches,
    selectDiff: diffApi.selectDiff,
    discardChanges,
    stagePaths,
    shouldSuppressWatcherGitRefresh: statusApi.shouldSuppressWatcherGitRefresh,
    resetDiff: diffApi.resetDiff,
    clearDiffCache: diffApi.clearDiffCache,
  }
}