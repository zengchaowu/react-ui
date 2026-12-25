import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import {
  clampFloatingLauncherPosition,
  readFloatingLauncherPosition,
  type FloatingLauncherPosition,
} from '@zengchaowu/shared/functions/ui/floatingLauncherGeometry'
import { readBrowserHostFromGlobalThis } from '@zengchaowu/shared/functions/browser/readBrowserHost'

/** 悬浮入口按钮默认边长（与组件 `h-12 w-12` 一致） */
const DEFAULT_LAUNCHER_SIZE = 48

/** `useCwFloatingLauncher` 的配置 */
export interface UseCwFloatingLauncherOptions {
  /** 位置持久化的 localStorage key；为空时不持久化 */
  storageKey?: string
  /** 位移超过该值才判定为拖动，否则按点击处理，默认 4px */
  dragThreshold?: number
  /** 与视口边缘的最小间距，默认 0 */
  viewportMargin?: number
}

interface LauncherGesture {
  pointerId: number
  startX: number
  startY: number
  offsetX: number
  offsetY: number
  element: {
    releasePointerCapture(pointerId: number): void
    hasPointerCapture(pointerId: number): boolean
    setPointerCapture?(pointerId: number): void
  } | null
  moved: boolean
}

/** 手势用到的最小 document 结构（与宿主快照的 DOM 类型解耦） */
interface LauncherGestureDocument {
  addEventListener(
    type: string,
    listener: (event: PointerEvent) => void,
    options?: boolean | { passive?: boolean },
  ): void
  removeEventListener(type: string, listener: (event: PointerEvent) => void): void
}

function readGestureDocument(): LauncherGestureDocument | undefined {
  return readBrowserHostFromGlobalThis().document as unknown as
    | LauncherGestureDocument
    | undefined
}

/**
 * 悬浮入口按钮的拖动定位（React 版 `useBrowserFloatingWindowLauncher`）：
 * 位置状态、钳制、持久化与指针手势，被 `CwFloatingEntry` 与 `CwFloatingIconToggle` 共用。
 *
 * 与 Vue 版行为一致：未拖动过时 `launcherStyle` 为 null，入口继续由宿主传入的定位 class
 * 决定位置；拖动后改用 `left/top` 定位，避免与 `right/bottom` 同时生效导致覆盖。
 */
