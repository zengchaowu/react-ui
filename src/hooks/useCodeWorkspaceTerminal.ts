﻿/**
 * 代码工作区交互式终端：tab 管理、xterm 会话与主进程 PTY 同步。
 *
 * xterm 由宿主通过 `deps` 注入，库内不直接依赖 `@xterm/*`。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { CodeWorkspaceElectronDeps } from '@zengchaowu/shared/types/codeWorkspace/electronApi'
import {
  TERMINAL_SHELL_PREF_KEY,
  allocateTabTitle,
  createTerminalTabId,
  resolveTerminalTheme,
  scheduleTerminalFit,
  type CodeWorkspaceTerminalShellOption,
  type CodeWorkspaceTerminalTab,
} from '@zengchaowu/shared/functions/terminal/terminalUtils'
import { useCodeWorkspaceText } from '../i18n/domains/codeWorkspace'

/** xterm 终端实例用到的最小接口 */
export type CodeWorkspaceXtermTerminal = {
  rows: number
  cols: number
  open(el: HTMLElement): void
  write(data: string): void
  focus(): void
  dispose(): void
  loadAddon(addon: unknown): void
  onData(cb: (data: string) => void): void
}

/** xterm FitAddon 的最小接口 */
export type CodeWorkspaceXtermFitAddon = { fit(): void }

/** xterm 主题（CSS 变量解析出的颜色） */
export type CodeWorkspaceXtermTheme = Record<string, string>

/** xterm 构造参数（主题等由调用方透传） */
export type CodeWorkspaceXtermOptions = {
  cursorBlink?: boolean
  fontSize?: number
  fontFamily?: string
  theme?: CodeWorkspaceXtermTheme
  scrollback?: number
  allowTransparency?: boolean
}

export type CodeWorkspaceTerminalDeps = CodeWorkspaceElectronDeps & {
  /** 创建终端实例（宿主注入 `new Terminal(...)`） */
  createTerminal: (options: CodeWorkspaceXtermOptions) => CodeWorkspaceXtermTerminal
  /** 创建 FitAddon（宿主注入 `new FitAddon()`） */
  createFitAddon: () => CodeWorkspaceXtermFitAddon
}

/** 终端 hook 入参（React 版：Vue 的 Ref 入参改为当前值） */
export interface CodeWorkspaceTerminalOptions {
  projectRoot: string | null
  /** 聚焦信号；值变化即重新 fit 并聚焦当前终端 */
  focusSignal: number
}

interface TerminalSessionRuntime {
  terminal: CodeWorkspaceXtermTerminal
  fitAddon: CodeWorkspaceXtermFitAddon
  container: HTMLElement
  removeDataListener?: () => void
  removeExitListener?: () => void
}

/**
 * @param options - 工作区根路径与聚焦信号
 * @param deps - 宿主注入的 Electron 桥与 xterm 构造器
 */
