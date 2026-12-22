/**
 * 表格行窗口化（React 绑定）。
 *
 * 与 Vue 端 `useDocTableRowVirtualScroll` 一一对应：
 * 表格纵向滚动发生在外层正文视口，窗口外的行用等高占位行顶住表格高度。
 * 窗口与高度索引在 `@zengchaowu/shared` 的 `workDocTableRowVirtualization`，
 * DOM 读写与视口换算在 `@zengchaowu/ui-shared` 的 `dom/docTableRowVirtualization`。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import {
  buildWorkDocTableRowItems,
  createWorkDocTableRowSizer,
  type WorkDocTableRowItem,
} from '@zengchaowu/shared/functions/work/workDocTableRowVirtualization'
import {
  findDocTableScrollContainer,
  measureDocTableRows,
  readDocTableRowViewport,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docTableRowVirtualization'

/** 首帧用的视口高度（px）：还没量到滚动视口时先挂一批行 */
const DEFAULT_TABLE_VIEWPORT_HEIGHT = 1200

/**
 * 单帧内允许的行高回写次数。
 *
 * 正常情况一帧最多回写一两次（滚动 / 编辑 / 列宽变化）；
 * 超过说明测量的高度还在反向影响窗口，本帧停止回写，避免测量死循环。
 */
const MAX_REVISION_PER_FRAME = 6

/** 表格行窗口化依赖 */
export interface DocTableRowVirtualOptions {
  /** 表格宿主元素（`.bs-doc-table-host`） */
  rootRef: RefObject<HTMLElement | null>
  /** 数据行高（按值比较，只有数值变化才会改写索引） */
  heights: readonly number[]
  /** 必须常驻的行下标（正在编辑的单元格所在行） */
  pinnedRows?: readonly number[]
  /** 挂载窗口或行高变化：宿主据此让行列控制条重新测量 */
  onLayoutChange?: () => void
}

