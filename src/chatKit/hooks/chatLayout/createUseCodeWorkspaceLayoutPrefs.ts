import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ImProject } from '@zengchaowu/shared/types/im-code-project'
import type { DexieDatabase } from '@zengchaowu/shared/functions/storage/useDexieShortcuts'
import type { CodeWorkspaceLayoutId } from '@zengchaowu/shared/functions/codeWorkspace/layoutTypes'
import {
  DEFAULT_CODE_PROJECT_LOCAL_PREFS,
  imDbGetCodeProjectPrefs,
  imDbUpsertCodeProjectPrefs,
} from '@zengchaowu/shared/functions/codeWorkspace/codeProjectPrefs'
import {
  projectUsesDisk,
  projectViewerLocalRootPath,
} from '@zengchaowu/shared/functions/im/imCodeProjectPath'
import { chatShellImmersiveMode } from '../../lib/chatShellState'

/** 站点注入：登录态与本地 IM 缓存实例 */
export interface UseCodeWorkspaceLayoutPrefsDeps {
  getAuthSub: () => string | null
  getAdminImDb: (uid: string | null) => Promise<DexieDatabase | null>
}

export interface UseCodeWorkspaceLayoutPrefsOptions {
  /** 当前项目 ID（对应 Vue `projectId.value`） */
  projectId: string
  /** 当前项目（对应 Vue `project.value`） */
  project: ImProject | null
  /** 切换布局前的粘合回调（如关闭房间聊天 sheet） */
  onBeforeLayoutChange?: () => void
}

export interface CodeWorkspaceLayoutPrefs {
  layoutId: CodeWorkspaceLayoutId
  setLayoutId: (next: CodeWorkspaceLayoutId) => void
  codeResizeTreeFirstSize: string
  setCodeResizeTreeFirstSize: (next: string) => void
  codeResizeChatSize: string
  setCodeResizeChatSize: (next: string) => void
  codeResizeBottomSize: string
  setCodeResizeBottomSize: (next: string) => void
  chatPanelOpen: boolean
  setChatPanelOpen: (next: boolean) => void
  sidebarPanelOpen: boolean
  setSidebarPanelOpen: (next: boolean) => void
  bottomPanelOpen: boolean
  setBottomPanelOpen: (next: boolean) => void
  /** 打开终端时自增，供终端组件聚焦 */
  terminalFocusSignal: number
  /** 终端根目录：非磁盘项目为 null */
  codeWorkspaceTerminalRoot: string | null
  persistCodeProjectPrefs: (patch: {
    layoutId?: CodeWorkspaceLayoutId
    sidebarSize?: string
    chatSize?: string
    chatOpen?: boolean
    sidebarOpen?: boolean
    bottomSize?: string
    bottomOpen?: boolean
  }) => Promise<void>
  loadCodeProjectPrefs: (id: string) => Promise<void>
  onIdeSizesCommit: () => void
  openTerminalPanel: () => void
  toggleTerminalPanel: () => void
}

/**
 * 代码工作区布局偏好域：布局 id、面板尺寸与开关的本地持久化，
 * 以及终端面板开关与终端根目录推导。站点只注入登录态与 Dexie 实例。
 *
 * 对应 Vue `createUseCodeWorkspaceLayoutPrefs`：
 * - Vue 的 `Ref` 入参改为当前值（`projectId` / `project`）
 * - Vue `watch(chatPanelOpen)` 等自动持久化改为在 setter 内持久化，
 *   避免 React 首次渲染时把默认值回写覆盖已存偏好
 * - `computed(codeWorkspaceTerminalRoot)` → `useMemo`
 */