export function useCodeWorkspaceTerminal(
  options: CodeWorkspaceTerminalOptions,
  deps: CodeWorkspaceTerminalDeps,
) {
  const t = useCodeWorkspaceText()
  const tRef = useRef(t)
  tRef.current = t

  const optionsRef = useRef(options)
  optionsRef.current = options

  const depsRef = useRef(deps)
  depsRef.current = deps

  const api = deps.getElectronApi()
  const apiRef = useRef(api)
  apiRef.current = api

  const isElectronTerminal = Boolean(api?.isElectron && api.terminalSpawn)
  const isElectronTerminalRef = useRef(isElectronTerminal)
  isElectronTerminalRef.current = isElectronTerminal

  const [tabs, setTabsState] = useState<CodeWorkspaceTerminalTab[]>([])
  const tabsRef = useRef(tabs)

  const [activeTabId, setActiveTabIdState] = useState<string | null>(null)
  const activeTabIdRef = useRef(activeTabId)

  const [shellOptions, setShellOptionsState] = useState<
    CodeWorkspaceTerminalShellOption[]
  >([])
  const shellOptionsRef = useRef(shellOptions)

  const [selectedShellId, setSelectedShellIdState] = useState('')
  const selectedShellIdRef = useRef(selectedShellId)

  const [hostRefs, setHostRefsState] = useState<Map<string, HTMLElement>>(
    () => new Map(),
  )
  const hostRefsRef = useRef(hostRefs)

  const sessionsRef = useRef<Map<string, TerminalSessionRuntime>>(new Map())
  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const disposedRef = useRef(false)

  const activeTab = tabs.find((item) => item.id === activeTabId) ?? null
  const showShellPicker = shellOptions.length > 1
  const shellDropdownItems = shellOptions.map((item) => ({
    value: item.id,
    label: item.label,
    selected: item.id === selectedShellId,
  }))

  /** 状态与 ref 镜像同步更新，保证 async 流程读到即时值 */
  function commitTabs(next: CodeWorkspaceTerminalTab[]) {
    tabsRef.current = next
    setTabsState(next)
  }

  function commitActiveTabId(next: string | null) {
    activeTabIdRef.current = next
    setActiveTabIdState(next)
  }

  function commitShellOptions(next: CodeWorkspaceTerminalShellOption[]) {
    shellOptionsRef.current = next
    setShellOptionsState(next)
  }

  function commitSelectedShellId(next: string) {
    selectedShellIdRef.current = next
    setSelectedShellIdState(next)
  }

  function commitHostRefs(next: Map<string, HTMLElement>) {
    hostRefsRef.current = next
    setHostRefsState(next)
  }

  function shellLabelForId(shellId?: string | null): string {
    const id = String(shellId ?? '').trim()
    if (!id) return tRef.current('codeWorkspace.terminal.defaultTitle')
    return (
      shellOptionsRef.current.find((item) => item.id === id)?.label ??
      tRef.current('codeWorkspace.terminal.defaultTitle')
    )
  }

  function selectShell(shellId: string) {
    if (!shellOptionsRef.current.some((item) => item.id === shellId)) return
    commitSelectedShellId(shellId)
    try {
      localStorage.setItem(TERMINAL_SHELL_PREF_KEY, shellId)
    } catch {
      /* ignore */
    }
  }

  async function loadShellOptions() {
    const current = apiRef.current
    if (!current?.terminalListShells) return
    const result = await current.terminalListShells()
    if (!result?.ok || !result.shells?.length) return
    commitShellOptions(result.shells)
    let stored: string | null = null
    try {
      stored = localStorage.getItem(TERMINAL_SHELL_PREF_KEY)
    } catch {
      stored = null
    }
    const preferred = [stored, result.defaultId, result.shells[0]?.id].find(
      (id) => id && result.shells.some((item) => item.id === id),
    )
    commitSelectedShellId(preferred ?? result.shells[0]?.id ?? '')
  }

  function resolveTabShellId(tabId: string): string | undefined {
    const tab = tabsRef.current.find((item) => item.id === tabId)
    const candidate = tab?.shellId ?? selectedShellIdRef.current
    if (!candidate) return undefined
    if (shellOptionsRef.current.some((item) => item.id === candidate)) {
      return candidate
    }
    return selectedShellIdRef.current || undefined
  }

  function setHostRefImpl(tabId: string, el: HTMLElement | null) {
    const prev = hostRefsRef.current.get(tabId) ?? null
    if (prev === el) return
    if (!el && !hostRefsRef.current.has(tabId)) return
    const next = new Map(hostRefsRef.current)
    if (el) next.set(tabId, el)
    else next.delete(tabId)
    commitHostRefs(next)
  }

  /** ref 回调需要稳定引用，否则每次渲染都会触发 detach / attach */
  const setHostRefHandlerRef = useRef(setHostRefImpl)
  setHostRefHandlerRef.current = setHostRefImpl
  const setHostRef = useCallback((tabId: string, el: HTMLElement | null) => {
    setHostRefHandlerRef.current(tabId, el)
  }, [])

  function patchTab(tabId: string, patch: Partial<CodeWorkspaceTerminalTab>) {
    commitTabs(
      tabsRef.current.map((item) =>
        item.id === tabId ? { ...item, ...patch } : item,
      ),
    )
  }

  function disposeSession(tabId: string) {
    const runtime = sessionsRef.current.get(tabId)
    if (!runtime) return
    sessionsRef.current.delete(tabId)
    runtime.removeDataListener?.()
    runtime.removeExitListener?.()
    runtime.terminal.dispose()
    void apiRef.current?.terminalKill?.({ sessionId: tabId })
  }

  function disposeAllSessions() {
    disposedRef.current = true
    resizeObserverRef.current?.disconnect()
    resizeObserverRef.current = null
    for (const tabId of [...sessionsRef.current.keys()]) {
      disposeSession(tabId)
    }
  }

  async function syncPtySize(tabId: string) {
    const runtime = sessionsRef.current.get(tabId)
    const root = optionsRef.current.projectRoot?.trim()
    const current = apiRef.current
    if (!runtime || !root || !current?.terminalResize) return
    runtime.fitAddon.fit()
    if (runtime.terminal.rows < 2 || runtime.terminal.cols < 2) return
    await current.terminalResize({
      sessionId: tabId,
      cols: runtime.terminal.cols,
      rows: runtime.terminal.rows,
    })
  }

  async function syncActivePtySize() {
    const id = activeTabIdRef.current
    if (!id) return
    await syncPtySize(id)
  }

  async function spawnTab(tabId: string) {
    const current = apiRef.current
    const el = hostRefsRef.current.get(tabId)
    const root = optionsRef.current.projectRoot?.trim()
    if (!el || !root || !current?.terminalSpawn) return

    patchTab(tabId, { spawnError: null })
    disposeSession(tabId)
    disposedRef.current = false

    const theme = resolveTerminalTheme(el)
    el.style.backgroundColor = theme.background

    const terminal = depsRef.current.createTerminal({
      cursorBlink: true,
      fontSize: 13,
      fontFamily: 'Consolas, "Courier New", monospace',
      theme,
      scrollback: 5000,
      allowTransparency: false,
    })
    const fitAddon = depsRef.current.createFitAddon()
    terminal.loadAddon(fitAddon)
    terminal.open(el)

    const removeDataListener = current.onTerminalData?.((payload) => {
      if (payload.sessionId !== tabId) return
      if (payload.data) terminal.write(payload.data)
    })
    const removeExitListener = current.onTerminalExit?.((payload) => {
      if (payload.sessionId !== tabId) return
      const label =
        payload.exitCode != null
          ? tRef.current('codeWorkspace.terminal.exitedWithCode', {
              code: payload.exitCode,
            })
          : tRef.current('codeWorkspace.terminal.exited')
      terminal.write(`\r\n\x1b[90m[${label}]\x1b[0m\r\n`)
    })

    sessionsRef.current.set(tabId, {
      terminal,
      fitAddon,
      container: el,
      removeDataListener,
      removeExitListener,
    })

    scheduleTerminalFit(() => {
      void syncPtySize(tabId)
    })

    terminal.onData((data) => {
      void apiRef.current?.terminalWrite?.({ sessionId: tabId, data })
    })

    const shellId = resolveTabShellId(tabId)

    const result = await current.terminalSpawn({
      sessionId: tabId,
      projectRoot: root,
      cols: Math.max(terminal.cols, 80),
      rows: Math.max(terminal.rows, 24),
      ...(shellId ? { shellId } : {}),
    })
    if (disposedRef.current || !sessionsRef.current.has(tabId)) return
    if (!result?.ok) {
      patchTab(tabId, {
        spawnError:
          result?.error?.trim() ||
          tRef.current('codeWorkspace.terminal.spawnFailed'),
      })
      return
    }

    const title = allocateTabTitle(
      result.shell,
      tabsRef.current.filter((item) => item.id !== tabId),
    )
    patchTab(tabId, {
      title,
      shell: result.shell,
      shellId: result.shellId ?? shellId,
      spawnError: null,
    })

    scheduleTerminalFit(() => {
      void syncPtySize(tabId)
    })

    if (activeTabIdRef.current === tabId) {
      terminal.focus()
    }
  }

  async function ensureTabSpawned(tabId: string) {
    if (sessionsRef.current.has(tabId)) {
      scheduleTerminalFit(() => {
        void syncPtySize(tabId)
        if (activeTabIdRef.current === tabId) {
          sessionsRef.current.get(tabId)?.terminal.focus()
        }
      })
      return
    }
    await spawnTab(tabId)
  }

  function addTab(select = true, shellId?: string): string {
    const id = createTerminalTabId()
    const resolvedShellId = shellId ?? selectedShellIdRef.current
    commitTabs([
      ...tabsRef.current,
      {
        id,
        title: shellLabelForId(resolvedShellId),
        shellId: resolvedShellId || undefined,
        spawnError: null,
      },
    ])
    if (select) commitActiveTabId(id)
    queueMicrotask(() => {
      void ensureTabSpawned(id)
    })
    return id
  }

  function selectTab(tabId: string) {
    if (!tabsRef.current.some((item) => item.id === tabId)) return
    commitActiveTabId(tabId)
    queueMicrotask(() => {
      void ensureTabSpawned(tabId)
    })
  }

  function closeTab(tabId: string) {
    const idx = tabsRef.current.findIndex((item) => item.id === tabId)
    if (idx < 0) return
    disposeSession(tabId)
    const nextTabs = tabsRef.current.filter((item) => item.id !== tabId)
    commitTabs(nextTabs)
    const nextHostRefs = new Map(hostRefsRef.current)
    nextHostRefs.delete(tabId)
    commitHostRefs(nextHostRefs)
    if (activeTabIdRef.current !== tabId) return
    if (nextTabs.length === 0) {
      commitActiveTabId(null)
      return
    }
    const neighbor = nextTabs[Math.min(idx, nextTabs.length - 1)]
    commitActiveTabId(neighbor?.id ?? null)
    if (neighbor) {
      queueMicrotask(() => {
        void ensureTabSpawned(neighbor.id)
      })
    }
  }

  function respawnActiveTab() {
    const id = activeTabIdRef.current
    if (!id) return
    void spawnTab(id)
  }

  function bootstrapTabs() {
    if (!isElectronTerminalRef.current || !optionsRef.current.projectRoot?.trim()) return
    if (tabsRef.current.length === 0) {
      addTab(true)
      return
    }
    for (const tab of tabsRef.current) {
      queueMicrotask(() => {
        void ensureTabSpawned(tab.id)
      })
    }
  }

  // 挂载：创建 ResizeObserver、拉取 shell 列表并落地初始 tab；卸载时销毁全部会话
  useEffect(() => {
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserverRef.current = new ResizeObserver(() => {
        scheduleTerminalFit(() => {
          void syncActivePtySize()
        })
      })
    }
    void loadShellOptions()
    bootstrapTabs()
    return () => {
      disposeAllSessions()
    }
  }, [])

  // 项目根变化：销毁旧会话并按新根重建
  const prevProjectRootRef = useRef(options.projectRoot?.trim() || '')
  useEffect(() => {
    const root = options.projectRoot?.trim() || ''
    const prev = prevProjectRootRef.current
    prevProjectRootRef.current = root
    if (!root || root === prev) return
    if (!isElectronTerminalRef.current) return
    disposeAllSessions()
    commitTabs([])
    commitActiveTabId(null)
    disposedRef.current = false
    bootstrapTabs()
  }, [options.projectRoot])

  // 当前 tab 变化：确保已建立会话
  useEffect(() => {
    if (!activeTabId) return
    queueMicrotask(() => {
      void ensureTabSpawned(activeTabId)
    })
  }, [activeTabId])

  // 聚焦信号：重新 fit 并聚焦
  const prevFocusSignalRef = useRef(options.focusSignal)
  useEffect(() => {
    if (options.focusSignal === prevFocusSignalRef.current) return
    prevFocusSignalRef.current = options.focusSignal
    scheduleTerminalFit(() => {
      void syncActivePtySize()
      const id = activeTabIdRef.current
      if (id) sessionsRef.current.get(id)?.terminal.focus()
    })
  }, [options.focusSignal])

  // 当前 tab 宿主元素变化：切换 ResizeObserver 监听目标
  useEffect(() => {
    resizeObserverRef.current?.disconnect()
    const el = activeTabId ? hostRefs.get(activeTabId) : null
    if (el && resizeObserverRef.current) resizeObserverRef.current.observe(el)
  }, [activeTabId, hostRefs])

  // 宿主元素出现但会话尚未建立：补建会话
  useEffect(() => {
    const id = activeTabIdRef.current
    if (!id || sessionsRef.current.has(id)) return
    if (hostRefs.has(id)) void ensureTabSpawned(id)
  }, [hostRefs])

  return {
    isElectronTerminal,
    tabs,
    activeTabId,
    activeTab,
    showShellPicker,
    shellDropdownItems,
    selectedShellId,
    setHostRef,
    addTab,
    selectTab,
    selectShell,
    closeTab,
    respawn: respawnActiveTab,
  }
}