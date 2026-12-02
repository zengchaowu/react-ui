/**
 * 代码工作区 Git 变更操作：discard / stage / unstage 的命令编排与错误文案
 * （React 版，对应 vue-ui `useCodeWorkspaceGitActions`）。
 */
import { useCallback, useRef } from 'react'
import { normalizeGitPath } from '@zengchaowu/shared/functions/git/gitPath'
import type { GitDiffTarget, GitDiscardKind } from '@zengchaowu/shared/functions/git/gitTypes'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import type { GitQuietRefreshOpts } from './useCodeWorkspaceGitStatus'
import { translateCwText } from '../i18n'
// 引入域文件以注册 codeWorkspace 文案，translateCwText 才能取到
import '../i18n/domains/codeWorkspace'

/** discard / stage 的结果 */
type GitMutationResult = { ok: true } | { ok: false; error: string }

export interface UseCodeWorkspaceGitActionsOptions {
  /** 工作区根路径（普通值，内部用 ref 镜像避免闭包过期） */
  rootAbs: string
  selectedDiff: GitDiffTarget | null
  resetDiff: () => void
  clearDiffCacheForPath: (path: string) => void
  clearDiffCacheInRepo: (repoPath: string) => void
  applyOptimisticStage: (
    op: 'stage' | 'unstage',
    stageOpts: { allInRepo: boolean; repoPath: string; paths: string[] },
  ) => void
  applyOptimisticDiscard: (filePath: string, kind: GitDiscardKind) => void
  refreshAfterMutation: (quietOpts: GitQuietRefreshOpts) => void
  repoPathForFile: (filePath: string) => string
  suppressWatcherGitRefresh: (ms: number) => void
}

/**
 * 代码工作区 Git 变更命令（Electron `projectGitDiscard` / `projectGitStage`）。
 *
 * @param options - 刷新与乐观更新回调
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceGitActions(
  options: UseCodeWorkspaceGitActionsOptions,
  deps: CodeWorkspaceElectronDeps,
) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 丢弃单文件变更后刷新状态；清除该路径 Diff 缓存 */
  const discardChanges = useCallback(
    async (
      filePath: string,
      kind: GitDiscardKind = 'unstaged',
    ): Promise<GitMutationResult> => {
      const path = normalizeGitPath(filePath)
      if (!path) {
        return { ok: false, error: translateCwText('codeWorkspace.gitMessages.invalidPath') }
      }
      const root = optionsRef.current.rootAbs.trim()
      if (!root) {
        return { ok: false, error: translateCwText('codeWorkspace.gitMessages.noWorkspace') }
      }
      const api = deps.getElectronApi()
      if (!api?.projectGitDiscard) {
        return {
          ok: false,
          error: translateCwText('codeWorkspace.gitMessages.needDesktopDiscard'),
        }
      }
      const projectGitDiscard = api.projectGitDiscard
      optionsRef.current.applyOptimisticDiscard(path, kind)
      const res = await projectGitDiscard(root, { path, kind })
      if (!res.ok) {
        optionsRef.current.refreshAfterMutation({
          repoPath: optionsRef.current.repoPathForFile(path) || path,
        })
        return {
          ok: false,
          error: res.error || translateCwText('codeWorkspace.gitMessages.discardFailed'),
        }
      }

      optionsRef.current.clearDiffCacheForPath(path)
      if (optionsRef.current.selectedDiff?.path === path) optionsRef.current.resetDiff()
      optionsRef.current.suppressWatcherGitRefresh(1_200)
      optionsRef.current.refreshAfterMutation({
        repoPath: optionsRef.current.repoPathForFile(path) || path,
      })
      return { ok: true }
    },
    [deps],
  )

  /** 暂存 / 取消暂存多文件后刷新 */
  const stagePaths = useCallback(
    async (
      filePaths: string[],
      op: 'stage' | 'unstage',
      stageOpts?: { allInRepo?: boolean; repoPath?: string },
    ): Promise<GitMutationResult> => {
      const allInRepo = stageOpts?.allInRepo === true
      const repoPath = String(stageOpts?.repoPath ?? '')
        .trim()
        .replace(/\\/g, '/')
        .replace(/^\/+|\/+$/g, '')
      const paths = allInRepo
        ? []
        : [...new Set(filePaths.map(normalizeGitPath).filter(Boolean))]
      if (!allInRepo && paths.length === 0) {
        return {
          ok: false,
          error: translateCwText('codeWorkspace.gitMessages.noFilesToOperate'),
        }
      }
      const root = optionsRef.current.rootAbs.trim()
      if (!root) {
        return { ok: false, error: translateCwText('codeWorkspace.gitMessages.noWorkspace') }
      }
      const api = deps.getElectronApi()
      if (!api?.projectGitStage) {
        return {
          ok: false,
          error: translateCwText('codeWorkspace.gitMessages.needDesktopStage'),
        }
      }
      const projectGitStage = api.projectGitStage

      // 乐观更新：列表立刻挪位，status 在后台校正
      optionsRef.current.applyOptimisticStage(op, { allInRepo, repoPath, paths })

      const res = await projectGitStage(root, {
        op,
        paths,
        allInRepo,
        repoPath,
      })
      const quietOpts: GitQuietRefreshOpts = allInRepo ? { repoPath } : { paths }
      if (!res.ok) {
        optionsRef.current.refreshAfterMutation(quietOpts)
        return {
          ok: false,
          error: res.error || translateCwText('codeWorkspace.gitMessages.stageFailed'),
        }
      }
      for (const path of paths) {
        optionsRef.current.clearDiffCacheForPath(path)
      }
      if (allInRepo) {
        optionsRef.current.clearDiffCacheInRepo(repoPath)
      }
      optionsRef.current.suppressWatcherGitRefresh(1_200)
      optionsRef.current.refreshAfterMutation(quietOpts)
      return { ok: true }
    },
    [deps],
  )

  return {
    discardChanges,
    stagePaths,
  }
}