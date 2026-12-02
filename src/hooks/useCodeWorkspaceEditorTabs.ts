/**
 * 编辑器标签栏：标题、未保存提示、关闭确认，以及 Agent 浏览器标签与主进程的同步。
 *
 * Vue `useCodeWorkspaceEditorTabs` 的 React 移植：
 * - `selectedPath` / `openEditorPaths` / `editorDirty` 入参改为普通值，回写走 `setSelectedPath` / `setOpenEditorPaths`
 * - `computed` → `useMemo`，`computed` 里会被回调读取的部分另存 ref 镜像（避免闭包过期）
 * - `nextTick` 复位「主进程同步中」标记 → 微任务复位
 */
import { useCallback, useMemo, useRef, useState } from 'react'

import { pathBasename } from '@zengchaowu/shared/functions/path/pathBasename'
import {
  agentBrowserTabTitle,
  isAgentBrowserTabKey,
  makeAgentBrowserTabKey,
  parseAgentBrowserTabKey,
  type AgentBrowserTabMeta,
} from '@zengchaowu/shared/functions/codeWorkspace/agentBrowserTab'
import {
  isSettingsTabKey,
  settingsTabTitle,
} from '@zengchaowu/shared/functions/codeWorkspace/settingsTab'
import {
  gitDiffTabTitle,
  isGitDiffTabKey,
  parseGitDiffTabKey,
} from '@zengchaowu/shared/functions/codeWorkspace/gitDiffTab'
import { showConfirmDialog } from '../components/CwConfirmDialog'
import { useCodeWorkspaceText } from '../i18n/domains/codeWorkspace'

/** 主进程 Agent 浏览器控制桥（由宿主注入） */
export type CodeWorkspaceAgentBrowserBridge = {
  agentBrowserControl?: (payload: {
    action: 'focusTab' | 'closeTab'
    tabId: string
  }) => unknown
}

export type UseCodeWorkspaceEditorTabsDeps = {
  /** 取 Electron 桥；非 Electron 环境返回 null */
  getElectronApi: () => CodeWorkspaceAgentBrowserBridge | null | undefined
}

export interface UseCodeWorkspaceEditorTabsOptions {
  selectedPath: string | null
  openEditorPaths: string[]
  editorDirty: boolean
  /** 回写当前选中路径（对应 Vue 的 `selectedPath.value = ...`） */
  setSelectedPath: (path: string | null) => void
  /** 回写已打开编辑器标签（对应 Vue 的 `openEditorPaths.value = ...`） */
  setOpenEditorPaths: (paths: string[]) => void
  closeOpenEditor: (path: string) => void
  closeOtherOpenEditors: (keepPath: string) => void
  closeOpenEditorsToTheRight: (path: string) => void
  closeAllOpenEditors: () => void
}

/**
 * 编辑器标签栏状态与关闭确认。
 *
 * @param options - 标签栏状态与关闭动作
 * @param deps - 宿主注入的 Electron 桥
 */
