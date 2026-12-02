/**
 * 代码工作区分支列表缓存与切换菜单（React 版，对应 vue-ui `useCodeWorkspaceGitBranches`）。
 */
import { useCallback, useRef } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import type { GitRepoGroup } from '@zengchaowu/shared/functions/git/gitTypes'
import { normalizeGitPath } from '@zengchaowu/shared/functions/git/gitPath'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { showCwContextMenu } from '../components/CwContextMenu/showCwContextMenu'
import type { CwContextMenuItem } from '../components/CwContextMenu/types'
import { showMessage } from '../utils/appMessage'
import { translateCwText } from '../i18n'
// 引入域文件以注册 codeWorkspace 文案，translateCwText 才能取到
import '../i18n/domains/codeWorkspace'

export type { CodeWorkspaceGitBranchesResult } from '@zengchaowu/shared/types/codeWorkspace/electronApi'

type GitBranchRow = { name: string; current: boolean; remote: boolean }
type BranchCacheEntry = {
  at: number
  current: string
  branches: GitBranchRow[]
  inflight: Promise<BranchCacheEntry | null> | null
}

type QuietRefreshOpts = { repoPath?: string; paths?: string[] }

/** 可接受的点击事件：React 合成事件或原生 MouseEvent（菜单定位只用坐标与锚点） */
type CwPointerEvent = ReactMouseEvent<Element> | MouseEvent

const BRANCH_CACHE_TTL_MS = 60_000

/** 分支缓存 key：仓相对路径（根仓 `__root__`） */
function branchCacheKey(repoPath: string): string {
  return normalizeGitPath(repoPath) || '__root__'
}

function buildBranchMenuItems(branches: GitBranchRow[]): CwContextMenuItem[] {
  const locals = branches.filter((b) => !b.remote)
  const remotes = branches.filter((b) => b.remote)
  const items: CwContextMenuItem[] = []
  for (const b of locals) {
    items.push({
      key: b.name,
      label: b.name,
      icon: 'common--nav--git-branch-line',
      selected: b.current,
    })
  }
  if (locals.length && remotes.length) {
    const last = items[items.length - 1]
    if (last) last.dividerAfter = true
  }
  for (const b of remotes) {
    items.push({
      key: b.name,
      label: b.name,
      icon: 'common--nav--git-branch-line',
    })
  }
  return items
}

export interface UseCodeWorkspaceGitBranchesOptions {
  /** 工作区根路径（普通值，内部用 ref 镜像避免闭包过期） */
  rootAbs: string
  /** 仓库列表（与 Vue 签名保持一致，本域未直接读取） */
  repos: GitRepoGroup[]
  refreshCommits: (limit?: number, force?: boolean) => void
  scheduleQuietRefresh: (opts: QuietRefreshOpts) => Promise<void>
  suppressWatcherGitRefresh: (ms: number) => void
  applyOptimisticCheckout: (repoPath: string, nextBranch: string) => void
}

