/**
 * Electron 窗口外壳域：标题栏文案与布局开关按钮的回填。
 * 非 Electron 环境下这些调用是空实现。
 */
import { useEffect, useRef } from 'react'
import type { CodeWorkspaceLayoutId } from '@zengchaowu/shared/functions/codeWorkspace/layoutTypes'
import {
  setElectronTitleBarLayoutChrome,
  setElectronWindowTitleOverride,
} from './electronWindowTitle'

/** 编辑器偏好最小结构 */
export interface CodeWorkspaceWindowChromeEditorPrefs {
  autoSaveEnabled: boolean
  autoSaveDelayMs: number
  wordWrapEnabled: boolean
}

/**
 * 窗口外壳依赖（React 版：Vue 的 Ref 入参改为当前值 + setter）。
 */
export interface CodeWorkspaceWindowChromeDeps<P extends { name?: string }> {
  project: P | null
  layoutId: CodeWorkspaceLayoutId
  sidebarPanelOpen: boolean
  chatPanelOpen: boolean
  bottomPanelOpen: boolean
  editorPrefs: CodeWorkspaceWindowChromeEditorPrefs
  setLayoutId: (id: CodeWorkspaceLayoutId) => void
  /** 对应 Vue `sidebarPanelOpen.value = open` */
  setSidebarPanelOpen: (open: boolean) => void
  /** 对应 Vue `chatPanelOpen.value = open` */
  setChatPanelOpen: (open: boolean) => void
  /** 对应 Vue `bottomPanelOpen.value = open` */
  setBottomPanelOpen: (open: boolean) => void
  openTerminalPanel: () => void
  toggleTerminalPanel: () => void
  openEditorSettings: () => void
  openConversationSettings: () => void
  patchEditorPrefs: (patch: Partial<CodeWorkspaceWindowChromeEditorPrefs>) => void
}

/**
 * @param deps - 项目、布局状态与设置回填回调
 */
export function useCodeWorkspaceWindowChrome<P extends { name?: string }>(
  deps: CodeWorkspaceWindowChromeDeps<P>,
) {
  const depsRef = useRef(deps)
  depsRef.current = deps

  const projectName = deps.project?.name?.trim() || ''
  const hasProject = Boolean(deps.project)
  const { autoSaveEnabled, autoSaveDelayMs, wordWrapEnabled } = deps.editorPrefs

  // 项目名 → 窗口标题（Vue `watch(..., { immediate: true })`）
  useEffect(() => {
    setElectronWindowTitleOverride(projectName || null)
  }, [projectName])

  // 布局 / 面板 / 编辑器偏好 → titlebar 右侧操作（Vue 深度 watch）
  useEffect(() => {
    if (!hasProject) {
      setElectronTitleBarLayoutChrome(null)
      return
    }
    setElectronTitleBarLayoutChrome({
      layoutId: depsRef.current.layoutId,
      setLayoutId: (id: CodeWorkspaceLayoutId) => {
        depsRef.current.setLayoutId(id)
      },
      sidebarOpen: depsRef.current.sidebarPanelOpen,
      setSidebarOpen: (open: boolean) => {
        depsRef.current.setSidebarPanelOpen(open)
      },
      chatOpen: depsRef.current.chatPanelOpen,
      setChatOpen: (open: boolean) => {
        depsRef.current.setChatPanelOpen(open)
      },
      bottomOpen: depsRef.current.bottomPanelOpen,
      setBottomOpen: (open: boolean) => {
        depsRef.current.setBottomPanelOpen(open)
      },
      openTerminal: () => {
        depsRef.current.openTerminalPanel()
      },
      toggleTerminal: () => {
        depsRef.current.toggleTerminalPanel()
      },
      openEditorSettings: () => {
        depsRef.current.openEditorSettings()
      },
      openConversationSettings: () => {
        depsRef.current.openConversationSettings()
      },
      autoSaveEnabled,
      autoSaveDelayMs,
      setAutoSaveEnabled: (enabled: boolean) => {
        depsRef.current.patchEditorPrefs({ autoSaveEnabled: enabled })
      },
      setAutoSaveDelayMs: (delayMs: number) => {
        depsRef.current.patchEditorPrefs({ autoSaveDelayMs: delayMs })
      },
      wordWrapEnabled,
      setWordWrapEnabled: (enabled: boolean) => {
        depsRef.current.patchEditorPrefs({ wordWrapEnabled: enabled })
      },
    })
  }, [
    hasProject,
    deps.layoutId,
    deps.sidebarPanelOpen,
    deps.chatPanelOpen,
    deps.bottomPanelOpen,
    autoSaveEnabled,
    autoSaveDelayMs,
    wordWrapEnabled,
  ])

  // 卸载时复原窗口标题与 titlebar 操作
  useEffect(
    () => () => {
      setElectronWindowTitleOverride(null)
      setElectronTitleBarLayoutChrome(null)
    },
    [],
  )
}