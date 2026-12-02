import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  clampFloatingWindowBounds,
  type FloatingWindowBounds,
} from '@zengchaowu/shared/functions/ui/floatingWindowGeometry'
import { readBrowserHostFromGlobalThis } from '@zengchaowu/shared/functions/browser/readBrowserHost'
import { useCwFloatingWindowChrome } from '../../hooks/useCwFloatingWindowChrome'

/** `useCwFloatingWindowEntryPanel` 的尺寸与持久化配置 */
export interface UseCwFloatingWindowEntryPanelOptions {
  /** localStorage key；为空时不做持久化 */
  storageKey?: string
}

function readPanelViewport() {
  const host = readBrowserHostFromGlobalThis()
  return {
    width: host.innerWidth ?? 0,
    height: host.innerHeight ?? 0,
  }
}

function isEditableTarget(target: unknown): boolean {
  const closest = (target as { closest?: (selector: string) => unknown } | null)?.closest
  return (
    typeof closest === 'function' &&
    Boolean(closest('input, textarea, [contenteditable="true"]'))
  )
}

/**
 * 浮窗面板状态（React 版 `useBrowserFloatingWindowPanel`）：
 * 位置 / 尺寸 / 最大化 / 持久化 / 关闭快捷键 + 拖拽缩放手势。
 *
 * 与 Vue 版行为一致：视口、localStorage、键盘事件都经 `readBrowserHostFromGlobalThis()` 读取，
 * UI 结构与业务文案由组件层负责。
 */
