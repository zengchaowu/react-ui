/**
 * 代码工作区 Git 状态域：status / 分支拉取、刷新策略（全量 / 安静 / 按路径）、
 * 乐观更新与 watcher 抑制（React 版，对应 vue-ui `useCodeWorkspaceGitStatus`）。
 */
import { useCallback, useMemo, useRef, useState } from 'react'
import { normalizeGitPath } from '@zengchaowu/shared/functions/git/gitPath'
import type {
  GitChangeEntry,
  GitDiscardKind,
  GitRepoGroup,
  GitTreeDecoration,
} from '@zengchaowu/shared/functions/git/gitTypes'
import {
  buildGitFolderStatusMap,
  buildGitPathStatusMap,
} from '@zengchaowu/shared/functions/git/gitDecorations'
import {
  normalizeRepos,
  refreshedKeysFromResult,
} from '@zengchaowu/shared/functions/git/gitStatusNormalize'
import {
  applyOptimisticDiscardUpdate,
  applyOptimisticStageUpdate,
} from '@zengchaowu/shared/functions/git/gitStatusOptimistic'
import { repoPathForFileInRepos } from '@zengchaowu/shared/functions/git/repoPathForFileInRepos'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { translateCwText } from '../i18n'
// 引入域文件以注册 codeWorkspace 文案，translateCwText 才能取到
import '../i18n/domains/codeWorkspace'

export type {
  CodeWorkspaceGitChangeRow,
  CodeWorkspaceGitCheckoutResult,
  CodeWorkspaceGitStatusResult,
} from '@zengchaowu/shared/types/codeWorkspace/electronApi'

/** 安静刷新范围：指定仓 或 若干文件（工作区相对路径） */
export type GitQuietRefreshOpts = { repoPath?: string; paths?: string[] }

/** `projectGitStatus` 返回（本模块内部使用的最小形状） */
type GitStatusResponse = {
  ok: boolean
  isRepo?: boolean
  branch?: string
  repos?: unknown
  staged?: GitChangeEntry[]
  unstaged?: GitChangeEntry[]
  untracked?: GitChangeEntry[]
  error?: string
  refreshedRepoPaths?: string[]
}

/** Git 侧栏状态聚合 */
interface GitStatusState {
  loading: boolean
  loadedOnce: boolean
  error: string
  isRepo: boolean
  branch: string
  repos: GitRepoGroup[]
  staged: GitChangeEntry[]
  unstaged: GitChangeEntry[]
  untracked: GitChangeEntry[]
}

function createIdleStatusState(): GitStatusState {
  return {
    loading: false,
    loadedOnce: false,
    error: '',
    isRepo: false,
    branch: '',
    repos: [],
    staged: [],
    unstaged: [],
    untracked: [],
  }
}

/** 扁平化仓库分组为三条变更列表 */
function flattenRepos(groups: GitRepoGroup[]) {
  const nextStaged: GitChangeEntry[] = []
  const nextUnstaged: GitChangeEntry[] = []
  const nextUntracked: GitChangeEntry[] = []
  for (const r of groups) {
    nextStaged.push(...r.staged)
    nextUnstaged.push(...r.unstaged)
    nextUntracked.push(...r.untracked)
  }
  return {
    staged: nextStaged,
    unstaged: nextUnstaged,
    untracked: nextUntracked,
  }
}

/** 安静刷新的并发去重 key */
function repoRefreshKeyOf(stateOpts: GitQuietRefreshOpts): string {
  if (stateOpts.repoPath != null) return `repo:${normalizeGitPath(stateOpts.repoPath)}`
  const paths = [...new Set((stateOpts.paths ?? []).map(normalizeGitPath))].sort()
  return `paths:${paths.join('|')}`
}

/** shared 乐观更新函数按 Vue `Ref.value` 写入，这里用临时 holder 承接 */
type GitStatusListsRefs = Parameters<typeof applyOptimisticStageUpdate>[0]

export interface UseCodeWorkspaceGitStatusOptions {
  /** 工作区根路径（普通值，内部用 ref 镜像避免闭包过期） */
  rootAbs: string
  refreshCommits: (limit?: number, force?: boolean) => void
  clearCommits: () => void
  prefetchBranches: (repoPath: string) => void
  clearDiffCache: () => void
  resetDiff: () => void
}

