import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { CwDivHandle } from '../CwDiv/CwDiv'

export interface UseConversationListOverflowOptions {
  /** 会话列表滚动宿主（`CwDiv` 实例，提供 `viewport` / `remeasure`） */
  scrollRef: RefObject<CwDivHandle | null>
  /** 列表根节点（容器不可见时重新测量） */
  rootRef: RefObject<HTMLElement | null>
  /** 列表内容变化时重新测量（等价 Vue `watchDeps` 的稳定指纹） */
  watchKey: string
}

/** 会话列表是否纵向溢出：决定最后一行是否绘制内嵌分隔线 */
export function useConversationListOverflow(
  options: UseConversationListOverflowOptions,
) {
  const [listHasVerticalOverflow, setListHasVerticalOverflow] = useState(false)

  const optionsRef = useRef(options)
  optionsRef.current = options

  const resizeObserverRef = useRef<ResizeObserver | null>(null)
  const visibilityObserverRef = useRef<IntersectionObserver | null>(null)
  const frameRef = useRef<number | null>(null)

  const getViewport = useCallback(
    (): HTMLElement | null => optionsRef.current.scrollRef.current?.viewport ?? null,
    [],
  )

  const updateOverflow = useCallback(() => {
    const viewport = getViewport()
    setListHasVerticalOverflow(
      viewport ? viewport.scrollHeight > viewport.clientHeight + 1 : false,
    )
  }, [getViewport])

  const teardownResizeObserver = useCallback(() => {
    resizeObserverRef.current?.disconnect()
    resizeObserverRef.current = null
  }, [])

  const setupResizeObserver = useCallback(() => {
    teardownResizeObserver()
    const viewport = getViewport()
    if (!viewport || typeof ResizeObserver === 'undefined') return
    updateOverflow()
    const observer = new ResizeObserver(updateOverflow)
    observer.observe(viewport)
    const inner = viewport.firstElementChild
    if (inner instanceof HTMLElement) observer.observe(inner)
    resizeObserverRef.current = observer
  }, [getViewport, teardownResizeObserver, updateOverflow])

  const measure = useCallback(() => {
    optionsRef.current.scrollRef.current?.remeasure?.()
    updateOverflow()
    setupResizeObserver()
  }, [setupResizeObserver, updateOverflow])

  /** 等价 Vue `nextTick`：渲染提交后再测量（同一帧内多次请求合并一次） */
  const scheduleOverflowCheck = useCallback(() => {
    if (frameRef.current !== null) return
    if (typeof requestAnimationFrame === 'undefined') {
      measure()
      return
    }
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null
      measure()
    })
  }, [measure])

  const teardownVisibilityObserver = useCallback(() => {
    visibilityObserverRef.current?.disconnect()
    visibilityObserverRef.current = null
  }, [])

  const setupVisibilityObserver = useCallback(() => {
    teardownVisibilityObserver()
    const root = optionsRef.current.rootRef.current
    if (!root || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) scheduleOverflowCheck()
      },
      { threshold: 0 },
    )
    observer.observe(root)
    visibilityObserverRef.current = observer
  }, [scheduleOverflowCheck, teardownVisibilityObserver])

  useEffect(() => {
    scheduleOverflowCheck()
    setupVisibilityObserver()
    return () => {
      teardownResizeObserver()
      teardownVisibilityObserver()
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
    }
    // 仅挂载时初始化，等价 Vue `onMounted` / `onBeforeUnmount`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    scheduleOverflowCheck()
  }, [options.watchKey, scheduleOverflowCheck])

  return { listHasVerticalOverflow }
}