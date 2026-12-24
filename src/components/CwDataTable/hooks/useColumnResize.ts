import { useCallback, useEffect, useRef, useState } from 'react'
import type {
  MutableRefObject,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react'
import type { CwDataTableColumn } from '../types'
import type { DataTableResizeMode } from '@zengchaowu/shared/functions/data-table/dataTableTypes'
import {
  calculateColumnWidth,
  getHorizontalScrollMetrics,
  pinHorizontalScrollToRight,
  resolveResizeTargetAt,
  resizeHandleId as toResizeHandleId,
} from '../functions'
import type { CwDataTableResizeEdge } from '../functions'

interface ResizeSession {
  column: CwDataTableColumn
  edge: CwDataTableResizeEdge
  startX: number
  startWidth: number
  pinScrollRight: boolean
  captureEl: HTMLElement | null
  pointerId: number | null
}

export interface UseColumnResizeOptions {
  resizable: boolean
  /** 唯一滚动容器（CwDiv viewport）：横向贴右保持与当前横向位置都读它 */
  bodyElRef: RefObject<HTMLElement | null>
  /** 是否已滚到横向最右（由调用方用缓存度量算好的布尔值，渲染期不读 DOM） */
  atRightEnd: boolean
  visibleColumnsRef: MutableRefObject<CwDataTableColumn[]>
  columnWidthsRef: MutableRefObject<Record<string, number>>
  setColumnWidths: (next: Record<string, number>) => void
  isResizingRef: MutableRefObject<boolean>
  flushExpandFillUpdate: () => void
  onColumnResizing?: (column: CwDataTableColumn, width: number) => void
  onColumnResize?: (column: CwDataTableColumn, width: number) => void
  /**
   * 拖动时的预览方式（默认 `live`）：
   * - `live`：每帧改写列宽状态，交给框架重渲染（小表格够用）；
   * - `preview`：每帧只调 `onPreview`（调用方写列宽 CSS 变量，浏览器自己重排、零框架渲染），
   *   松手才写列宽并调 `onPreviewEnd`。
   */
  resizeMode?: DataTableResizeMode
  /** `resizeMode: 'preview'` 时每帧回调（纯 DOM 写入，禁止读布局） */
  onPreview?: (column: CwDataTableColumn, width: number) => void
  /** `resizeMode: 'preview'` 时松手回调，用于撤掉预览覆盖 */
  onPreviewEnd?: (column: CwDataTableColumn) => void
}

/** 表头列宽拖拽：pointer 会话、手柄显隐与悬停态 */
export function useColumnResize(options: UseColumnResizeOptions) {
  const { resizable, bodyElRef, atRightEnd, visibleColumnsRef, columnWidthsRef, setColumnWidths } =
    options
  const isResizingRef = options.isResizingRef
  const flushExpandFillUpdate = options.flushExpandFillUpdate

  const [activeResizeHandleId, setActiveResizeHandleId] = useState<string | null>(null)
  const [, setIsResizing] = useState(false)
  const resizeSessionRef = useRef<ResizeSession | null>(null)
  const pinScrollRafRef = useRef(0)

  const onColumnResizeRef = useRef(options.onColumnResize)
  onColumnResizeRef.current = options.onColumnResize
  const onColumnResizingRef = useRef(options.onColumnResizing)
  onColumnResizingRef.current = options.onColumnResizing
  const onPreviewRef = useRef(options.onPreview)
  onPreviewRef.current = options.onPreview
  const onPreviewEndRef = useRef(options.onPreviewEnd)
  onPreviewEndRef.current = options.onPreviewEnd

  const setDraggingChrome = useCallback((active: boolean) => {
    document.body.style.cursor = active ? 'col-resize' : ''
    document.body.style.userSelect = active ? 'none' : ''
  }, [])

  const pinScrollBarsToRight = useCallback(() => {
    pinHorizontalScrollToRight(bodyElRef.current)
  }, [bodyElRef])

  const schedulePinScrollRight = useCallback(() => {
    if (!resizeSessionRef.current?.pinScrollRight) return
    if (pinScrollRafRef.current) cancelAnimationFrame(pinScrollRafRef.current)
    pinScrollRafRef.current = requestAnimationFrame(() => {
      pinScrollRafRef.current = 0
      pinScrollBarsToRight()
    })
  }, [pinScrollBarsToRight])

  const afterWidthCommitted = useCallback(
    (pinRight: boolean) => {
      flushExpandFillUpdate()
      if (!pinRight) return
      requestAnimationFrame(() => schedulePinScrollRight())
    },
    [flushExpandFillUpdate, schedulePinScrollRight],
  )

  const resolveStartWidth = useCallback(
    (column: CwDataTableColumn, handleEl: HTMLElement | null): number => {
      const stored = columnWidthsRef.current[column.key]
      if (stored != null && Number.isFinite(stored) && stored > 0) return stored
      if (column.width != null && column.width > 0) return column.width

      const rowEl = handleEl?.parentElement?.parentElement
      const cellEl =
        (rowEl?.querySelector(
          `[data-cw-dt-col="${CSS.escape(column.key)}"]`,
        ) as HTMLElement | null) ?? handleEl?.parentElement
      const w = cellEl?.getBoundingClientRect().width
      return w != null && Number.isFinite(w) && w > 0 ? w : 100
    },
    [columnWidthsRef],
  )

  const detachListeners = useCallback(() => {
    window.removeEventListener('pointermove', onPointerMoveRef.current)
    window.removeEventListener('pointerup', endResizeRef.current)
    window.removeEventListener('pointercancel', endResizeRef.current)
    window.removeEventListener('blur', endResizeRef.current)

    const session = resizeSessionRef.current
    const el = session?.captureEl
    const id = session?.pointerId
    if (el) {
      el.removeEventListener('lostpointercapture', endResizeRef.current)
      if (id != null && el.hasPointerCapture?.(id)) {
        try {
          el.releasePointerCapture(id)
        } catch {
          /* already released */
        }
      }
    }
  }, [])

  const onPointerMoveRef = useRef<(event: PointerEvent) => void>(() => {})
  const endResizeRef = useRef<() => void>(() => {})
  /** 拖动过程中最后一次算出的宽度（preview 模式松手用它落宽） */
  const lastWidthRef = useRef(0)
  const previewModeRef = useRef(options.resizeMode === 'preview')
  previewModeRef.current = options.resizeMode === 'preview'

  const onPointerMove = useCallback(
    (event: PointerEvent) => {
      const session = resizeSessionRef.current
      if (!session) return
      const deltaX = event.clientX - session.startX
      const signedDelta = session.edge === 'start' ? -deltaX : deltaX
      const width = calculateColumnWidth(
        session.startWidth,
        signedDelta,
        session.column.minWidth,
        session.column.maxWidth,
      )
      lastWidthRef.current = width
      onColumnResizingRef.current?.(session.column, width)
      // preview 模式只做一次 DOM 写入（CSS 变量），不改响应式列宽：
      // 大表格每帧改列宽会整表重渲染，写变量由浏览器自己重排，松手才落宽。
      if (previewModeRef.current) {
        onPreviewRef.current?.(session.column, width)
        return
      }
      setColumnWidths({
        ...columnWidthsRef.current,
        [session.column.key]: width,
      })
      afterWidthCommitted(session.pinScrollRight)
    },
    [columnWidthsRef, setColumnWidths, afterWidthCommitted],
  )
  onPointerMoveRef.current = onPointerMove

  const endResize = useCallback(() => {
    if (!isResizingRef.current && !resizeSessionRef.current) return
    const active = resizeSessionRef.current
    if (active) {
      const stored = columnWidthsRef.current[active.column.key] ?? active.column.width ?? 100
      const finalWidth = previewModeRef.current ? lastWidthRef.current || stored : stored
      // 先撤预览覆盖再落宽：两次写入都在同一帧刷新前完成，不会闪回旧宽度
      onPreviewEndRef.current?.(active.column)
      setColumnWidths({ ...columnWidthsRef.current, [active.column.key]: finalWidth })
      onColumnResizeRef.current?.(active.column, finalWidth)
    }

    const shouldPin = active?.pinScrollRight ?? false
    setDraggingChrome(false)
    detachListeners()
    resizeSessionRef.current = null
    isResizingRef.current = false
    setIsResizing(false)
    setActiveResizeHandleId(null)

    flushExpandFillUpdate()
    if (shouldPin) {
      requestAnimationFrame(() => {
        if (pinScrollRafRef.current) cancelAnimationFrame(pinScrollRafRef.current)
        pinScrollRafRef.current = requestAnimationFrame(() => {
          pinScrollRafRef.current = 0
          pinScrollBarsToRight()
        })
      })
    }
  }, [
    bodyElRef,
    columnWidthsRef,
    detachListeners,
    flushExpandFillUpdate,
    isResizingRef,
    pinScrollBarsToRight,
    setDraggingChrome,
  ])
  endResizeRef.current = endResize

  const beginResize = useCallback(
    (input: {
      column: CwDataTableColumn
      edge: CwDataTableResizeEdge
      handleId: string
      event: PointerEvent
      handleEl: HTMLElement | null
    }) => {
      const { column, edge, handleId, event, handleEl } = input
      if (column.resizable === false || !resizable || event.button !== 0) return

      const scrollRoot = bodyElRef.current
      resizeSessionRef.current = {
        column,
        edge,
        startX: event.clientX,
        startWidth: resolveStartWidth(column, handleEl),
        pinScrollRight: getHorizontalScrollMetrics(scrollRoot).atRightEnd,
        captureEl: handleEl,
        pointerId: null,
      }
      isResizingRef.current = true
      setIsResizing(true)
      setActiveResizeHandleId(handleId)
      setDraggingChrome(true)

      const session = resizeSessionRef.current
      const el = session.captureEl
      if (el && typeof event.pointerId === 'number' && el.setPointerCapture) {
        try {
          el.setPointerCapture(event.pointerId)
          session.pointerId = event.pointerId
          el.addEventListener('lostpointercapture', endResizeRef.current)
        } catch {
          session.pointerId = null
        }
      }

      window.addEventListener('pointermove', onPointerMoveRef.current)
      window.addEventListener('pointerup', endResizeRef.current)
      window.addEventListener('pointercancel', endResizeRef.current)
      window.addEventListener('blur', endResizeRef.current)

      event.preventDefault()
      event.stopPropagation()
    },
    [bodyElRef, isResizingRef, resizable, resolveStartWidth, setDraggingChrome],
  )

  useEffect(() => {
    return () => {
      if (pinScrollRafRef.current) cancelAnimationFrame(pinScrollRafRef.current)
      detachListeners()
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
      resizeSessionRef.current = null
    }
  }, [detachListeners])

  const resolveHandleTarget = useCallback(
    (colIndex: number, side: CwDataTableResizeEdge) => {
      if (!resizable) return null
      // 渲染期只用调用方传来的布尔值：读 scrollWidth/clientWidth 会强制回流，
      // 横向滚动时每个单元格每帧都会踩一次
      return resolveResizeTargetAt(visibleColumnsRef.current, colIndex, side, {
        scrollLeft: 0,
        maxScroll: 0,
        hasOverflow: false,
        atRightEnd,
      })
    },
    [atRightEnd, resizable, visibleColumnsRef],
  )

  const canShowResizeHandle = useCallback(
    (colIndex: number, side: CwDataTableResizeEdge) =>
      resolveHandleTarget(colIndex, side) != null,
    [resolveHandleTarget],
  )

  const onResizeHandlePointerDown = useCallback(
    (
      colIndex: number,
      side: CwDataTableResizeEdge,
      event: ReactPointerEvent<HTMLDivElement>,
    ) => {
      // 真正开始拖拽时取一次实时度量
      const target = resolveResizeTargetAt(
        visibleColumnsRef.current,
        colIndex,
        side,
        getHorizontalScrollMetrics(bodyElRef.current),
      )
      if (target) {
        beginResize({
          ...target,
          event: event.nativeEvent,
          handleEl: event.currentTarget,
        })
      }
    },
    [beginResize, bodyElRef, visibleColumnsRef],
  )

  const handleResizeMouseEnter = useCallback((handleIdValue: string) => {
    if (!isResizingRef.current) setActiveResizeHandleId(handleIdValue)
  }, [isResizingRef])

  const handleResizeMouseLeave = useCallback(() => {
    if (!isResizingRef.current) setActiveResizeHandleId(null)
  }, [isResizingRef])

  return {
    activeResizeHandleId,
    canShowResizeHandle,
    onResizeHandlePointerDown,
    handleResizeMouseEnter,
    handleResizeMouseLeave,
  }
}