/**
 * 代码工作区 Git 侧栏状态：Electron `projectGitStatus` 拉取与轮询、乐观更新。
 *
 * @param options - 工作区根路径与上下游刷新回调
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceGitStatus(
  options: UseCodeWorkspaceGitStatusOptions,
  deps: CodeWorkspaceElectronDeps,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [state, setState] = useState<GitStatusState>(createIdleStatusState)
  const stateRef = useRef(state)
  stateRef.current = state

  const patch = useCallback((next: Partial<GitStatusState>) => {
    const merged = { ...stateRef.current, ...next }
    stateRef.current = merged
    setState(merged)
  }, [])

  const refreshInflightRef = useRef<Promise<void> | null>(null)
  const refreshSeqRef = useRef(0)
  const submodulesExpandedRef = useRef(false)
  const pendingFullRefreshRef = useRef(false)
  const lastOkRefreshAtRef = useRef(0)
  const suppressWatcherGitUntilRef = useRef(0)
  const repoRefreshInflightRef = useRef(new Map<string, Promise<void>>())
  const pendingRepoRefreshRef = useRef(new Set<string>())

  const pathStatusMap = useMemo(
    () => buildGitPathStatusMap(state.staged, state.unstaged, state.untracked),
    [state.staged, state.unstaged, state.untracked],
  )

  const folderStatusMap = useMemo(
    () => buildGitFolderStatusMap(pathStatusMap),
    [pathStatusMap],
  )

  const statusForPath = useCallback(
    (path: string): GitTreeDecoration | null => {
      if (!stateRef.current.isRepo) return null
      const key = normalizeGitPath(path)
      return pathStatusMap.get(key) ?? folderStatusMap.get(key) ?? null
    },
    [pathStatusMap, folderStatusMap],
  )

  const applyGitStatusResult = useCallback(
    (res: GitStatusResponse) => {
      if (!res.ok) {
        patch({
          isRepo: false,
          branch: '',
          repos: [],
          staged: [],
          unstaged: [],
          untracked: [],
          error: res.error || translateCwText('codeWorkspace.gitMessages.statusLoadFailed'),
        })
        optionsRef.current.resetDiff()
        return
      }
      const nextRepos = normalizeRepos(res)
      const flat = flattenRepos(nextRepos)
      patch({
        isRepo: Boolean(res.isRepo),
        branch: String(res.branch ?? ''),
        repos: nextRepos,
        staged: flat.staged,
        unstaged: flat.unstaged,
        untracked: flat.untracked,
      })
      lastOkRefreshAtRef.current = Date.now()
      if (!res.isRepo) optionsRef.current.resetDiff()
    },
    [patch],
  )

  /**
   * 把若干仓的最新 status 合并进现有列表（含干净仓，不因无变更而移除）。
   * 对齐 VS Code：只替换被刷新的 Repository，不动其它仓。
   */
  const applyReposPatch = useCallback(
    (incoming: GitRepoGroup[], refreshedKeys: string[]) => {
      const byKey = new Map(
        stateRef.current.repos.map((r) => [normalizeGitPath(r.path), r] as const),
      )
      for (const raw of refreshedKeys) {
        byKey.delete(normalizeGitPath(raw))
      }
      for (const r of incoming) {
        byKey.set(normalizeGitPath(r.path), r)
      }
      const next = [...byKey.values()]
      const flat = flattenRepos(next)
      patch({
        repos: next,
        staged: flat.staged,
        unstaged: flat.unstaged,
        untracked: flat.untracked,
        error: '',
        ...(next.length > 0 ? { isRepo: true } : {}),
      })
      lastOkRefreshAtRef.current = Date.now()
    },
    [patch],
  )

  const refreshFullRef = useRef<(() => Promise<void>) | null>(null)
  const scheduleQuietRefreshRef = useRef<
    ((stateOpts: GitQuietRefreshOpts) => Promise<void>) | null
  >(null)

  const runGitStatus = useCallback(
    async (expandSubmodules: boolean): Promise<void> => {
      const seq = ++refreshSeqRef.current
      const run = (async () => {
        const root = optionsRef.current.rootAbs.trim()
        if (!root) {
          patch({
            isRepo: false,
            branch: '',
            repos: [],
            staged: [],
            unstaged: [],
            untracked: [],
            error: '',
            loadedOnce: true,
          })
          submodulesExpandedRef.current = false
          optionsRef.current.clearDiffCache()
          optionsRef.current.resetDiff()
          optionsRef.current.clearCommits()
          return
        }
        const api = deps.getElectronApi()
        if (!api?.projectGitStatus) {
          patch({
            error: translateCwText('codeWorkspace.gitMessages.needDesktopGit'),
            loadedOnce: true,
          })
          optionsRef.current.clearCommits()
          return
        }
        const projectGitStatus = api.projectGitStatus

        if (expandSubmodules) patch({ loading: true })
        patch({ error: '' })
        try {
          const res = await projectGitStatus(root, { expandSubmodules })
          if (seq !== refreshSeqRef.current) return
          patch({ loadedOnce: true })
          applyGitStatusResult(res)
          if (expandSubmodules) submodulesExpandedRef.current = true
          if (res.ok && res.isRepo) {
            optionsRef.current.refreshCommits(40, true)
            optionsRef.current.prefetchBranches('')
          } else optionsRef.current.clearCommits()
        } catch (e) {
          if (seq !== refreshSeqRef.current) return
          patch({ error: e instanceof Error ? e.message : String(e) })
          optionsRef.current.resetDiff()
          optionsRef.current.clearCommits()
        } finally {
          if (seq === refreshSeqRef.current) patch({ loading: false })
        }
      })().finally(() => {
        if (seq !== refreshSeqRef.current) return
        refreshInflightRef.current = null
        if (pendingFullRefreshRef.current) {
          pendingFullRefreshRef.current = false
          void refreshFullRef.current?.()
        }
      })
      refreshInflightRef.current = run
      return run
    },
    [applyGitStatusResult, deps, patch],
  )

  const cancelRefresh = useCallback(() => {
    refreshSeqRef.current += 1
    pendingFullRefreshRef.current = false
    refreshInflightRef.current = null
    patch({ loading: false })
  }, [patch])

  const resetStatusState = useCallback(() => {
    refreshSeqRef.current += 1
    refreshInflightRef.current = null
    pendingFullRefreshRef.current = false
    submodulesExpandedRef.current = false
    lastOkRefreshAtRef.current = 0
    patch(createIdleStatusState())
  }, [patch])

  /** 全量 status（展开 submodule）；stage/discard/FS 变更等显式刷新 */
  const refreshFull = useCallback(async (): Promise<void> => {
    optionsRef.current.clearDiffCache()
    if (refreshInflightRef.current) {
      pendingFullRefreshRef.current = true
      return refreshInflightRef.current
    }
    return runGitStatus(true)
  }, [runGitStatus])
  refreshFullRef.current = refreshFull

  /** 打开项目后台预取：不展开 submodule、不挡 UI */
  const prefetchStatus = useCallback(async (): Promise<void> => {
    if (stateRef.current.loadedOnce) return
    if (refreshInflightRef.current) return refreshInflightRef.current
    return runGitStatus(false)
  }, [runGitStatus])

  /** 切 SCM：缓存未过期则跳过 */
  const refreshIfStale = useCallback(
    async (maxAgeMs = 12_000): Promise<void> => {
      if (
        submodulesExpandedRef.current &&
        lastOkRefreshAtRef.current > 0 &&
        Date.now() - lastOkRefreshAtRef.current < maxAgeMs
      ) {
        if (stateRef.current.isRepo) optionsRef.current.refreshCommits()
        return
      }
      await refreshFull()
    },
    [refreshFull],
  )

  const repoPathForFile = useCallback(
    (filePath: string): string => repoPathForFileInRepos(stateRef.current.repos, filePath),
    [],
  )

  /**
   * 安静刷新指定仓：不亮 SCM 进度条、不扫其它 submodule。
   * 对齐 VS Code `Repository.status()`。
   */
  const refreshQuiet = useCallback(
    async (stateOpts: GitQuietRefreshOpts): Promise<void> => {
      const root = optionsRef.current.rootAbs.trim()
      const api = deps.getElectronApi()
      if (!root || !api?.projectGitStatus) return
      const projectGitStatus = api.projectGitStatus

      const started = refreshSeqRef.current
      try {
        const res =
          stateOpts.repoPath != null
            ? await projectGitStatus(root, { repoPath: stateOpts.repoPath })
            : await projectGitStatus(root, { paths: stateOpts.paths ?? [] })
        if (started !== refreshSeqRef.current) return
        if (!res.ok) {
          void refreshFull()
          return
        }
        const fallbackKeys =
          stateOpts.repoPath != null
            ? [stateOpts.repoPath]
            : (stateOpts.paths ?? []).map((p) => repoPathForFile(p))
        applyReposPatch(normalizeRepos(res), refreshedKeysFromResult(res, fallbackKeys))
      } catch {
        if (started !== refreshSeqRef.current) return
        void refreshFull()
      }
    },
    [applyReposPatch, deps, refreshFull, repoPathForFile],
  )

  const scheduleQuietRefresh = useCallback(
    async (stateOpts: GitQuietRefreshOpts): Promise<void> => {
      const key = repoRefreshKeyOf(stateOpts)
      const existing = repoRefreshInflightRef.current.get(key)
      if (existing) {
        pendingRepoRefreshRef.current.add(key)
        return existing
      }
      let run!: Promise<void>
      run = refreshQuiet(stateOpts).finally(() => {
        if (repoRefreshInflightRef.current.get(key) === run) {
          repoRefreshInflightRef.current.delete(key)
        }
        if (pendingRepoRefreshRef.current.has(key)) {
          pendingRepoRefreshRef.current.delete(key)
          void scheduleQuietRefreshRef.current?.(stateOpts)
        }
      })
      repoRefreshInflightRef.current.set(key, run)
      return run
    },
    [refreshQuiet],
  )
  scheduleQuietRefreshRef.current = scheduleQuietRefresh

  /** FS 变更：只刷新涉及的仓；过多则回退全量 */
  const refreshForPaths = useCallback(
    async (relativePaths: string[]): Promise<void> => {
      const paths = [...new Set(relativePaths.map(normalizeGitPath).filter(Boolean))]
      if (!paths.length) {
        await refreshFull()
        return
      }
      if (paths.length > 80) {
        await refreshFull()
        return
      }
      await scheduleQuietRefresh({ paths })
    },
    [refreshFull, scheduleQuietRefresh],
  )

  /**
   * 操作后：立刻校正当前仓；若还没扫过全部 submodule，继续全量，避免其它仓变更丢失。
   */
  const refreshAfterMutation = useCallback(
    (stateOpts: GitQuietRefreshOpts) => {
      cancelRefresh()
      void scheduleQuietRefresh(stateOpts)
      if (!submodulesExpandedRef.current) {
        void refreshFull()
      }
    },
    [cancelRefresh, refreshFull, scheduleQuietRefresh],
  )

  const applyOptimisticStage = useCallback(
    (op: 'stage' | 'unstage', opOpts: { allInRepo: boolean; repoPath: string; paths: string[] }) => {
      const current = stateRef.current
      const lists = {
        staged: { value: current.staged },
        unstaged: { value: current.unstaged },
        untracked: { value: current.untracked },
        repos: { value: current.repos },
      } as unknown as GitStatusListsRefs
      applyOptimisticStageUpdate(lists, op, opOpts)
      patch({
        staged: lists.staged.value,
        unstaged: lists.unstaged.value,
        untracked: lists.untracked.value,
        repos: lists.repos.value,
      })
    },
    [patch],
  )

  const applyOptimisticDiscard = useCallback(
    (filePath: string, kind: GitDiscardKind) => {
      const current = stateRef.current
      const lists = {
        staged: { value: current.staged },
        unstaged: { value: current.unstaged },
        untracked: { value: current.untracked },
        repos: { value: current.repos },
      } as unknown as GitStatusListsRefs
      applyOptimisticDiscardUpdate(lists, filePath, kind)
      patch({
        staged: lists.staged.value,
        unstaged: lists.unstaged.value,
        untracked: lists.untracked.value,
        repos: lists.repos.value,
      })
    },
    [patch],
  )

  const suppressWatcherGitRefresh = useCallback((ms: number) => {
    suppressWatcherGitUntilRef.current = Date.now() + Math.max(0, ms)
  }, [])

  const shouldSuppressWatcherGitRefresh = useCallback(
    () => Date.now() < suppressWatcherGitUntilRef.current,
    [],
  )

  /** 供 `useCodeWorkspaceGit` 做 checkout 乐观更新（Vue 版直接写 `branch` / `repos`） */
  const setBranch = useCallback(
    (next: string) => {
      patch({ branch: next })
    },
    [patch],
  )

  const setRepos = useCallback(
    (next: GitRepoGroup[]) => {
      patch({ repos: next })
    },
    [patch],
  )

  return {
    loading: state.loading,
    loadedOnce: state.loadedOnce,
    error: state.error,
    isRepo: state.isRepo,
    branch: state.branch,
    repos: state.repos,
    staged: state.staged,
    unstaged: state.unstaged,
    untracked: state.untracked,
    pathStatusMap,
    statusForPath,
    prefetchStatus,
    refreshFull,
    refreshIfStale,
    refreshForPaths,
    refreshAfterMutation,
    scheduleQuietRefresh,
    repoPathForFile,
    applyOptimisticStage,
    applyOptimisticDiscard,
    suppressWatcherGitRefresh,
    shouldSuppressWatcherGitRefresh,
    cancelRefresh,
    resetStatusState,
    setBranch,
    setRepos,
  }
}