/** 表格行窗口化：渲染片段、滚动同步、行高实测校正 */
export function useDocTableRowVirtualScroll(options: DocTableRowVirtualOptions) {
  const { rootRef, heights, pinnedRows } = options
  const sizerRef = useRef(createWorkDocTableRowSizer())
  const sizer = sizerRef.current
  /** 视口顶部相对表格顶部的偏移（px，可为负）与可视高度 */
  const [viewport, setViewport] = useState({ top: 0, height: DEFAULT_TABLE_VIEWPORT_HEIGHT })
  /** 行高回写版本号：采集到新高度后 +1，驱动占位高度重新计算 */
  const [revision, setRevision] = useState(0)
  const onLayoutChangeRef = useRef(options.onLayoutChange)
  onLayoutChangeRef.current = options.onLayoutChange
  const scrollerRef = useRef<HTMLElement | null>(null)

  /** 常驻行：按内容签名稳定引用，内容没变时复用同一个数组 */
  const pinnedKey = pinnedRows?.join(',') ?? ''
  const pinned = useMemo(
    () => (pinnedKey ? pinnedKey.split(',').map((value) => Number(value)) : []),
    [pinnedKey],
  )

  const items = useMemo<WorkDocTableRowItem[]>(() => {
    sizer.setRowHeights(heights)
    const plan = sizer.plan(viewport.top, viewport.height)
    return buildWorkDocTableRowItems(sizer, plan, pinned)
    // revision 参与依赖：实测高度回写后占位高度必须跟着变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heights, pinned, revision, sizer, viewport])

  const itemsRef = useRef(items)
  itemsRef.current = items
  const viewportRef = useRef(viewport)
  viewportRef.current = viewport

  /** 片段签名：窗口与占位高度没变就不重测，避免每个字符都触发一次布局读取 */
  const itemsKey = items
    .map((item) => (item.kind === 'spacer' ? `s${item.start}:${item.end}:${item.height}` : `${item.index}`))
    .join(',')

  const measureTokenRef = useRef(0)
  const revisionBudgetRef = useRef(0)
  const revisionFrameRef = useRef(0)

  /** 采集当前挂载行的真实高度并回写索引 */
  const measure = useCallback(() => {
    const token = ++measureTokenRef.current
    if (revisionBudgetRef.current >= MAX_REVISION_PER_FRAME) return
    const host = rootRef.current
    const table = host?.querySelector('table') ?? null
    if (!table) return
    const indices = itemsRef.current.flatMap((item) => (item.kind === 'row' ? [item.index] : []))
    const measured = measureDocTableRows(table, indices)
    if (!measured.length || token !== measureTokenRef.current) return
    // 视口顶部所在行：它上面的行高变化会把可见内容整体推走，需要同步补偿滚动量
    const anchorIndex = sizer.indexAtOffset(Math.max(0, viewportRef.current.top))
    let changed = false
    let aboveShift = 0
    for (const entry of measured) {
      const delta = sizer.measure(entry.index, entry.height)
      if (delta === 0) continue
      changed = true
      if (entry.index < anchorIndex) aboveShift += delta
    }
    if (!changed) return
    if (Math.abs(aboveShift) >= 0.5) {
      // 视口上方的行被实测校正：同步平移滚动量，保持当前可见内容视觉不动
      const scroller = scrollerRef.current
      if (scroller) {
        const before = scroller.scrollTop
        scroller.scrollTop = Math.max(0, before + aboveShift)
        setViewport((current) => ({ ...current, top: current.top + (scroller.scrollTop - before) }))
      } else if (typeof window !== 'undefined') {
        const before = window.scrollY
        window.scrollBy(0, aboveShift)
        setViewport((current) => ({ ...current, top: current.top + (window.scrollY - before) }))
      }
    }
    revisionBudgetRef.current += 1
    if (!revisionFrameRef.current && typeof window !== 'undefined') {
      revisionFrameRef.current = window.requestAnimationFrame(() => {
        revisionFrameRef.current = 0
        revisionBudgetRef.current = 0
      })
    }
    setRevision((value) => value + 1)
    onLayoutChangeRef.current?.()
  }, [rootRef, sizer])

  /** 同步表格相对滚动视口的可见范围（只改数值，行高采集由窗口 / 尺寸变化触发） */
  const syncViewport = useCallback(() => {
    const host = rootRef.current
    if (!host) return
    const table = host.querySelector('table')
    if (!table) return
    if (!scrollerRef.current) scrollerRef.current = findDocTableScrollContainer(host)
    const next = readDocTableRowViewport(table, scrollerRef.current)
    if (!next) return
    setViewport((current) => {
      const top = Math.abs(next.offsetTop - current.top) > 0.5 ? next.offsetTop : current.top
      const height = next.height > 0 && Math.abs(next.height - current.height) > 0.5 ? next.height : current.height
      return top === current.top && height === current.height ? current : { top, height }
    })
  }, [rootRef])

  useEffect(() => {
    measure()
    onLayoutChangeRef.current?.()
  }, [itemsKey, measure])

  useEffect(() => {
    measure()
  }, [heights, measure])

  useEffect(() => {
    const host = rootRef.current
    if (!host) return
    scrollerRef.current = findDocTableScrollContainer(host)
    syncViewport()
    measure()
    const scroller = scrollerRef.current
    let frame = 0
    const onScroll = () => {
      if (frame || typeof window === 'undefined') return
      frame = window.requestAnimationFrame(() => {
        frame = 0
        syncViewport()
      })
    }
    if (scroller) scroller.addEventListener('scroll', onScroll, { passive: true })
    else window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    let widthObserver: ResizeObserver | null = null
    if (typeof ResizeObserver === 'function') {
      let lastWidth = host.clientWidth
      widthObserver = new ResizeObserver(() => {
        const width = host.clientWidth
        if (Math.abs(width - lastWidth) < 0.5) return
        lastWidth = width
        // 列宽没变时仍要重新量已挂载行：正文栏变窄会改变单元格换行
        measure()
      })
      widthObserver.observe(host)
    }
    return () => {
      if (frame) window.cancelAnimationFrame(frame)
      if (revisionFrameRef.current) {
        window.cancelAnimationFrame(revisionFrameRef.current)
        revisionFrameRef.current = 0
      }
      if (scroller) scroller.removeEventListener('scroll', onScroll)
      else window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
      widthObserver?.disconnect()
    }
  }, [measure, rootRef, syncViewport])

  return { items }
}