export function createUseCodeWorkspaceLayoutPrefs(
  deps: UseCodeWorkspaceLayoutPrefsDeps,
) {
  return function useCodeWorkspaceLayoutPrefs(
    opts: UseCodeWorkspaceLayoutPrefsOptions,
  ): CodeWorkspaceLayoutPrefs {
    const optionsRef = useRef(opts)
    optionsRef.current = opts
    const depsRef = useRef(deps)
    depsRef.current = deps

    const [layoutId, setLayoutIdState] = useState<CodeWorkspaceLayoutId>(
      DEFAULT_CODE_PROJECT_LOCAL_PREFS.layoutId,
    )
    const [codeResizeTreeFirstSize, setCodeResizeTreeFirstSize] = useState(
      DEFAULT_CODE_PROJECT_LOCAL_PREFS.sidebarSize,
    )
    const [codeResizeChatSize, setCodeResizeChatSize] = useState(
      DEFAULT_CODE_PROJECT_LOCAL_PREFS.chatSize,
    )
    const [codeResizeBottomSize, setCodeResizeBottomSize] = useState(
      DEFAULT_CODE_PROJECT_LOCAL_PREFS.bottomSize,
    )
    const [chatPanelOpen, setChatPanelOpenState] = useState(
      DEFAULT_CODE_PROJECT_LOCAL_PREFS.chatOpen,
    )
    const [sidebarPanelOpen, setSidebarPanelOpenState] = useState(
      DEFAULT_CODE_PROJECT_LOCAL_PREFS.sidebarOpen,
    )
    const [bottomPanelOpen, setBottomPanelOpenState] = useState(
      DEFAULT_CODE_PROJECT_LOCAL_PREFS.bottomOpen,
    )
    const [terminalFocusSignal, setTerminalFocusSignal] = useState(0)

    /** 与 state 同步的镜像，供 setter 判断「值是否真的变了」（等价 Vue watch 只在变化时触发） */
    const layoutIdRef = useRef(layoutId)
    layoutIdRef.current = layoutId
    const chatPanelOpenRef = useRef(chatPanelOpen)
    chatPanelOpenRef.current = chatPanelOpen
    const sidebarPanelOpenRef = useRef(sidebarPanelOpen)
    sidebarPanelOpenRef.current = sidebarPanelOpen
    const bottomPanelOpenRef = useRef(bottomPanelOpen)
    bottomPanelOpenRef.current = bottomPanelOpen

    function applyPrefsToState(prefs: typeof DEFAULT_CODE_PROJECT_LOCAL_PREFS) {
      setLayoutIdState(prefs.layoutId)
      setCodeResizeTreeFirstSize(prefs.sidebarSize)
      setCodeResizeChatSize(prefs.chatSize)
      setCodeResizeBottomSize(prefs.bottomSize)
      setChatPanelOpenState(prefs.chatOpen)
      setSidebarPanelOpenState(prefs.sidebarOpen)
      setBottomPanelOpenState(prefs.bottomOpen)
    }

    const persistCodeProjectPrefs = useCallback(
      async (patch: {
        layoutId?: CodeWorkspaceLayoutId
        sidebarSize?: string
        chatSize?: string
        chatOpen?: boolean
        sidebarOpen?: boolean
        bottomSize?: string
        bottomOpen?: boolean
      }) => {
        const id = optionsRef.current.projectId
        if (!id) return
        const db = await depsRef.current.getAdminImDb(depsRef.current.getAuthSub())
        if (!db) return
        try {
          await imDbUpsertCodeProjectPrefs(db, id, patch)
        } catch (e) {
          console.warn('[ChatView] persistCodeProjectPrefs', e)
        }
      },
      [],
    )

    const loadCodeProjectPrefs = useCallback(async (id: string) => {
      const db = await depsRef.current.getAdminImDb(depsRef.current.getAuthSub())
      if (!db) {
        applyPrefsToState(DEFAULT_CODE_PROJECT_LOCAL_PREFS)
        return
      }
      try {
        applyPrefsToState(await imDbGetCodeProjectPrefs(db, id))
      } catch (e) {
        console.warn('[ChatView] loadCodeProjectPrefs', e)
        setLayoutIdState(DEFAULT_CODE_PROJECT_LOCAL_PREFS.layoutId)
      }
    }, [])

    const setLayoutId = useCallback(
      (next: CodeWorkspaceLayoutId) => {
        if (layoutIdRef.current === next) return
        layoutIdRef.current = next
        optionsRef.current.onBeforeLayoutChange?.()
        setLayoutIdState(next)
        void persistCodeProjectPrefs({ layoutId: next })
      },
      [persistCodeProjectPrefs],
    )

    /** 房间布局为沉浸模式（等价 Vue `watch(layoutId, { immediate: true })`） */
    useEffect(() => {
      chatShellImmersiveMode.value = layoutId === 'room'
    }, [layoutId])

    const setChatPanelOpen = useCallback(
      (next: boolean) => {
        if (chatPanelOpenRef.current === next) return
        chatPanelOpenRef.current = next
        setChatPanelOpenState(next)
        if (!optionsRef.current.projectId) return
        void persistCodeProjectPrefs({ chatOpen: next })
      },
      [persistCodeProjectPrefs],
    )

    const setSidebarPanelOpen = useCallback(
      (next: boolean) => {
        if (sidebarPanelOpenRef.current === next) return
        sidebarPanelOpenRef.current = next
        setSidebarPanelOpenState(next)
        if (!optionsRef.current.projectId) return
        void persistCodeProjectPrefs({ sidebarOpen: next })
      },
      [persistCodeProjectPrefs],
    )

    const setBottomPanelOpen = useCallback(
      (next: boolean) => {
        if (bottomPanelOpenRef.current === next) return
        bottomPanelOpenRef.current = next
        setBottomPanelOpenState(next)
        if (!optionsRef.current.projectId) return
        void persistCodeProjectPrefs({ bottomOpen: next })
      },
      [persistCodeProjectPrefs],
    )

    const onIdeSizesCommit = useCallback(() => {
      void persistCodeProjectPrefs({
        sidebarSize: codeResizeTreeFirstSize,
        chatSize: codeResizeChatSize,
        chatOpen: chatPanelOpen,
        sidebarOpen: sidebarPanelOpen,
        bottomSize: codeResizeBottomSize,
        bottomOpen: bottomPanelOpen,
      })
    }, [
      persistCodeProjectPrefs,
      codeResizeTreeFirstSize,
      codeResizeChatSize,
      chatPanelOpen,
      sidebarPanelOpen,
      codeResizeBottomSize,
      bottomPanelOpen,
    ])

    const openTerminalPanel = useCallback(() => {
      setBottomPanelOpen(true)
      setTerminalFocusSignal((n) => n + 1)
    }, [setBottomPanelOpen])

    const toggleTerminalPanel = useCallback(() => {
      if (bottomPanelOpen) {
        setBottomPanelOpen(false)
        return
      }
      openTerminalPanel()
    }, [bottomPanelOpen, setBottomPanelOpen, openTerminalPanel])

    const codeWorkspaceTerminalRoot = useMemo(() => {
      if (!projectUsesDisk(opts.project)) return null
      return projectViewerLocalRootPath(opts.project)?.trim() || null
    }, [opts.project])

    return {
      layoutId,
      setLayoutId,
      codeResizeTreeFirstSize,
      setCodeResizeTreeFirstSize,
      codeResizeChatSize,
      setCodeResizeChatSize,
      codeResizeBottomSize,
      setCodeResizeBottomSize,
      chatPanelOpen,
      setChatPanelOpen,
      sidebarPanelOpen,
      setSidebarPanelOpen,
      bottomPanelOpen,
      setBottomPanelOpen,
      terminalFocusSignal,
      codeWorkspaceTerminalRoot,
      persistCodeProjectPrefs,
      loadCodeProjectPrefs,
      onIdeSizesCommit,
      openTerminalPanel,
      toggleTerminalPanel,
    }
  }
}