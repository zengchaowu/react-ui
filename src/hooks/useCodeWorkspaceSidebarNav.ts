import { useCallback, useEffect, useRef, useState } from 'react'

import { showMessage } from '../utils/appMessage'
import type { CodeWorkspaceSidebarMode } from '@zengchaowu/shared/functions/codeWorkspace/sidebarMode'
import type { CodeWorkspaceLayoutId } from '@zengchaowu/shared/functions/codeWorkspace/layoutTypes'
import { makeGitDiffTabKey } from '@zengchaowu/shared/functions/codeWorkspace/gitDiffTab'

/**
 * 侧栏导航依赖（React 版：Vue 的 Ref 入参改为当前值 + setter）。
 */
export interface CodeWorkspaceSidebarNavDeps {
  git: {
    refreshIfStale: (maxAgeMs?: number) => Promise<void> | void
    stagePaths: (
      filePaths: string[],
      op: 'stage' | 'unstage',
      opts?: { allInRepo?: boolean; repoPath?: string },
    ) => Promise<{ ok: true } | { ok: false; error: string }>
  }
  selectedPath: string | null
  treeSelectedKeys: (string | number)[]
  layoutId: CodeWorkspaceLayoutId
  toggleTerminalPanel: () => void
  /** 对应 Vue `selectedPath.value = ...` */
  setSelectedPath: (path: string | null) => void
  /** 对应 Vue `treeSelectedKeys.value = [...]` */
  setTreeSelectedKeys: (keys: (string | number)[]) => void
}

/** 搜索命中跳转所需的行号状态 */
export interface CodeWorkspaceSearchOpenHit {
  path: string
  line: number
  preview: string
}

/**
 * 侧栏与文件导航域：
 * 文件 / 搜索 / Git 三种侧栏模式切换、搜索命中跳转、Git 打开文件与暂存、IDE 快捷键。
 */
export function useCodeWorkspaceSidebarNav(deps: CodeWorkspaceSidebarNavDeps) {
  const depsRef = useRef(deps)
  depsRef.current = deps

  const [codeSidebarMode, setCodeSidebarModeState] =
    useState<CodeWorkspaceSidebarMode>('files')
  /** 进过一次就保持挂载，避免切走再回来丢展开/滚动状态 */
  const [codeSidebarMounted, setCodeSidebarMountedState] = useState({
    files: true,
    search: false,
    git: false,
  })
  const [searchFocusToken, setSearchFocusToken] = useState(0)
  const [pendingRevealLine, setPendingRevealLine] = useState<number | null>(null)

  const openCodeSidebarSearch = useCallback(() => {
    setCodeSidebarMountedState((prev) =>
      prev.search ? prev : { ...prev, search: true },
    )
    setCodeSidebarModeState('search')
    setSearchFocusToken((prev) => prev + 1)
  }, [])

  const openCodeSidebarFiles = useCallback(() => {
    setCodeSidebarMountedState((prev) =>
      prev.files ? prev : { ...prev, files: true },
    )
    setCodeSidebarModeState('files')
  }, [])

  const openCodeSidebarGit = useCallback(() => {
    setCodeSidebarMountedState((prev) => (prev.git ? prev : { ...prev, git: true }))
    setCodeSidebarModeState('git')
    // 有缓存先展示；仅过期/未加载时全量刷新（避免每次切 SCM 卡顿）
    void depsRef.current.git.refreshIfStale(12_000)
  }, [])

  const onGitOpenFile = useCallback((filePath: string, staged: boolean) => {
    const p = String(filePath ?? '').trim()
    if (!p) return
    depsRef.current.setSelectedPath(makeGitDiffTabKey(p, staged))
  }, [])

  const onGitStageAll = useCallback(
    async (repoPath: string, op: 'stage' | 'unstage') => {
      const res = await depsRef.current.git.stagePaths([], op, {
        allInRepo: true,
        repoPath: String(repoPath ?? ''),
      })
      if (!res.ok) showMessage(res.error, 'error')
    },
    [],
  )

  const setCodeSidebarMode = useCallback(
    (mode: CodeWorkspaceSidebarMode) => {
      if (mode === 'search') {
        openCodeSidebarSearch()
        return
      }
      if (mode === 'git') {
        openCodeSidebarGit()
        return
      }
      openCodeSidebarFiles()
    },
    [openCodeSidebarSearch, openCodeSidebarGit, openCodeSidebarFiles],
  )

  const onCodeSearchOpenHit = useCallback((hit: CodeWorkspaceSearchOpenHit) => {
    const path = String(hit.path ?? '').trim()
    if (!path) return
    const line = Number(hit.line) > 0 ? Number(hit.line) : null
    // 同一文件再次点击：先清空再设，确保编辑器副作用能观察到跳转
    if (depsRef.current.selectedPath === path) {
      setPendingRevealLine(null)
      queueMicrotask(() => {
        setPendingRevealLine(line)
      })
      return
    }
    setPendingRevealLine(line)
    depsRef.current.setSelectedPath(path)
    depsRef.current.setTreeSelectedKeys([path])
  }, [])

  const onEditorRevealDone = useCallback(() => {
    setPendingRevealLine(null)
  }, [])

  const onOpenChatPath = useCallback((path: string) => {
    const p = String(path || '').trim()
    if (!p) return
    depsRef.current.setSelectedPath(p)
    depsRef.current.setTreeSelectedKeys([p])
  }, [])

  const onCodePanelKeydown = useCallback((e: KeyboardEvent) => {
    const current = depsRef.current
    if (current.layoutId !== 'ide') return
    if (
      (e.key === '`' || e.key === 'Backquote') &&
      (e.metaKey || e.ctrlKey) &&
      !e.altKey &&
      !e.shiftKey
    ) {
      e.preventDefault()
      current.toggleTerminalPanel()
      return
    }
    // Ctrl/Cmd+Shift+F → 仓库搜索
    if (
      (e.key === 'f' || e.key === 'F') &&
      (e.metaKey || e.ctrlKey) &&
      e.shiftKey &&
      !e.altKey
    ) {
      e.preventDefault()
      openCodeSidebarSearch()
    }
  }, [openCodeSidebarSearch])

  useEffect(() => {
    if (typeof document === 'undefined') return
    const handler = (e: KeyboardEvent) => onCodePanelKeydown(e)
    document.addEventListener('keydown', handler, true)
    return () => document.removeEventListener('keydown', handler, true)
  }, [onCodePanelKeydown])

  return {
    codeSidebarMode,
    codeSidebarMounted,
    searchFocusToken,
    pendingRevealLine,
    setPendingRevealLine,
    openCodeSidebarSearch,
    openCodeSidebarFiles,
    openCodeSidebarGit,
    setCodeSidebarMode,
    onCodeSearchOpenHit,
    onGitOpenFile,
    onGitStageAll,
    onEditorRevealDone,
    onOpenChatPath,
  }
}