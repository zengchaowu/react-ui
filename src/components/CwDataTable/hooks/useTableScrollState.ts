import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { flushSync } from 'react-dom'

export interface UseTableScrollStateOptions {
  externalRowRef: RefObject<HTMLElement | null>
  onScroll?: (scrollTop: number, scrollLeft: number) => void
}

/**
 * 表格滚动位置。
 *
 * 表头已并入表体的滚动容器（sticky 吸顶），横向位置由布局保证同步，
 * 这里只负责把 viewport 的滚动位置转成状态，并顺手同步表格上方的外部行插槽。
 */
export function useTableScrollState(options: UseTableScrollStateOptions) {
  const { externalRowRef, onScroll } = options

  const [scrollTop, setScrollTop] = useState(0)
  const [scrollLeft, setScrollLeft] = useState(0)
  const isSyncingRef = useRef(false)

  // 滚动位置用 ref 暂存，rAF 统一 flush 到 state，
  // 避免拖动滚动条时每帧多次 setState 触发整表重渲染（Vue 响应式自动批处理，React 需要手动对齐）。
  const pendingScrollTopRef = useRef<number | null>(null)
  const pendingScrollLeftRef = useRef<number | null>(null)
  const scrollRafRef = useRef(0)
  const onScrollRef = useRef(onScroll)
  onScrollRef.current = onScroll

  const stopSyncing = useCallback(() => {
    requestAnimationFrame(() => {
      isSyncingRef.current = false
    })
  }, [])

  const flushScrollState = useCallback(() => {
    scrollRafRef.current = 0
    const top = pendingScrollTopRef.current
    const left = pendingScrollLeftRef.current
    pendingScrollTopRef.current = null
    pendingScrollLeftRef.current = null
    // 先物化新窗口的数据（业务回调会直接读写渲染用的稀疏行数组），
    // 再用 flushSync 同步提交滚动位置：超长列表的滚动位置是按比例压缩映射的，
    // 一帧内可能跳动几十万像素。若渲染被排到绘制之后，就会出现
    // 「滚动条已经移动、行还停在上一个窗口」的白屏帧。
    if ((top != null || left != null) && onScrollRef.current) {
      onScrollRef.current(top ?? 0, left ?? 0)
    }
    if (top != null || left != null) {
      flushSync(() => {
        if (top != null) setScrollTop(top)
        if (left != null) setScrollLeft(left)
      })
    }
  }, [])

  const scheduleScrollFlush = useCallback(() => {
    if (scrollRafRef.current) return
    scrollRafRef.current = requestAnimationFrame(flushScrollState)
  }, [flushScrollState])

  const handleBodyScroll = useCallback(
    (event: Event) => {
      const target = event.target as HTMLElement | null
      if (!target) return

      pendingScrollTopRef.current = target.scrollTop
      pendingScrollLeftRef.current = target.scrollLeft
      scheduleScrollFlush()

      // isSyncingRef 只拦截「外部行回写表体」触发的回声事件，用户的滚动必须照常处理
      if (isSyncingRef.current) return

      isSyncingRef.current = true
      const externalRow = externalRowRef.current
      if (externalRow && Math.abs(target.scrollLeft - externalRow.scrollLeft) > 1) {
        externalRow.scrollLeft = target.scrollLeft
      }
      stopSyncing()
    },
    [externalRowRef, scheduleScrollFlush, stopSyncing],
  )

  useEffect(() => {
    return () => {
      if (scrollRafRef.current) cancelAnimationFrame(scrollRafRef.current)
    }
  }, [])

  return {
    scrollTop,
    scrollLeft,
    handleBodyScroll,
    /** 回声拦截标记，与 useExternalRowScrollSync 共用 */
    isSyncingRef,
    stopSyncing,
  }
}