/**
 * SCM Graph：提交历史加载、跟随仓与仓切换菜单（React 版，对应 vue-ui `useCodeWorkspaceGitCommits`）。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { parseGitDiffTabKey } from '@zengchaowu/shared/functions/codeWorkspace/gitDiffTab'
import type { GitCommitEntry, GitRepoGroup } from '@zengchaowu/shared/functions/git/gitTypes'
import { normalizeGitPath } from '@zengchaowu/shared/functions/git/gitPath'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { showCwContextMenu } from '../components/CwContextMenu/showCwContextMenu'
import type { CwContextMenuItem } from '../components/CwContextMenu/types'
import { showMessage } from '../utils/appMessage'
import { translateCwText } from '../i18n'
// 引入域文件以注册 codeWorkspace 文案，translateCwText 才能取到
import '../i18n/domains/codeWorkspace'

export type {
  CodeWorkspaceGitLogCommit,
  CodeWorkspaceGitLogResult,
} from '@zengchaowu/shared/types/codeWorkspace/electronApi'

const COMMITS_PAGE_LIMIT = 40
const GRAPH_ROOT_KEY = '__root__'

/** 可接受的点击事件：React 合成事件或原生 MouseEvent（菜单定位只用坐标与锚点） */
type CwPointerEvent = ReactMouseEvent<Element> | MouseEvent

/** Graph 提交列表状态 */
interface GitCommitsState {
  commits: GitCommitEntry[]
  commitsLoading: boolean
  commitsError: string
  commitsHasMore: boolean
  /** Graph 当前展示的仓（工作区相对；根仓 ''） */
  commitsRepoPath: string
  commitsRepoLabel: string
  commitsRepoBranch: string
}

function createIdleCommitsState(): GitCommitsState {
  return {
    commits: [],
    commitsLoading: false,
    commitsError: '',
    commitsHasMore: false,
    commitsRepoPath: '',
    commitsRepoLabel: '',
    commitsRepoBranch: '',
  }
}

export interface UseCodeWorkspaceGitCommitsOptions {
  /** 工作区根路径（普通值，内部用 ref 镜像避免闭包过期） */
  rootAbs: string
  repos: GitRepoGroup[]
  /** 当前打开文件（工作区相对路径；Git Diff tab key 也可），用于 Graph 跟随所属仓 */
  graphFocusPath?: string | null
  repoPathForFile: (filePath: string) => string
  prefetchBranches: (repoPath: string) => void
  canRefresh: () => boolean
}

