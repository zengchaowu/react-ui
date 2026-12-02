/**
 * 工作区磁盘监听：主进程 FS watch + 回前台兜底刷新。
 *
 * 职责：启停 watch、收集变更路径、按节流刷新文档树与 Git，以及磁盘工作区初始化任务编排。
 * Vue `useCodeWorkspaceFsWatch` 的 React 移植：`watch` → `useEffect`（挂载首轮不触发），
 * `onMounted` / `onUnmounted` → 副作用 effect 与其 cleanup。
 */
import { useCallback, useEffect, useMemo, useRef } from 'react'
import {
  projectUsesDisk,
  projectViewerLocalRootPath,
} from '@zengchaowu/shared/functions/im/imCodeProjectPath'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { createBrowserWorkspaceBackgroundQueue } from '@zengchaowu/shared/functions/browser/createBrowserWorkspaceBackgroundQueue'

type WorkspaceQueueApi = ReturnType<typeof createBrowserWorkspaceBackgroundQueue>

export type CodeWorkspaceFsWatchGitApi = {
  shouldSuppressWatcherGitRefresh?: () => boolean
  refreshFull: () => Promise<void> | void
  refreshForPaths: (paths: string[]) => Promise<void> | void
  refreshIfStale: (maxAgeMs: number) => Promise<void> | void
  prefetchStatus: () => Promise<void> | void
}

/** 仅需具备机器绑定与本地根路径的项目对象 */
type CodeWorkspaceDiskProject = NonNullable<
  Parameters<typeof projectUsesDisk>[0]
>

export interface UseCodeWorkspaceFsWatchOptions<
  P extends CodeWorkspaceDiskProject,
> {
  project: P | null
  projectId: string
  treeDropRoot: string | null
  refreshFileTree: (opts?: {
    remount?: boolean
    minIntervalMs?: number
  }) => Promise<void>
  git: CodeWorkspaceFsWatchGitApi
  workspaceQueue: WorkspaceQueueApi
}

function normalizeWatchRoot(root: string | null | undefined): string | null {
  const t = String(root ?? '')
    .trim()
    .replace(/[/\\]+$/, '')
  return t || null
}

function rootsMatch(a: string | null, b: string | null): boolean {
  if (!a || !b) return false
  return (
    a.replace(/\\/g, '/').toLowerCase() === b.replace(/\\/g, '/').toLowerCase()
  )
}

