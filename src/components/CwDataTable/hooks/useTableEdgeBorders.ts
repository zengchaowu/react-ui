import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { resolveTableEdgeBorderOmits } from '../functions'

export interface UseTableEdgeBordersOptions {
  bodyEl: HTMLElement | null
  bodyElRef: RefObject<HTMLElement | null>
  displayedRowCount: number
  columnWidths: Record<string, number>
  containerHeight: number
  loading: boolean
  virtualScroll: boolean
  scrollLeft: number
}

/** 表体最后一行 / 最后一列边缘线是否省略（随滚动与尺寸变化重算） */
export function useTableEdgeBorders(options: UseTableEdgeBordersOptions) {
  const { bodyEl, bodyElRef, loading, virtualScroll } = options

  const [omitLastRowBottomBorder, setOmitLastRowBottomBorder] = useState(true)
  const [omitLastColumnRightBorder, setOmitLastColumnRightBorder] = useState(true)
  const edgeRafRef = useRef(0)
  const lastEdgeScrollLeftRef = useRef(-1)
  /** 缓存的横向可滚动距离：滚动事件里只做数值比较，不读 scrollWidth（否则每帧强制回流） */
  const cachedMaxLeftRef = useRef(0)

  const syncTableEdgeBorders = useCallback(() => {
    const el = bodyElRef.current
    cachedMaxLeftRef.current = el ? Math.max(0, el.scrollWidth - el.clientWidth) : 0
    const next = resolveTableEdgeBorderOmits(el)
    setOmitLastRowBottomBorder((prev) =>
      prev === next.omitLastRowBottomBorder ? prev : next.omitLastRowBottomBorder,
    )
    setOmitLastColumnRightBorder((prev) =>
      prev === next.omitLastColumnRightBorder ? prev : next.omitLastColumnRightBorder,
    )
  }, [bodyElRef])

  const scheduleTableEdgeSync = useCallback(() => {
    if (edgeRafRef.current) return
    edgeRafRef.current = requestAnimationFrame(() => {
      edgeRafRef.current = 0
      syncTableEdgeBorders()
    })
  }, [syncTableEdgeBorders])

  useEffect(() => {
    const el = bodyEl
    if (!el || typeof ResizeObserver === 'undefined') {
      scheduleTableEdgeSync()
      return
    }
    const observer = new ResizeObserver(() => scheduleTableEdgeSync())
    observer.observe(el)
    const inner = el.firstElementChild
    if (inner) observer.observe(inner)
    scheduleTableEdgeSync()
    return () => observer.disconnect()
  }, [bodyEl, scheduleTableEdgeSync])

  useEffect(() => {
    scheduleTableEdgeSync()
  }, [
    options.displayedRowCount,
    options.columnWidths,
    options.containerHeight,
    loading,
    virtualScroll,
    scheduleTableEdgeSync,
  ])

  useEffect(() => {
    if (!bodyElRef.current) return
    if (options.scrollLeft === lastEdgeScrollLeftRef.current) return
    lastEdgeScrollLeftRef.current = options.scrollLeft

    const maxLeft = cachedMaxLeftRef.current
    let shouldMeasure = false
    if (maxLeft <= 0) {
      shouldMeasure = omitLastColumnRightBorder === false
    } else {
      const distToEnd = maxLeft - options.scrollLeft
      // 只在「贴边 ↔ 离开贴边」可能翻转右线的那一刻重测：原本在整个 48px 区间逐帧
      // 测量，每帧都要读 scrollWidth（强制回流），快速拖动时偶发卡顿。
      shouldMeasure =
        distToEnd <= 1 ? omitLastColumnRightBorder === false : omitLastColumnRightBorder
    }
    if (shouldMeasure) scheduleTableEdgeSync()
  }, [bodyElRef, omitLastColumnRightBorder, scheduleTableEdgeSync, options.scrollLeft])

  return {
    omitLastRowBottomBorder,
    omitLastColumnRightBorder,
  }
}
