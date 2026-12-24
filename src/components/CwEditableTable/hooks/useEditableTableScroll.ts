import type { MutableRefObject } from 'react'
import {
  EDGE_GROW_INTERVAL,
  EDGE_SLACK,
  SHEET_COL_CHUNK,
  SHEET_ROW_CHUNK,
  SHEET_ROW_HEIGHT,
} from '@zengchaowu/shared/functions/editable-table/editableTableSheetMetrics'

/**
 * 表格滚动域：列窗同步、滚到边缘按块放大可视行列数，并保持横向停在增长后的右端。
 *
 * 边缘扩容检测放到 rAF 里并按时间门限节流，避免每个 scroll 事件同步读取布局属性触发强制回流。
 */
export function useEditableTableScroll(opts: {
  onScrollStart: () => void
  ignoreEdgeGrowRef: MutableRefObject<number>
  rowGrowAtRef: MutableRefObject<number>
  colGrowAtRef: MutableRefObject<number>
  paintedScrollBucketRef: MutableRefObject<number>
  viewRowsRef: MutableRefObject<number>
  setViewRows: (value: number) => void
  viewColsRef: MutableRefObject<number>
  setViewCols: (value: number) => void
  syncColumnWindow: (scrollLeft: number, viewWidth?: number) => void
  schedulePaint: () => void
  sheetViewport: () => HTMLElement | null
  /**
   * 在 scroll 事件里顺手取一次滚动尺寸。
   *
   * 旧写法在 rAF 里读 scrollHeight / clientHeight：同一帧前面刚渲染完行，
   * 这次读会触发整块强制重排，长表一个 rAF 就要 50ms 以上。
   */
  readScrollMetrics?: () => {
    scrollTop: number
    scrollLeft: number
    scrollHeight: number
    clientHeight: number
    scrollWidth: number
    clientWidth: number
  } | null
}) {
  const { ignoreEdgeGrowRef, paintedScrollBucketRef } = opts
  /** 边缘扩容检测最小间隔，避免每个 scroll 事件都测布局 */
  const EDGE_CHECK_INTERVAL = 100
  let edgeCheckFrame = 0
  let edgeCheckAt = 0
  let latestScrollTop = 0
  let latestScrollLeft = 0
  let latestMetrics: {
    scrollTop: number
    scrollLeft: number
    scrollHeight: number
    clientHeight: number
    scrollWidth: number
    clientWidth: number
  } | null = null

  function pinScrollLeft(viewport: HTMLElement, left: number) {
    const max = Math.max(0, viewport.scrollWidth - viewport.clientWidth)
    const next = Math.min(Math.max(0, left), max)
    if (Math.abs(viewport.scrollLeft - next) <= 1) return
    viewport.scrollLeft = next
  }

  /** 列宽落地可能晚一帧。连续几帧把滚动位置留在增长后的右端，并忽略由此触发的滚动。 */
  function keepHorizontalEnd(
    viewport: HTMLElement,
    baseScrollLeft: number,
    baseScrollWidth: number,
  ) {
    ignoreEdgeGrowRef.current += 1
    let frames = 0
    const step = () => {
      const grown = Math.max(0, viewport.scrollWidth - baseScrollWidth)
      pinScrollLeft(viewport, baseScrollLeft + grown)
      frames += 1
      if (frames < 3) {
        requestAnimationFrame(step)
        return
      }
      ignoreEdgeGrowRef.current = Math.max(0, ignoreEdgeGrowRef.current - 1)
    }
    requestAnimationFrame(step)
  }

  /** 边缘扩容检测：判定只用 scroll 事件里缓存的尺寸，rAF 内不读布局 */
  function runEdgeCheck() {
    edgeCheckFrame = 0
    if (ignoreEdgeGrowRef.current > 0) return
    const viewport = opts.sheetViewport()
    if (!viewport) return
    const metrics = latestMetrics
    const scrollTop = metrics?.scrollTop ?? latestScrollTop
    const scrollLeft = metrics?.scrollLeft ?? latestScrollLeft
    const now = performance.now()
    if (
      scrollTop > 0 &&
      now - opts.rowGrowAtRef.current >= EDGE_GROW_INTERVAL &&
      (metrics
        ? metrics.scrollHeight - scrollTop - metrics.clientHeight < EDGE_SLACK
        : viewport.scrollHeight - scrollTop - viewport.clientHeight < EDGE_SLACK)
    ) {
      opts.rowGrowAtRef.current = now
      opts.setViewRows(opts.viewRowsRef.current + SHEET_ROW_CHUNK)
    }
    if (
      scrollLeft > 0 &&
      now - opts.colGrowAtRef.current >= EDGE_GROW_INTERVAL &&
      (metrics
        ? metrics.scrollWidth - scrollLeft - metrics.clientWidth <= 1
        : viewport.scrollWidth - scrollLeft - viewport.clientWidth <= 1)
    ) {
      opts.colGrowAtRef.current = now
      const widthBefore = metrics?.scrollWidth ?? viewport.scrollWidth
      opts.setViewCols(opts.viewColsRef.current + SHEET_COL_CHUNK)
      keepHorizontalEnd(viewport, scrollLeft, widthBefore)
    }
  }

  function onTableScroll(scrollTop: number, scrollLeft: number) {
    opts.onScrollStart()
    // 尺寸在 scroll 事件里取：此时上一帧的 DOM 写入已经落版，读布局不会触发强制重排
    latestMetrics = opts.readScrollMetrics?.() ?? null
    opts.syncColumnWindow(scrollLeft, latestMetrics?.clientWidth)
    // 合并块画在滚动内容里，跟着内容走，不必每个滚动像素重测。
    // 选中框在行被虚拟列表换掉之后补一次即可。
    const bucket = Math.floor(scrollTop / SHEET_ROW_HEIGHT)
    if (bucket !== paintedScrollBucketRef.current) {
      paintedScrollBucketRef.current = bucket
      opts.schedulePaint()
    }
    if (ignoreEdgeGrowRef.current > 0) return
    latestScrollTop = scrollTop
    latestScrollLeft = scrollLeft
    const now = performance.now()
    if (now - edgeCheckAt < EDGE_CHECK_INTERVAL) return
    edgeCheckAt = now
    if (!edgeCheckFrame) edgeCheckFrame = requestAnimationFrame(runEdgeCheck)
  }

  return { onTableScroll }
}