/**
 * @param options - 项目、文档树与 Git 刷新回调
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceFsWatch<P extends CodeWorkspaceDiskProject>(
  options: UseCodeWorkspaceFsWatchOptions<P>,
  deps: CodeWorkspaceElectronDeps,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const workspaceWatchOffRef = useRef<(() => void) | null>(null)
  const workspaceWatchRootRef = useRef<string | null>(null)
  const workspaceWatchActiveRef = useRef(false)
  const pendingFsGitPathsRef = useRef<Set<string>>(new Set())
  const pendingFsGitTruncatedRef = useRef(false)

  const stopWorkspaceFsWatch = useCallback(async () => {
    const api = deps.getElectronApi()
    const prev = workspaceWatchRootRef.current
    workspaceWatchRootRef.current = null
    workspaceWatchActiveRef.current = false
    if (!api?.workspaceWatchStop) return
    try {
      await api.workspaceWatchStop(prev ?? undefined)
    } catch {
      /* ignore */
    }
  }, [deps])

  const startWorkspaceFsWatch = useCallback(
    async (rootAbs: string | null) => {
      const root = normalizeWatchRoot(rootAbs)
      const api = deps.getElectronApi()
      if (!root || !api?.workspaceWatchStart) {
        await stopWorkspaceFsWatch()
        if (root && !api?.workspaceWatchStart) {
          console.warn(
            '[code-workspace] workspaceWatchStart 不可用：请重启 Electron 以加载主进程监听',
          )
        }
        return
      }
      if (
        rootsMatch(workspaceWatchRootRef.current, root) &&
        workspaceWatchActiveRef.current
      ) {
        return
      }
      await stopWorkspaceFsWatch()
      workspaceWatchRootRef.current = root
      try {
        const res = await api.workspaceWatchStart(root)
        workspaceWatchActiveRef.current = Boolean(res?.ok)
        if (!workspaceWatchActiveRef.current) {
          workspaceWatchRootRef.current = null
          console.warn('[code-workspace] workspace watch 启动失败', res)
        }
      } catch (e) {
        workspaceWatchActiveRef.current = false
        workspaceWatchRootRef.current = null
        console.warn('[code-workspace] workspace watch 异常', e)
      }
    },
    [deps, stopWorkspaceFsWatch],
  )

  const scheduleWorkspaceFsRefresh = useCallback(() => {
    const { refreshFileTree, git, workspaceQueue } = optionsRef.current
    workspaceQueue.enqueueDebounced(
      'fs-refresh',
      () => {
        void refreshFileTree()
        if (git.shouldSuppressWatcherGitRefresh?.()) {
          pendingFsGitPathsRef.current.clear()
          pendingFsGitTruncatedRef.current = false
          return
        }
        const paths = [...pendingFsGitPathsRef.current]
        const truncated = pendingFsGitTruncatedRef.current
        pendingFsGitPathsRef.current.clear()
        pendingFsGitTruncatedRef.current = false
        if (truncated || paths.length === 0) {
          void git.refreshFull()
          return
        }
        void git.refreshForPaths(paths)
      },
      300,
      { priority: 'low' },
    )
  }, [])

  const onWorkspaceFsChanged = useCallback(
    (payload: {
      rootAbs?: string
      changes?: Array<{ path: string; type: string }>
      truncated?: boolean
    }) => {
      const root = normalizeWatchRoot(optionsRef.current.treeDropRoot)
      if (!root) return
      const eventRoot = normalizeWatchRoot(payload?.rootAbs)
      if (eventRoot && !rootsMatch(eventRoot, root)) return
      if (payload?.truncated) pendingFsGitTruncatedRef.current = true
      for (const change of payload?.changes ?? []) {
        const p = String(change?.path ?? '')
          .trim()
          .replace(/\\/g, '/')
        if (p) pendingFsGitPathsRef.current.add(p)
      }
      scheduleWorkspaceFsRefresh()
    },
    [scheduleWorkspaceFsRefresh],
  )

  /** watch 漏事件时：回前台软刷文档树（有 watch 时拉长节流，避免展开态闪烁） */
  const scheduleFocusFsFallback = useCallback(() => {
    const { project, refreshFileTree, git, workspaceQueue } = optionsRef.current
    if (!projectUsesDisk(project)) return
    if (!projectViewerLocalRootPath(project)) return
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      return
    }
    const watchOk = workspaceWatchActiveRef.current
    workspaceQueue.enqueueDebounced(
      'focus-fs-sync',
      () => {
        void refreshFileTree({
          // 有 FS watch：15s 内重复 focus 不刷树；无 watch：仍刷但靠 debounce 合并
          minIntervalMs: watchOk ? 15_000 : 2_000,
        })
        void git.refreshIfStale(watchOk ? 30_000 : 8_000)
      },
      watchOk ? 1000 : 800,
      { priority: 'low' },
    )
  }, [])

  const onWindowFocusForFsSync = useCallback(() => {
    scheduleFocusFsFallback()
  }, [scheduleFocusFsFallback])

  const onVisibilityForFsSync = useCallback(() => {
    if (document.visibilityState === 'visible') scheduleFocusFsFallback()
  }, [scheduleFocusFsFallback])

  const enqueueDiskWorkspaceBootstrap = useCallback(
    (root: string) => {
      const { refreshFileTree, git, workspaceQueue } = optionsRef.current
      workspaceQueue.enqueue(
        'file-tree',
        () => refreshFileTree({ remount: true }),
        { priority: 'high' },
      )
      workspaceQueue.enqueue('git-prefetch', () => git.prefetchStatus(), {
        priority: 'normal',
      })
      workspaceQueue.scheduleIdle('fs-watch', () => startWorkspaceFsWatch(root), {
        priority: 'low',
        timeoutMs: 2000,
      })
    },
    [startWorkspaceFsWatch],
  )

  /** 对齐 Vue `watch(() => \`${projectId}\\0${localRootPath}\`, ...)`：非 immediate，挂载首轮不触发 */
  const watchKey = useMemo(() => {
    const id = options.projectId
    if (!id || !projectUsesDisk(options.project)) return ''
    return `${id}\0${projectViewerLocalRootPath(options.project) ?? ''}`
  }, [options.projectId, options.project])
  const prevWatchKeyRef = useRef<string | null>(null)

  // 先订阅再 start / load，避免丢早期事件（对齐 Vue onMounted）
  useEffect(() => {
    const api = deps.getElectronApi()
    if (api?.onWorkspaceFsChanged) {
      workspaceWatchOffRef.current = api.onWorkspaceFsChanged(onWorkspaceFsChanged)
    }
    window.addEventListener('focus', onWindowFocusForFsSync)
    document.addEventListener('visibilitychange', onVisibilityForFsSync)

    return () => {
      window.removeEventListener('focus', onWindowFocusForFsSync)
      document.removeEventListener('visibilitychange', onVisibilityForFsSync)
      workspaceWatchOffRef.current?.()
      workspaceWatchOffRef.current = null
      void stopWorkspaceFsWatch()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const prev = prevWatchKeyRef.current
    prevWatchKeyRef.current = watchKey
    if (prev === null) return
    if (prev === watchKey) return
    const root = projectViewerLocalRootPath(optionsRef.current.project)?.trim()
    if (!watchKey || !root) return
    enqueueDiskWorkspaceBootstrap(root)
  }, [watchKey, enqueueDiskWorkspaceBootstrap])

  return {
    startWorkspaceFsWatch,
    stopWorkspaceFsWatch,
  }
}