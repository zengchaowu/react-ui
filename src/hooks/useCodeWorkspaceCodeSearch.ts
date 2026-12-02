/**
 * 代码工作区侧栏「仓库搜索」：调用 Electron `projectCodeSearch`（ripgrep）。
 *
 * Vue `useCodeWorkspaceCodeSearch` 的 React 移植：ref 改为 state（写入口 setXxx），
 * 入参 `project` 改为普通值并用 ref 镜像，避免异步回调读到过期项目。
 */
import { useCallback, useRef, useState } from 'react'
import {
  projectUsesDisk,
  projectViewerLocalRootPath,
} from '@zengchaowu/shared/functions/im/imCodeProjectPath'
import type {
  CodeWorkspaceCodeSearchResult,
  CodeWorkspaceElectronDeps,
} from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import { showMessage } from '../utils/appMessage'
import { useCodeWorkspaceText } from '../i18n/domains/codeWorkspace'

export type { CodeWorkspaceCodeSearchResult }

export type CodeWorkspaceSearchHit = {
  path: string
  line: number
  preview: string
}

/** 仅需具备机器绑定与本地根路径的项目对象 */
type CodeWorkspaceDiskProject = NonNullable<
  Parameters<typeof projectUsesDisk>[0]
>

export interface UseCodeWorkspaceCodeSearchOptions<
  P extends CodeWorkspaceDiskProject,
> {
  /** 项目（读取本机根路径） */
  project: P | null
}

/**
 * @param options - 项目（读取本机根路径）
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceCodeSearch<P extends CodeWorkspaceDiskProject>(
  options: UseCodeWorkspaceCodeSearchOptions<P>,
  deps: CodeWorkspaceElectronDeps,
) {
  const t = useCodeWorkspaceText()

  const [query, setQuery] = useState('')
  const [glob, setGlob] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchedOnce, setSearchedOnce] = useState(false)
  const [error, setError] = useState('')
  const [hits, setHits] = useState<CodeWorkspaceSearchHit[]>([])
  const [truncated, setTruncated] = useState(false)
  const [hitCount, setHitCount] = useState(0)

  const projectRef = useRef(options.project)
  projectRef.current = options.project
  const queryRef = useRef(query)
  queryRef.current = query
  const globRef = useRef(glob)
  globRef.current = glob

  const runSearch = useCallback(async () => {
    const q = queryRef.current.trim()
    if (!q) {
      showMessage(t('codeWorkspace.searchMessage.emptyQuery'), 'warning')
      return
    }
    const p = projectRef.current
    if (!p || !projectUsesDisk(p)) {
      showMessage(t('codeWorkspace.searchMessage.bindProject'), 'warning')
      return
    }
    const root = projectViewerLocalRootPath(p)
    if (!root) {
      showMessage(t('codeWorkspace.searchMessage.noRoot'), 'warning')
      return
    }
    const api = deps.getElectronApi()
    if (!api?.projectCodeSearch) {
      showMessage(t('codeWorkspace.searchMessage.needLatestDesktop'), 'error')
      return
    }

    setSearching(true)
    setError('')
    setSearchedOnce(true)
    try {
      const res = await api.projectCodeSearch({
        rootAbsPath: root,
        query: q,
        glob: globRef.current.trim() || undefined,
        maxResults: 80,
        caseInsensitive: true,
      })
      if (!res.ok) {
        setHits([])
        setHitCount(0)
        setTruncated(false)
        setError(res.error || t('codeWorkspace.searchMessage.failed'))
        return
      }
      const nextHits: CodeWorkspaceSearchHit[] = Array.isArray(res.hits)
        ? res.hits.map((h) => ({
            path: String(h.path ?? ''),
            line: Number(h.line) || 0,
            preview: String(h.preview ?? ''),
          }))
        : []
      setHits(nextHits)
      setHitCount(Number(res.hitCount) || nextHits.length)
      setTruncated(Boolean(res.truncated))
    } catch (e) {
      setHits([])
      setHitCount(0)
      setTruncated(false)
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setSearching(false)
    }
  }, [deps, t])

  const clearResults = useCallback(() => {
    setHits([])
    setHitCount(0)
    setTruncated(false)
    setSearchedOnce(false)
    setError('')
  }, [])

  return {
    query,
    setQuery,
    glob,
    setGlob,
    searching,
    setSearching,
    searchedOnce,
    setSearchedOnce,
    error,
    setError,
    hits,
    setHits,
    truncated,
    setTruncated,
    hitCount,
    setHitCount,
    runSearch,
    clearResults,
  }
}