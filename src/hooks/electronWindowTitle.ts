/**
 * Electron / 壳层窗口标题覆盖（React 等价实现，取代 shared 的 Vue 版本）。
 * 工作区页写入项目名，离开时清空；标题栏右侧操作同样在此注册。
 */
import { useSyncExternalStore } from 'react'
import type { CodeWorkspaceLayoutId } from '@zengchaowu/shared/functions/codeWorkspace/layoutTypes'
import { readBrowserHostFromGlobalThis } from '@zengchaowu/shared/functions/browser/readBrowserHost'

/** 工作区 titlebar 右侧操作（布局 / 对话栏 / 底栏 / 设置），在窗口按钮左侧 */
export interface ElectronTitleBarLayoutChrome {
  layoutId: CodeWorkspaceLayoutId
  setLayoutId: (id: CodeWorkspaceLayoutId) => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  chatOpen: boolean
  setChatOpen: (open: boolean) => void
  bottomOpen: boolean
  setBottomOpen: (open: boolean) => void
  /** 打开底栏并聚焦终端（已打开则仅聚焦） */
  openTerminal: () => void
  /** 切换底栏终端显隐 */
  toggleTerminal: () => void
  /** 打开编辑器设置（Settings 标签） */
  openEditorSettings: () => void
  /** 打开会话设置 */
  openConversationSettings: () => void
  /** 编辑器自动保存 */
  autoSaveEnabled: boolean
  autoSaveDelayMs: number
  setAutoSaveEnabled: (enabled: boolean) => void
  setAutoSaveDelayMs: (delayMs: number) => void
  /** 编辑器自动换行 */
  wordWrapEnabled: boolean
  setWordWrapEnabled: (enabled: boolean) => void
}

/** 默认窗口标题（产品名） */
let defaultWindowTitle = ''

/** 窗口标题覆盖；工作区页写入项目名，离开时清空 */
let windowTitleOverride: string | null = null

/** 当前注册的 titlebar 右侧操作 */
let titleBarLayoutChrome: ElectronTitleBarLayoutChrome | null = null

const titleListeners = new Set<() => void>()
const chromeListeners = new Set<() => void>()

function emit(listeners: Set<() => void>): void {
  for (const listener of listeners) listener()
}

/**
 * 同步 `document.title`：Electron 无边框窗的 OS 层标题（任务栏 / Dock 悬停预览 / 窗口菜单）
 * 由页面标题驱动。
 */
function applyDocumentTitle(): void {
  const doc = readBrowserHostFromGlobalThis().document as unknown as
    | { title: string }
    | undefined
  if (!doc) return
  const next = resolveWindowTitle()
  if (doc.title !== next) doc.title = next
}

/** 注入未进入项目时的窗口标题兜底（通常为产品名） */
export function configureElectronWindowTitle(opts: { defaultTitle: string }): void {
  defaultWindowTitle = String(opts.defaultTitle ?? '').trim()
  applyDocumentTitle()
}

/** 取当前默认窗口标题 */
export function getDefaultWindowTitle(): string {
  return defaultWindowTitle
}

/** 窗口标题：当前项目名优先，无项目时回落产品名（顶栏标题与系统窗口标题共用） */
export function resolveWindowTitle(): string {
  return windowTitleOverride?.trim() || defaultWindowTitle
}

/** 设置窗口标题覆盖；传 null 恢复默认标题 */
export function setElectronWindowTitleOverride(title: string | null): void {
  const next = title?.trim() || null
  if (windowTitleOverride === next) {
    // 值未变化时也要保证标题已应用
    applyDocumentTitle()
    return
  }
  windowTitleOverride = next
  applyDocumentTitle()
  emit(titleListeners)
}

/** 注册 / 清空 titlebar 右侧操作 */
export function setElectronTitleBarLayoutChrome(
  chrome: ElectronTitleBarLayoutChrome | null,
): void {
  if (titleBarLayoutChrome === chrome) return
  titleBarLayoutChrome = chrome
  emit(chromeListeners)
}

function subscribeTitle(listener: () => void): () => void {
  titleListeners.add(listener)
  return () => {
    titleListeners.delete(listener)
  }
}

function subscribeChrome(listener: () => void): () => void {
  chromeListeners.add(listener)
  return () => {
    chromeListeners.delete(listener)
  }
}

/** 当前窗口标题覆盖（订阅型；Vue 版为 `electronWindowTitleOverride` ref） */
export function useElectronWindowTitleOverride(): string | null {
  return useSyncExternalStore(
    subscribeTitle,
    () => windowTitleOverride,
    () => windowTitleOverride,
  )
}

/** 当前窗口标题（项目名优先，回退产品名；订阅型） */
export function useElectronWindowTitle(): string {
  return useSyncExternalStore(subscribeTitle, resolveWindowTitle, resolveWindowTitle)
}

/** 当前 titlebar 右侧操作（订阅型；Vue 版为 `electronTitleBarLayoutChrome` ref） */
export function useElectronTitleBarLayoutChrome(): ElectronTitleBarLayoutChrome | null {
  return useSyncExternalStore(
    subscribeChrome,
    () => titleBarLayoutChrome,
    () => titleBarLayoutChrome,
  )
}