export function useCwFloatingLauncher(
  options: UseCwFloatingLauncherOptions = {},
) {
  const dragThreshold = options.dragThreshold ?? 4
  const viewportMargin = options.viewportMargin ?? 0
  const storageKey = options.storageKey || ''

  const sizeRef = useRef(DEFAULT_LAUNCHER_SIZE)
  /** 上一次手势是否发生了拖动，用于吞掉拖拽结束后的 click */
  const draggedRef = useRef(false)
  const gestureRef = useRef<LauncherGesture | null>(null)
  const listenersRef = useRef<{
    move: (event: PointerEvent) => void
    up: (event: PointerEvent) => void
  } | null>(null)

  const clampPosition = useCallback(
    (next: FloatingLauncherPosition) => {
      const host = readBrowserHostFromGlobalThis()
      return clampFloatingLauncherPosition(next, {
        size: sizeRef.current,
        viewportWidth: host.innerWidth ?? 0,
        viewportHeight: host.innerHeight ?? 0,
        margin: viewportMargin,
      })
    },
    [viewportMargin],
  )

  const [position, setPosition] = useState<FloatingLauncherPosition | null>(() => {
    if (!storageKey) return null
    try {
      const host = readBrowserHostFromGlobalThis()
      const stored = readFloatingLauncherPosition(host.localStorage?.getItem(storageKey) ?? null)
      if (!stored) return null
      /** 视口还没就绪时先保留原值，等 effect 再钳制，避免被压到左上角 */
      return (host.innerWidth ?? 0) > 0 ? clampPosition(stored) : stored
    } catch {
      /* 读不到时用宿主 class 的默认位置 */
      return null
    }
  })
  const [dragging, setDragging] = useState(false)

  const positionRef = useRef(position)
  positionRef.current = position

  const persist = useCallback(
    (next: FloatingLauncherPosition) => {
      if (!storageKey) return
      try {
        readBrowserHostFromGlobalThis().localStorage?.setItem(
          storageKey,
          JSON.stringify(next),
        )
      } catch {
        /* 写不进去时这次拖动仍然生效 */
      }
    },
    [storageKey],
  )

  const clearGesture = useCallback(() => {
    const gesture = gestureRef.current
    if (gesture) {
      try {
        if (gesture.element?.hasPointerCapture(gesture.pointerId)) {
          gesture.element.releasePointerCapture(gesture.pointerId)
        }
      } catch {
        /* ignore */
      }
    }
    gestureRef.current = null
    setDragging(false)

    const listeners = listenersRef.current
    const doc = readGestureDocument()
    if (listeners && doc) {
      doc.removeEventListener('pointermove', listeners.move)
      doc.removeEventListener('pointerup', listeners.up)
      doc.removeEventListener('pointercancel', listeners.up)
    }
    listenersRef.current = null
  }, [])

  const handleDocumentPointerUp = useCallback(
    (event: PointerEvent) => {
      const gesture = gestureRef.current
      if (!gesture || event.pointerId !== gesture.pointerId) return
      const moved = gesture.moved
      clearGesture()
      draggedRef.current = moved
      if (moved && positionRef.current) persist(positionRef.current)
    },
    [clearGesture, persist],
  )

  const handleDocumentPointerMove = useCallback(
    (event: PointerEvent) => {
      const gesture = gestureRef.current
      if (!gesture || event.pointerId !== gesture.pointerId) return

      const dx = event.clientX - gesture.startX
      const dy = event.clientY - gesture.startY
      if (!gesture.moved) {
        if (Math.abs(dx) < dragThreshold && Math.abs(dy) < dragThreshold) return
        gesture.moved = true
        setDragging(true)
        // 拖动确定成立后才捕获指针：在 pointerdown 阶段捕获会把后续 mousedown / mouseup
        // 重定向到根节点，click 的 target 随之变成根节点，子按钮的 click 永不触发
        try {
          gesture.element?.setPointerCapture?.(gesture.pointerId)
        } catch {
          /* ignore */
        }
      }

      event.preventDefault()
      const next = clampPosition({
        x: gesture.offsetX + dx,
        y: gesture.offsetY + dy,
      })
      positionRef.current = next
      setPosition(next)
    },
    [clampPosition, dragThreshold],
  )

  const onLauncherPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return
      const element = event.currentTarget
      const rect = element.getBoundingClientRect()

      draggedRef.current = false
      if (rect.width > 0) sizeRef.current = rect.width

      gestureRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        offsetX: rect.left,
        offsetY: rect.top,
        element,
        moved: false,
      }

      const doc = readGestureDocument()
      if (!doc) return
      listenersRef.current = {
        move: handleDocumentPointerMove,
        up: handleDocumentPointerUp,
      }
      doc.addEventListener('pointermove', handleDocumentPointerMove, { passive: false })
      doc.addEventListener('pointerup', handleDocumentPointerUp)
      doc.addEventListener('pointercancel', handleDocumentPointerUp)
    },
    [handleDocumentPointerMove, handleDocumentPointerUp],
  )

  /** 读取并清空「本次操作是否发生了拖动」，用于拖拽结束后跳过 click 打开浮窗 */
  const consumeLauncherDrag = useCallback(() => {
    const moved = draggedRef.current
    draggedRef.current = false
    return moved
  }, [])

  useEffect(() => {
    const host = readBrowserHostFromGlobalThis()
    const onWindowResize = () => {
      if (!positionRef.current) return
      const next = clampPosition(positionRef.current)
      positionRef.current = next
      setPosition(next)
    }

    if (positionRef.current) onWindowResize()
    host.window?.addEventListener('resize', onWindowResize)

    return () => {
      host.window?.removeEventListener('resize', onWindowResize)
      clearGesture()
    }
  }, [clampPosition, clearGesture])

  const launcherStyle = useMemo(() => {
    if (!position) return undefined
    return {
      left: `${position.x}px`,
      top: `${position.y}px`,
      right: 'auto',
      bottom: 'auto',
    }
  }, [position])

  return {
    /** 拖动后的入口位置；为空表示沿用宿主 class 的默认位置 */
    launcherStyle,
    /** 是否正在拖动，用于切换鼠标样式 */
    dragging,
    onLauncherPointerDown,
    consumeLauncherDrag,
  }
}