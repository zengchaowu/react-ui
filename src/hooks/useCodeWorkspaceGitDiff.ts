/**
 * 代码工作区并排 Diff：缓存、选中与加载（React 版，对应 vue-ui `useCodeWorkspaceGitDiff`）。
 */
import { useCallback, useRef, useState } from 'react'
import type { GitDiffTarget } from '@zengchaowu/shared/functions/git/gitTypes'
import { normalizeGitPath, pathInRepoScope } from '@zengchaowu/shared/functions/git/gitPath'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { translateCwText } from '../i18n'
// 引入域文件以注册 codeWorkspace 文案，translateCwText 才能取到
import '../i18n/domains/codeWorkspace'

export type { CodeWorkspaceGitDiffSidesResult } from '@zengchaowu/shared/types/codeWorkspace/electronApi'

type GitDiffPayload = {
  original: string
  modified: string
  originalLabel: string
  modifiedLabel: string
}

/** 左右两侧 Diff 面板状态 */
interface GitDiffState {
  selectedDiff: GitDiffTarget | null
  diffOriginal: string
  diffModified: string
  diffOriginalLabel: string
  diffModifiedLabel: string
  diffLoading: boolean
  diffError: string
}

/** 默认左标签固定为 git 引用名，不参与文案翻译 */
const DEFAULT_DIFF_ORIGINAL_LABEL = 'HEAD'

function createInitialDiffState(): GitDiffState {
  return {
    selectedDiff: null,
    diffOriginal: '',
    diffModified: '',
    diffOriginalLabel: DEFAULT_DIFF_ORIGINAL_LABEL,
    diffModifiedLabel: translateCwText('codeWorkspace.gitMessages.workingTree'),
    diffLoading: false,
    diffError: '',
  }
}

/** 并排 Diff 缓存 key：根路径 + 文件 + 是否暂存区 */
function diffCacheKey(root: string, filePath: string, stagedFlag: boolean): string {
  return `${root}\0${normalizeGitPath(filePath)}\0${stagedFlag ? '1' : '0'}`
}

export interface UseCodeWorkspaceGitDiffOptions {
  rootAbs: string
}

/**
 * 代码工作区并排 Diff 状态与加载。
 *
 * @param options - 工作区根路径（普通值，内部用 ref 镜像避免闭包过期）
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceGitDiff(
  options: UseCodeWorkspaceGitDiffOptions,
  deps: CodeWorkspaceElectronDeps,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  const [state, setState] = useState<GitDiffState>(createInitialDiffState)
  const stateRef = useRef(state)
  stateRef.current = state

  const patch = useCallback((next: Partial<GitDiffState>) => {
    const merged = { ...stateRef.current, ...next }
    stateRef.current = merged
    setState(merged)
  }, [])

  /** 并排 Diff 结果缓存：未改文件切回 tab 时立刻展示（对齐 VS Code） */
  const diffSidesCacheRef = useRef(new Map<string, GitDiffPayload>())
  const diffSelectSeqRef = useRef(0)

  const clearDiffCache = useCallback(() => {
    diffSidesCacheRef.current.clear()
  }, [])

  /** 清除单文件两侧 Diff 缓存 */
  const clearDiffCacheForPath = useCallback((path: string) => {
    const p = normalizeGitPath(path)
    const cache = diffSidesCacheRef.current
    for (const key of [...cache.keys()]) {
      if (key.includes(`\0${p}\0`)) cache.delete(key)
    }
  }, [])

  /** 清除某个仓内的全部 Diff 缓存 */
  const clearDiffCacheInRepo = useCallback((repoPath: string) => {
    const cache = diffSidesCacheRef.current
    for (const key of [...cache.keys()]) {
      const filePath = key.split('\0')[1] || ''
      if (pathInRepoScope(filePath, repoPath)) cache.delete(key)
    }
  }, [])

  const applyDiffPayload = useCallback(
    (payload: GitDiffPayload) => {
      patch({
        diffOriginal: payload.original,
        diffModified: payload.modified,
        diffOriginalLabel: payload.originalLabel,
        diffModifiedLabel: payload.modifiedLabel,
        diffError: '',
        diffLoading: false,
      })
    },
    [patch],
  )

  const resetDiff = useCallback(() => {
    patch({
      selectedDiff: null,
      diffOriginal: '',
      diffModified: '',
      diffOriginalLabel: DEFAULT_DIFF_ORIGINAL_LABEL,
      diffModifiedLabel: translateCwText('codeWorkspace.gitMessages.workingTree'),
      diffError: '',
      diffLoading: false,
    })
  }, [patch])

  const selectDiff = useCallback(
    async (target: GitDiffTarget) => {
      const path = normalizeGitPath(String(target?.path ?? ''))
      if (!path) return

      const stagedFlag = target.staged === true
      const current = stateRef.current
      // 同一 Diff 已在展示：不重跑
      if (
        current.selectedDiff?.path === path &&
        current.selectedDiff?.staged === stagedFlag &&
        !current.diffLoading &&
        !current.diffError
      ) {
        return
      }

      patch({ selectedDiff: { path, staged: stagedFlag }, diffError: '' })

      const root = optionsRef.current.rootAbs.trim()
      if (!root) {
        patch({ diffLoading: false, diffError: translateCwText('codeWorkspace.gitMessages.noWorkspace') })
        return
      }

      const cacheKey = diffCacheKey(root, path, stagedFlag)
      const cached = diffSidesCacheRef.current.get(cacheKey)
      if (cached) {
        applyDiffPayload(cached)
        return
      }

      const api = deps.getElectronApi()
      if (!api?.projectGitDiffSides) {
        patch({
          diffLoading: false,
          diffError: translateCwText('codeWorkspace.gitMessages.needDesktopDiff'),
        })
        return
      }
      const diffSides = api.projectGitDiffSides

      const seq = ++diffSelectSeqRef.current
      // 切到无缓存的文件时先清空，避免短暂显示上一文件内容
      patch({ diffLoading: true, diffOriginal: '', diffModified: '' })

      try {
        const res = await diffSides(root, { path, staged: stagedFlag })
        if (seq !== diffSelectSeqRef.current) return
        if (!res.ok) {
          patch({
            diffError: res.error || translateCwText('codeWorkspace.gitMessages.diffLoadFailed'),
          })
          return
        }
        const payload: GitDiffPayload = {
          original: String(res.original ?? ''),
          modified: String(res.modified ?? ''),
          originalLabel: String(res.originalLabel || DEFAULT_DIFF_ORIGINAL_LABEL),
          modifiedLabel: String(
            res.modifiedLabel || translateCwText('codeWorkspace.gitMessages.workingTree'),
          ),
        }
        diffSidesCacheRef.current.set(cacheKey, payload)
        applyDiffPayload(payload)
      } catch (e) {
        if (seq !== diffSelectSeqRef.current) return
        patch({ diffError: e instanceof Error ? e.message : String(e) })
      } finally {
        if (seq === diffSelectSeqRef.current) patch({ diffLoading: false })
      }
    },
    [applyDiffPayload, deps, patch],
  )

  return {
    selectedDiff: state.selectedDiff,
    diffOriginal: state.diffOriginal,
    diffModified: state.diffModified,
    diffOriginalLabel: state.diffOriginalLabel,
    diffModifiedLabel: state.diffModifiedLabel,
    diffLoading: state.diffLoading,
    diffError: state.diffError,
    resetDiff,
    clearDiffCache,
    clearDiffCacheForPath,
    clearDiffCacheInRepo,
    selectDiff,
  }
}