export function useCodeWorkspaceEditorTabs(
  options: UseCodeWorkspaceEditorTabsOptions,
  deps: UseCodeWorkspaceEditorTabsDeps = { getElectronApi: () => null },
) {
  const t = useCodeWorkspaceText()

  /** tabId → 网页元信息（供标签标题） */
  const [agentBrowserMetaByTabId, setAgentBrowserMetaByTabIdState] = useState<
    Record<string, AgentBrowserTabMeta>
  >({})
  const agentBrowserMetaRef = useRef(agentBrowserMetaByTabId)
  const setAgentBrowserMetaByTabId = useCallback(
    (next: Record<string, AgentBrowserTabMeta>) => {
      agentBrowserMetaRef.current = next
      setAgentBrowserMetaByTabIdState(next)
    },
    [],
  )

  /** 主进程 state 同步中：避免选中/关闭反向再调 IPC */
  const syncingAgentBrowserFromMainRef = useRef(false)

  const optionsRef = useRef(options)
  optionsRef.current = options
  const depsRef = useRef(deps)
  depsRef.current = deps

  const selectedPathRef = useRef(options.selectedPath)
  selectedPathRef.current = options.selectedPath
  const openEditorPathsRef = useRef(options.openEditorPaths)
  openEditorPathsRef.current = options.openEditorPaths

  const writeSelectedPath = useCallback((path: string | null) => {
    selectedPathRef.current = path
    optionsRef.current.setSelectedPath(path)
  }, [])

  const writeOpenEditorPaths = useCallback((paths: string[]) => {
    openEditorPathsRef.current = paths
    optionsRef.current.setOpenEditorPaths(paths)
  }, [])

  const agentBrowserTitleToken = useMemo(
    () => JSON.stringify(agentBrowserMetaByTabId),
    [agentBrowserMetaByTabId],
  )

  const activeSettingsTab = useMemo(
    () => isSettingsTabKey(options.selectedPath),
    [options.selectedPath],
  )
  const activeAgentBrowserTab = useMemo(
    () => isAgentBrowserTabKey(options.selectedPath),
    [options.selectedPath],
  )
  const activeGitDiffTab = useMemo(
    () => parseGitDiffTabKey(options.selectedPath),
    [options.selectedPath],
  )

  /** 当前未保存文件路径（供标签栏显示 *） */
  const editorDirtyPath = useMemo(() => {
    const path = options.selectedPath
    if (
      !options.editorDirty ||
      !path ||
      isGitDiffTabKey(path) ||
      isSettingsTabKey(path) ||
      isAgentBrowserTabKey(path)
    ) {
      return null
    }
    return path
  }, [options.editorDirty, options.selectedPath])
  const editorDirtyPathRef = useRef(editorDirtyPath)
  editorDirtyPathRef.current = editorDirtyPath

  const applyAgentBrowserState = useCallback(
    (
      payload: {
        activeTabId?: string | null
        tabs?: Array<{ tabId?: string; url?: string; title?: string }>
      } | null,
      applyOptions?: { focusActive?: boolean },
    ) => {
      const tabs = Array.isArray(payload?.tabs) ? payload!.tabs! : []
      const nextMeta: Record<string, AgentBrowserTabMeta> = {}
      const wantKeys: string[] = []
      for (const tab of tabs) {
        const tabId = String(tab?.tabId ?? '').trim()
        if (!tabId) continue
        const key = makeAgentBrowserTabKey(tabId)
        wantKeys.push(key)
        nextMeta[tabId] = {
          tabId,
          url: String(tab?.url ?? ''),
          title: String(tab?.title ?? ''),
        }
      }
      const prevOpenBrowser = openEditorPathsRef.current.filter((p) =>
        isAgentBrowserTabKey(p),
      )
      const newlyAdded = wantKeys.filter((k) => !prevOpenBrowser.includes(k))
      setAgentBrowserMetaByTabId(nextMeta)

      syncingAgentBrowserFromMainRef.current = true
      try {
        const keep = openEditorPathsRef.current.filter(
          (p) => !isAgentBrowserTabKey(p),
        )
        const merged = [...keep]
        for (const key of wantKeys) {
          if (!merged.includes(key)) merged.push(key)
        }
        writeOpenEditorPaths(
          merged.filter(
            (p) => !isAgentBrowserTabKey(p) || wantKeys.includes(p),
          ),
        )

        const activeId = String(payload?.activeTabId ?? '').trim()
        const currentPath = selectedPathRef.current
        const focus =
          applyOptions?.focusActive === true ||
          newlyAdded.length > 0 ||
          (isAgentBrowserTabKey(currentPath) &&
            !wantKeys.includes(String(currentPath)))
        if (focus && activeId) {
          writeSelectedPath(makeAgentBrowserTabKey(activeId))
        } else if (
          isAgentBrowserTabKey(currentPath) &&
          !wantKeys.includes(String(currentPath))
        ) {
          writeSelectedPath(wantKeys[wantKeys.length - 1] ?? null)
        }
      } finally {
        // Vue 用 nextTick 复位；React 侧同步 mutations 已完成，微任务复位等价
        queueMicrotask(() => {
          syncingAgentBrowserFromMainRef.current = false
        })
      }
    },
    [setAgentBrowserMetaByTabId, writeOpenEditorPaths, writeSelectedPath],
  )

  /** 选中 Agent 浏览器标签时同步主进程聚焦（主进程同步期间不反调 IPC） */
  const notifyAgentBrowserTabSelected = useCallback((path: string | null) => {
    const tabId = parseAgentBrowserTabKey(path)
    if (tabId && !syncingAgentBrowserFromMainRef.current) {
      void depsRef.current.getElectronApi()?.agentBrowserControl?.({
        action: 'focusTab',
        tabId,
      })
    }
  }, [])

  const editorTabTitle = useCallback((path: string): string => {
    if (isSettingsTabKey(path)) return settingsTabTitle()
    if (isAgentBrowserTabKey(path)) {
      const tabId = parseAgentBrowserTabKey(path)
      const meta = tabId ? agentBrowserMetaRef.current[tabId] : undefined
      return agentBrowserTabTitle(meta?.url, meta?.title)
    }
    if (isGitDiffTabKey(path)) return gitDiffTabTitle(path, pathBasename)
    return pathBasename(path)
  }, [])

  const closeAgentBrowserTabIfNeeded = useCallback((path: string) => {
    const browserTabId = parseAgentBrowserTabKey(path)
    if (browserTabId && !syncingAgentBrowserFromMainRef.current) {
      void depsRef.current.getElectronApi()?.agentBrowserControl?.({
        action: 'closeTab',
        tabId: browserTabId,
      })
    }
  }, [])

  /** 关闭的标签里若含未保存文件，二次确认后再关 */
  const confirmCloseDiscardingUnsaved = useCallback(
    async (closingPaths: string[]): Promise<boolean> => {
      const dirty = editorDirtyPathRef.current
      if (!dirty || !closingPaths.includes(dirty)) return true
      const result = await showConfirmDialog({
        title: t('codeWorkspace.fileOps.unsavedTitle'),
        message: t('codeWorkspace.fileOps.unsavedMessage', {
          name: pathBasename(dirty),
        }),
        confirmText: t('codeWorkspace.fileOps.close'),
        cancelText: t('codeWorkspace.fileOps.cancel'),
        confirmType: 'danger',
      })
      return result === 'confirm'
    },
    [t],
  )

  const closeOpenEditorWithConfirm = useCallback(
    async (path: string) => {
      if (!(await confirmCloseDiscardingUnsaved([path]))) return
      optionsRef.current.closeOpenEditor(path)
      closeAgentBrowserTabIfNeeded(path)
    },
    [confirmCloseDiscardingUnsaved, closeAgentBrowserTabIfNeeded],
  )

  const closeOtherOpenEditorsWithConfirm = useCallback(
    async (keepPath: string) => {
      const closing = openEditorPathsRef.current.filter((p) => p !== keepPath)
      if (!(await confirmCloseDiscardingUnsaved(closing))) return
      for (const p of closing) closeAgentBrowserTabIfNeeded(p)
      optionsRef.current.closeOtherOpenEditors(keepPath)
    },
    [confirmCloseDiscardingUnsaved, closeAgentBrowserTabIfNeeded],
  )

  const closeOpenEditorsToTheRightWithConfirm = useCallback(
    async (path: string) => {
      const list = openEditorPathsRef.current
      const idx = list.indexOf(path)
      const closing = idx < 0 ? [] : list.slice(idx + 1)
      if (!(await confirmCloseDiscardingUnsaved(closing))) return
      for (const p of closing) closeAgentBrowserTabIfNeeded(p)
      optionsRef.current.closeOpenEditorsToTheRight(path)
    },
    [confirmCloseDiscardingUnsaved, closeAgentBrowserTabIfNeeded],
  )

  const closeAllOpenEditorsWithConfirm = useCallback(async () => {
    if (!(await confirmCloseDiscardingUnsaved([...openEditorPathsRef.current]))) {
      return
    }
    for (const p of openEditorPathsRef.current.slice()) {
      closeAgentBrowserTabIfNeeded(p)
    }
    optionsRef.current.closeAllOpenEditors()
  }, [confirmCloseDiscardingUnsaved, closeAgentBrowserTabIfNeeded])

  return {
    agentBrowserMetaByTabId,
    setAgentBrowserMetaByTabId,
    agentBrowserTitleToken,
    activeSettingsTab,
    activeAgentBrowserTab,
    activeGitDiffTab,
    editorDirtyPath,
    applyAgentBrowserState,
    notifyAgentBrowserTabSelected,
    editorTabTitle,
    confirmCloseDiscardingUnsaved,
    closeOpenEditorWithConfirm,
    closeOtherOpenEditorsWithConfirm,
    closeOpenEditorsToTheRightWithConfirm,
    closeAllOpenEditorsWithConfirm,
  }
}