/**
 * 代码工作区分支列表缓存与切换菜单。
 *
 * @param options - 工作区根路径与刷新回调
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceGitBranches(
  options: UseCodeWorkspaceGitBranchesOptions,
  deps: CodeWorkspaceElectronDeps,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 分支列表缓存：悬停预取 + 点击秒开。key = 仓相对路径（根仓 `__root__`） */
  const branchCacheRef = useRef(new Map<string, BranchCacheEntry>())

  const clearBranchCache = useCallback((repoPath?: string) => {
    if (repoPath == null) {
      branchCacheRef.current.clear()
      return
    }
    branchCacheRef.current.delete(branchCacheKey(repoPath))
  }, [])

  const ensureBranches = useCallback(
    async (repoPath: string, force = false): Promise<BranchCacheEntry | null> => {
      const root = optionsRef.current.rootAbs.trim()
      const api = deps.getElectronApi()
      if (!root || !api?.projectGitBranches) return null
      const projectGitBranches = api.projectGitBranches
      const cache = branchCacheRef.current
      const scope = normalizeGitPath(repoPath)
      const key = branchCacheKey(scope)
      const hit = cache.get(key)
      if (!force && hit?.inflight) {
        return hit.inflight
      }
      if (
        !force &&
        hit &&
        !hit.inflight &&
        hit.branches.length > 0 &&
        Date.now() - hit.at < BRANCH_CACHE_TTL_MS
      ) {
        return hit
      }

      const inflight = (async (): Promise<BranchCacheEntry | null> => {
        try {
          const params: { repoPath?: string } = {}
          if (scope) params.repoPath = scope
          const res = await projectGitBranches(root, params)
          if (!res.ok) return null
          const entry: BranchCacheEntry = {
            at: Date.now(),
            current: String(res.current || ''),
            branches: Array.isArray(res.branches) ? res.branches : [],
            inflight: null,
          }
          cache.set(key, entry)
          return entry
        } catch {
          const cur = cache.get(key)
          if (cur) cur.inflight = null
          return null
        }
      })()

      cache.set(key, {
        at: hit?.at ?? 0,
        current: hit?.current ?? '',
        branches: hit?.branches ?? [],
        inflight,
      })
      return inflight
    },
    [deps],
  )

  /** 悬停分支名时预取，点击时可秒开 */
  const prefetchBranches = useCallback(
    (repoPath: string) => {
      void ensureBranches(repoPath, false)
    },
    [ensureBranches],
  )

  /**
   * 点击分支名：弹出分支列表并 checkout（对齐 VS Code SCM）。
   *
   * @param repoPath 工作区相对仓路径；根仓传 ''
   * @param ev - 触发点击事件（用于菜单定位）
   */
  const openBranchPicker = useCallback(
    async (repoPath: string, ev: CwPointerEvent) => {
      const root = optionsRef.current.rootAbs.trim()
      const api = deps.getElectronApi()
      if (!root || !api?.projectGitBranches || !api?.projectGitCheckout) {
        showMessage(
          translateCwText('codeWorkspace.gitMessages.needDesktopBranch'),
          'warning',
        )
        return
      }
      const projectGitCheckout = api.projectGitCheckout
      ev.preventDefault()
      ev.stopPropagation()
      const scope = normalizeGitPath(repoPath)
      const x = ev.clientX
      const y = ev.clientY
      const anchor = ev.currentTarget instanceof Element ? ev.currentTarget : null

      const cache = branchCacheRef.current
      const key = branchCacheKey(scope)
      const cached = cache.get(key)
      const fresh =
        cached &&
        !cached.inflight &&
        cached.branches.length > 0 &&
        Date.now() - cached.at < BRANCH_CACHE_TTL_MS
          ? cached
          : null

      let entry = fresh
      if (!entry) {
        // 无缓存时先弹出「加载中」，避免点击后空白卡住
        const loadingMenu = showCwContextMenu({
          x,
          y,
          anchorEl: anchor,
          placement: 'bottom-start',
          items: [
            {
              key: '__loading__',
              label: translateCwText('codeWorkspace.gitMessages.loadingBranches'),
              disabled: true,
            },
          ],
        })
        entry = (await ensureBranches(scope, false)) ?? null
        loadingMenu.close()
        if (!entry || !entry.branches.length) {
          showMessage(
            translateCwText('codeWorkspace.gitMessages.branchesLoadFailed'),
            'error',
          )
          return
        }
      }

      const items = buildBranchMenuItems(entry.branches)
      if (!items.length) {
        showMessage(
          translateCwText('codeWorkspace.gitMessages.noBranchesToSwitch'),
          'warning',
        )
        return
      }

      showCwContextMenu({
        x,
        y,
        anchorEl: anchor,
        placement: 'bottom-start',
        items,
        onSelect: (branchName) => {
          void (async () => {
            const res = await projectGitCheckout(root, {
              branch: branchName,
              ...(scope ? { repoPath: scope } : {}),
            })
            if (!res.ok) {
              showMessage(
                res.error || translateCwText('codeWorkspace.gitMessages.checkoutFailed'),
                'error',
              )
              return
            }
            if (res.unchanged) return
            clearBranchCache(scope)
            optionsRef.current.suppressWatcherGitRefresh(2_000)
            optionsRef.current.applyOptimisticCheckout(scope, String(res.branch || branchName))
            // 只刷当前仓 + Graph，避免 refreshFull / refreshAfterMutation 扫全部 submodule
            void optionsRef.current.scheduleQuietRefresh({ repoPath: scope })
            optionsRef.current.refreshCommits(40, true)
          })()
        },
      })
    },
    [clearBranchCache, deps, ensureBranches],
  )

  return {
    openBranchPicker,
    prefetchBranches,
    clearBranchCache,
  }
}