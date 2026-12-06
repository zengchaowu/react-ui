import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'

export interface UseTableScrollStateOptions {
  onScroll?: (scrollTop: number, scrollLeft: number) => void
}

/**
 * 表格滚动位置。
 *
 * 表头已并入表体的滚动容器（sticky 吸顶），横向位置由布局保证同步；
 * 这里只把 viewport 的滚动位置转成状态，并合并到一帧一次，
 * 外部行由 useExternalRowScrollSync 按同一个 scrollLeft 直接写 DOM 同步。
 */
export function useTableScrollState(options: UseTableScrollStateOptions = {}) {
  const { onScroll } = options

  const [scrollTop, setScrollTop] = useState(0)
  const [scrollLeft, setScrollLeft] = useState(0)

  // 滚动位置用 ref 暂存，rAF 统一 flush 到 state，
  // 避免拖动滚动条时每帧多次 setState 触发整表重渲染。
  const pendingScrollTopRef = useRef<number | null>(null)
  const pendingScrollLeftRef = useRef<number | null>(null)
  const scrollRafRef = useRef(0)
  const onScrollRef = useRef(onScroll)
  onScrollRef.current = onScroll

  const flushScrollState = useCallback(() => {
    scrollRafRef.current = 0
    const top = pendingScrollTopRef.current
    const left = pendingScrollLeftRef.current
    pendingScrollTopRef.current = null
    pendingScrollLeftRef.current = null
    if (top == null && left == null) return
    // 先物化新窗口的数据（业务回调会直接读写渲染用的稀疏行数组），
    // 再用 flushSync 同步提交滚动位置，避免「滚动条已动、行还停在上一窗口」的白屏帧。
    onScrollRef.current?.(top ?? 0, left ?? 0)
    flushSync(() => {
      if (top != null) setScrollTop(top)
      if (left != null) setScrollLeft(left)
    })
  }, [])

  const handleBodyScroll = useCallback(
    (event: Event) => {
      const target = event.target as HTMLElement | null
      if (!target) return

      pendingScrollTopRef.current = target.scrollTop
      pendingScrollLeftRef.current = target.scrollLeft
      if (scrollRafRef.current) return
      scrollRafRef.current = requestAnimationFrame(flushScrollState)
    },
    [flushScrollState],
  )

  useEffect(() => {
    return () => {
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current)
    }
  }, [])

  return { scrollTop, scrollLeft, handleBodyScroll }
}