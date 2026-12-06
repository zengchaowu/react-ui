import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject, UIEvent as ReactUIEvent } from 'react'
import { flushSync } from 'react-dom'

export interface UseScrollSyncOptions {
  /** 表头内容层（平移对象）；表头本身只做裁剪，不再是滚动容器 */
  headerContentRef: RefObject<HTMLDivElement | null>
  externalRowRef: RefObject<HTMLElement | null>
  bodyElRef: RefObject<HTMLElement | null>
  onScroll?: (scrollTop: number, scrollLeft: number) => void
}

/**
 * 表体唯一滚动，表头内容层按同一帧 translate3d 跟随。
 *
 * 旧实现让表头与表体两个 overflow-x 容器互相写 scrollLeft：取整差异会让两边互相追，
 * 拖动时发抖；isSyncing 守卫还会丢事件，表头跟不跟得上全看事件顺序。
 * 改成 transform 后位移与表体完全一致，且只走合成层不触发重排。
 */
export function useScrollSync(options: UseScrollSyncOptions) {
  const { headerContentRef, externalRowRef, bodyElRef, onScroll } = options

  const [scrollTop, setScrollTop] = useState(0)
  const [scrollLeft, setScrollLeft] = useState(0)
  const scrollLeftRef = useRef(0)
  scrollLeftRef.current = scrollLeft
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

  const applyHeaderOffset = useCallback(
    (left: number) => {
      const el = headerContentRef.current
      if (!el) return
      el.style.transform = left > 0 ? `translate3d(${-left}px, 0, 0)` : ''
    },
    [headerContentRef],
  )

  const syncHeaderOffset = useCallback(() => {
    applyHeaderOffset(bodyElRef.current?.scrollLeft ?? 0)
  }, [applyHeaderOffset, bodyElRef])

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

      // 纵向/横向的位置一律记录：isSyncingRef 只用于拦截外部行回写触发的回声事件，
      // 不能把用户的滚动事件整体丢掉（丢掉后直接松手，表体会一直停在上一个窗口）。
      pendingScrollTopRef.current = target.scrollTop
      pendingScrollLeftRef.current = target.scrollLeft
      scrollLeftRef.current = target.scrollLeft
      scheduleScrollFlush()

      // 表头平移必须在本帧同步完成，放到 state 驱动的 effect 里会晚一帧
      applyHeaderOffset(target.scrollLeft)

      if (isSyncingRef.current) return

      isSyncingRef.current = true
      const externalRow = externalRowRef.current
      if (externalRow && Math.abs(target.scrollLeft - externalRow.scrollLeft) > 1) {
        externalRow.scrollLeft = target.scrollLeft
      }
      stopSyncing()
    },
    [applyHeaderOffset, externalRowRef, scheduleScrollFlush, stopSyncing],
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
    /** 列宽 / 列集合 / 表体重挂后按当前横向位置重新对齐表头 */
    syncHeaderOffset,
    /** 回声拦截标记，与 useExternalRowScrollSync 共用 */
    isSyncingRef,
    stopSyncing,
  }
}