/**
 * SCM Graph：提交历史加载、跟随仓与仓切换菜单。
 *
 * @param options - 工作区根路径与仓库信息
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceGitCommits(
  options: UseCodeWorkspaceGitCommitsOptions,
  deps: CodeWorkspaceElectronDeps,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [state, setState] = useState<GitCommitsState>(createIdleCommitsState)
  const stateRef = useRef(state)
  stateRef.current = state

  const patch = useCallback((next: Partial<GitCommitsState>) => {
    const merged = { ...stateRef.current, ...next }
    stateRef.current = merged
    setState(merged)
  }, [])

  /** 手动选定的 Graph 仓（null=跟随打开文件；''=根仓） */
  const [graphRepoOverride, setGraphRepoOverride] = useState<string | null>(null)
  const graphRepoOverrideRef = useRef(graphRepoOverride)
  graphRepoOverrideRef.current = graphRepoOverride

  const commitsSeqRef = useRef(0)
  const lastCommitsRepoKeyRef = useRef('')

  const clearCommits = useCallback(() => {
    lastCommitsRepoKeyRef.current = ''
    patch(createIdleCommitsState())
  }, [patch])

  const resetGraphState = useCallback(() => {
    setGraphRepoOverride(null)
    graphRepoOverrideRef.current = null
  }, [])

  /** 当前编辑器路径 → Graph 应对准的仓 key（优先已加载 repos 最长前缀） */
  const graphFocusFilePath = useCallback((): string => {
    const raw = String(optionsRef.current.graphFocusPath ?? '').trim()
    if (!raw) return ''
    const diff = parseGitDiffTabKey(raw)
    return normalizeGitPath(diff?.path ?? raw)
  }, [])

  const graphRepoKeyForFocus = useCallback((): string => {
    if (graphRepoOverrideRef.current !== null) {
      return normalizeGitPath(graphRepoOverrideRef.current)
    }
    const focus = graphFocusFilePath()
    if (!focus) return ''
    return optionsRef.current.repoPathForFile(focus) || focus
  }, [graphFocusFilePath])

  const refreshCommits = useCallback(
    async (limit = COMMITS_PAGE_LIMIT, force = false): Promise<void> => {
      const root = optionsRef.current.rootAbs.trim()
      const api = deps.getElectronApi()
      const repoKey = graphRepoKeyForFocus()
      const seq = ++commitsSeqRef.current
      if (!root || !api?.projectGitLog) {
        if (seq === commitsSeqRef.current) clearCommits()
        return
      }
      const projectGitLog = api.projectGitLog
      const current = stateRef.current
      if (
        !force &&
        repoKey === lastCommitsRepoKeyRef.current &&
        current.commits.length > 0 &&
        !current.commitsError
      ) {
        return
      }
      patch({ commitsLoading: true, commitsError: '' })
      try {
        const res = await projectGitLog(root, {
          limit,
          skip: 0,
          ...(repoKey ? { repoPath: repoKey } : {}),
        })
        if (seq !== commitsSeqRef.current) return
        if (!res.ok) {
          lastCommitsRepoKeyRef.current = ''
          patch({
            commits: [],
            commitsHasMore: false,
            commitsRepoPath: '',
            commitsRepoLabel: '',
            commitsRepoBranch: '',
            commitsError:
              res.error || translateCwText('codeWorkspace.gitMessages.commitsLoadFailed'),
          })
          return
        }
        if (!res.isRepo) {
          clearCommits()
          return
        }
        const commits = Array.isArray(res.commits)
          ? res.commits.map((c) => ({
              hash: String(c.hash || ''),
              shortHash: String(c.shortHash || ''),
              authorName: String(c.authorName || ''),
              authorEmail: String(c.authorEmail || ''),
              authoredAt: Number(c.authoredAt) || 0,
              subject: String(c.subject || ''),
            }))
          : []
        const repoPath = normalizeGitPath(String(res.repoPath ?? ''))
        patch({
          commits,
          commitsHasMore: Boolean(res.hasMore),
          commitsRepoPath: repoPath,
          commitsRepoLabel: String(res.label ?? '').trim(),
          commitsRepoBranch: String(res.branch ?? '').trim(),
          commitsError: '',
        })
        lastCommitsRepoKeyRef.current = repoKey
        optionsRef.current.prefetchBranches(repoPath)
      } catch (e) {
        if (seq !== commitsSeqRef.current) return
        lastCommitsRepoKeyRef.current = ''
        patch({
          commits: [],
          commitsHasMore: false,
          commitsRepoPath: '',
          commitsRepoLabel: '',
          commitsRepoBranch: '',
          commitsError: e instanceof Error ? e.message : String(e),
        })
      } finally {
        if (seq === commitsSeqRef.current) patch({ commitsLoading: false })
      }
    },
    [clearCommits, deps, graphRepoKeyForFocus, patch],
  )

  const refreshCommitsRef = useRef(refreshCommits)
  refreshCommitsRef.current = refreshCommits

  /** Graph 应对准的仓 key（跟随打开文件 / 手动覆盖） */
  const graphRepoKey = graphRepoKeyForFocus()

  /** 打开文件 / 切仓：Graph 跟随所属仓库（Vue 版为 watch，首次不触发） */
  const graphKeyInitializedRef = useRef(false)
  useEffect(() => {
    if (!graphKeyInitializedRef.current) {
      graphKeyInitializedRef.current = true
      return
    }
    if (!optionsRef.current.canRefresh()) return
    void refreshCommitsRef.current()
  }, [graphRepoKey])

  /**
   * Graph 标题仓库名：弹出仓库列表并切换 Graph 当前仓。
   */
  const openGraphRepoPicker = useCallback(
    (ev: CwPointerEvent) => {
      ev.preventDefault()
      ev.stopPropagation()
      const list = optionsRef.current.repos
      if (!list.length) {
        showMessage(
          translateCwText('codeWorkspace.gitMessages.noReposToSwitch'),
          'warning',
        )
        return
      }
      const current = normalizeGitPath(
        graphRepoOverrideRef.current !== null
          ? graphRepoOverrideRef.current
          : stateRef.current.commitsRepoPath,
      )
      const items: CwContextMenuItem[] = list.map((r) => {
        const pathKey = normalizeGitPath(r.path)
        const key = pathKey || GRAPH_ROOT_KEY
        const label = String(r.label || pathKey || '.').trim() || '.'
        const branchName = String(r.branch || '').trim()
        return {
          key,
          label: branchName ? `${label}  (${branchName})` : label,
          icon: 'common--nav--git-branch-line',
          disabled: pathKey === current,
        }
      })
      showCwContextMenu({
        x: ev.clientX,
        y: ev.clientY,
        anchorEl: ev.currentTarget instanceof Element ? ev.currentTarget : null,
        placement: 'bottom-start',
        items,
        onSelect: (menuKey) => {
          const next = menuKey === GRAPH_ROOT_KEY ? '' : normalizeGitPath(menuKey)
          graphRepoOverrideRef.current = next
          setGraphRepoOverride(next)
          void refreshCommitsRef.current(COMMITS_PAGE_LIMIT, true)
        },
      })
    },
    [],
  )

  /** 供 `useCodeWorkspaceGit` 做 checkout 乐观更新（Vue 版直接写 `commitsRepoBranch`） */
  const setCommitsRepoBranch = useCallback(
    (next: string) => {
      patch({ commitsRepoBranch: next })
    },
    [patch],
  )

  return {
    commits: state.commits,
    commitsLoading: state.commitsLoading,
    commitsError: state.commitsError,
    commitsHasMore: state.commitsHasMore,
    commitsRepoPath: state.commitsRepoPath,
    commitsRepoLabel: state.commitsRepoLabel,
    commitsRepoBranch: state.commitsRepoBranch,
    refreshCommits,
    clearCommits,
    resetGraphState,
    openGraphRepoPicker,
    setCommitsRepoBranch,
  }
}