export function useCwFloatingWindowEntryPanel(
  options: UseCwFloatingWindowEntryPanelOptions = {},
) {
  const minWidth = 560
  const minHeight = 420
  const defaultWidth = 780
  const defaultHeight = 560
  const viewportMargin = 24
  const persistDebounceMs = 260
  const storageKey = options.storageKey || undefined

  const [open, setOpen] = useState(false)
  /** 首次打开后才挂载面板内容，避免宿主启动时就加载重资源 */
  const [mountedOnce, setMountedOnce] = useState(false)
  const [mode, setMode] = useState<'normal' | 'maximized'>('normal')
  const modeRef = useRef(mode)
  modeRef.current = mode

  const getConstraints = useCallback(() => {
    const { width, height } = readPanelViewport()
    return {
      // 视口比最小宽高还小时以视口为准，避免浮窗溢出屏幕
      minWidth: Math.min(minWidth, width),
      minHeight: Math.min(minHeight, height),
      layerWidth: width,
      layerHeight: height,
      insetTop: 0,
      insetBottom: 0,
    }
  }, [])

  const defaultBounds = useCallback((): FloatingWindowBounds => {
    const { width: vw, height: vh } = readPanelViewport()
    const width = Math.max(minWidth, Math.min(defaultWidth, vw - viewportMargin * 2))
    const height = Math.max(minHeight, Math.min(defaultHeight, vh - viewportMargin * 2))
    return {
      x: Math.max(0, vw - width - viewportMargin),
      y: Math.max(0, vh - height - viewportMargin),
      width,
      height,
    }
  }, [])

  const readStoredBounds = useCallback((): FloatingWindowBounds | null => {
    if (!storageKey) return null
    try {
      const raw = readBrowserHostFromGlobalThis().localStorage?.getItem(storageKey) ?? null
      const parsed = JSON.parse(raw ?? 'null') as Record<string, unknown> | null
      if (!parsed) return null
      const { x, y, width, height } = parsed
      if (![x, y, width, height].every((value) => Number.isFinite(value))) return null
      return {
        x: Number(x),
        y: Number(y),
        width: Number(width),
        height: Number(height),
      }
    } catch {
      /* 读不到时用默认位置 */
      return null
    }
  }, [storageKey])

  const [bounds, setBounds] = useState<FloatingWindowBounds>(() =>
    clampFloatingWindowBounds(readStoredBounds() ?? defaultBounds(), getConstraints()),
  )

  const boundsRef = useRef(bounds)
  boundsRef.current = bounds
  /** 最大化前的窗口尺寸，还原时恢复 */
  const restoreBoundsRef = useRef<FloatingWindowBounds>({ ...bounds })

  const persistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const persistBounds = useCallback(() => {
    if (!storageKey) return
    try {
      readBrowserHostFromGlobalThis().localStorage?.setItem(
        storageKey,
        JSON.stringify(boundsRef.current),
      )
    } catch {
      /* 写不进去时这次拖拽仍然生效 */
    }
  }, [storageKey])

  const schedulePersist = useCallback(() => {
    if (!storageKey) return
    const host = readBrowserHostFromGlobalThis()
    if (persistTimerRef.current != null) host.clearTimeout?.(persistTimerRef.current)
    persistTimerRef.current =
      host.setTimeout?.(() => {
        persistTimerRef.current = null
        persistBounds()
      }, persistDebounceMs) ?? null
  }, [persistBounds, storageKey])

  const { gestureActive, onTitlePointerDown, onResizePointerDown } = useCwFloatingWindowChrome({
    bounds,
    mode,
    onFocus: () => {},
    onBoundsChange: (next) => {
      setBounds(next)
      schedulePersist()
    },
    getConstraints,
  })

  const maximized = mode === 'maximized'

  const shellStyle = useMemo(() => {
    if (maximized) {
      return { left: '0px', top: '0px', width: '100%', height: '100%' }
    }
    const { x, y, width, height } = bounds
    return {
      left: `${x}px`,
      top: `${y}px`,
      width: `${width}px`,
      height: `${height}px`,
    }
  }, [bounds, maximized])

  /** 打开面板：先把尺寸收敛回可视区，再记录「已挂载」 */
  const openPanel = useCallback(() => {
    setBounds(clampFloatingWindowBounds(boundsRef.current, getConstraints()))
    setMountedOnce(true)
    setOpen(true)
  }, [getConstraints])

  /** 关闭面板：只隐藏，保留挂载状态与内部连接 */
  const closePanel = useCallback(() => {
    setOpen(false)
    setMode('normal')
  }, [])

  /** 在最大化与还原之间切换 */
  const toggleMaximize = useCallback(() => {
    if (modeRef.current === 'maximized') {
      setMode('normal')
      setBounds(clampFloatingWindowBounds(restoreBoundsRef.current, getConstraints()))
      return
    }
    restoreBoundsRef.current = { ...boundsRef.current }
    setMode('maximized')
  }, [getConstraints])

  const openRef = useRef(open)
  openRef.current = open

  useEffect(() => {
    const host = readBrowserHostFromGlobalThis()

    /** 输入中（发消息 / 搜索）不响应 Esc，避免误关浮窗 */
    const onKeydown = (event: unknown) => {
      const keyboard = event as { key?: string; target?: unknown }
      if (keyboard.key !== 'Escape' || !openRef.current) return
      if (isEditableTarget(keyboard.target)) return
      setOpen(false)
      setMode('normal')
    }

    const onWindowResize = () => {
      if (modeRef.current === 'maximized') return
      setBounds((previous) => clampFloatingWindowBounds(previous, getConstraints()))
    }

    host.document?.addEventListener('keydown', onKeydown)
    host.window?.addEventListener('resize', onWindowResize)

    return () => {
      host.document?.removeEventListener('keydown', onKeydown)
      host.window?.removeEventListener('resize', onWindowResize)
      if (persistTimerRef.current != null) {
        host.clearTimeout?.(persistTimerRef.current)
        persistTimerRef.current = null
      }
    }
  }, [getConstraints])

  return {
    open,
    mountedOnce,
    mode,
    maximized,
    bounds,
    shellStyle,
    gestureActive,
    onTitlePointerDown,
    onResizePointerDown,
    openPanel,
    closePanel,
    toggleMaximize,
  }
}