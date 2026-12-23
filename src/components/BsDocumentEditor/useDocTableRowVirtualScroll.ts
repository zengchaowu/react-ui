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
  readDocTableRowHeightCache,
  readDocTableRowViewport,
  writeDocTableRowHeightCache,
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
  /**
   * 行高实测缓存键：同一张表的数据对象在虚拟窗口卸载 / 重挂时保持不变。
   * 不缓存实测行高的话，重挂后会先按数据行高（如统一的 40）占位，随后实测撑高，占位高度来回跳动。
   */
  cacheKey?: object | null
  /** 必须常驻的行下标（正在编辑的单元格所在行） */
  pinnedRows?: readonly number[]
  /** 挂载窗口或行高变化：宿主据此让行列控制条重新测量 */
  onLayoutChange?: () => void
}

/** 表格行窗口化：渲染片段、滚动同步、行高实测校正 */
export function useDocTableRowVirtualScroll(options: DocTableRowVirtualOptions) {
  const { rootRef, heights, pinnedRows } = options
  const cacheKey = options.cacheKey ?? null
  const sizerRef = useRef(createWorkDocTableRowSizer())
  const sizer = sizerRef.current
  /** 视口顶部相对表格顶部的偏移（px，可为负）与可视高度：存 ref，窗口不变时滚动不触发重渲染 */
  const viewportRef = useRef({ top: 0, height: DEFAULT_TABLE_VIEWPORT_HEIGHT })
  /** 行高回写版本号：采集到新高度后 +1，驱动占位高度重新计算 */
  const [revision, setRevision] = useState(0)
  /** 虚拟窗口变化版本号：只有行窗口/占位高度真正变化时才重渲染 */
  const [, setRenderTick] = useState(0)
  const onLayoutChangeRef = useRef(options.onLayoutChange)
  onLayoutChangeRef.current = options.onLayoutChange
  const scrollerRef = useRef<HTMLElement | null>(null)

  /** 常驻行：按内容签名稳定引用，内容没变时复用同一个数组 */
  const pinnedKey = pinnedRows?.join(',') ?? ''
  const pinned = useMemo(
    () => (pinnedKey ? pinnedKey.split(',').map((value) => Number(value)) : []),
    [pinnedKey],
  )

  const appliedCacheKeyRef = useRef<object | null | undefined>(undefined)
  /** 上一次构建的片段与签名：窗口与占位高度都没变时复用同一数组 */
  const itemsCacheRef = useRef<WorkDocTableRowItem[]>([])
  const itemsKeyRef = useRef('')
  const pinnedRef = useRef(pinned)
  pinnedRef.current = pinned

  const items = useMemo<WorkDocTableRowItem[]>(() => {
    sizer.setRowHeights(heights)
    if (cacheKey !== appliedCacheKeyRef.current) {
      appliedCacheKeyRef.current = cacheKey
      const cache = readDocTableRowHeightCache(cacheKey, heights.length)
      if (cache) {
        for (let index = 0; index < cache.length; index += 1) {
          const height = cache[index]
          if (height != null) sizer.measure(index, height)
        }
      }
    }
    void revision
    const plan = sizer.plan(viewportRef.current.top, viewportRef.current.height)
    const signature = `${sizer.count}|${plan.start}|${plan.end}|${plan.paddingTop}|${plan.paddingBottom}|${plan.totalHeight}|${pinned.join(',')}`
    if (signature === itemsKeyRef.current) return itemsCacheRef.current
    itemsKeyRef.current = signature
    itemsCacheRef.current = buildWorkDocTableRowItems(sizer, plan, pinned)
    return itemsCacheRef.current
    // revision 参与依赖：实测高度回写后占位高度必须跟着变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heights, pinned, revision, sizer])

  const itemsRef = useRef(items)
  itemsRef.current = items

  /** 片段签名：窗口与占位高度没变就不重测，避免每个字符都触发一次布局读取 */
  const itemsKey = items
    .map((item) => (item.kind === 'spacer' ? `s${item.start}:${item.end}:${item.height}` : `${item.index}`))
    .join(',')

  const revisionBudgetRef = useRef(0)
  const revisionFrameRef = useRef(0)

  /** 采集当前挂载行的真实高度并回写索引 */
  const measure = useCallback(() => {
    if (revisionBudgetRef.current >= MAX_REVISION_PER_FRAME) return
    const host = rootRef.current
    const table = host?.querySelector('table') ?? null
    if (!table) return
    const indices = itemsRef.current.flatMap((item) => (item.kind === 'row' ? [item.index] : []))
    const measured = measureDocTableRows(table, indices)
    if (!measured.length) return
    if (sizer.measureMany(measured) === 0) return
    writeDocTableRowHeightCache(
      cacheKey,
      heights.length,
      measured.map((entry) => ({ index: entry.index, height: sizer.heightOf(entry.index) })),
    )
    // 滚动位置交给浏览器原生 scroll anchoring 补偿，避免手动改 scrollTop 打断滚轮平滑滚动动画
    revisionBudgetRef.current += 1
    if (!revisionFrameRef.current && typeof window !== 'undefined') {
      revisionFrameRef.current = window.requestAnimationFrame(() => {
        revisionFrameRef.current = 0
        revisionBudgetRef.current = 0
      })
    }
    setRevision((value) => value + 1)
    onLayoutChangeRef.current?.()
  }, [cacheKey, heights, rootRef, sizer])

  /** 同步表格相对滚动视口的可见范围：只更新 ref，窗口签名变化才触发重渲染 */
  const syncViewport = useCallback(() => {
    const host = rootRef.current
    if (!host) return
    const table = host.querySelector('table')
    if (!table) return
    if (!scrollerRef.current) scrollerRef.current = findDocTableScrollContainer(host)
    const next = readDocTableRowViewport(table, scrollerRef.current)
    if (!next) return
    const current = viewportRef.current
    const top = Math.abs(next.offsetTop - current.top) > 0.5 ? next.offsetTop : current.top
    const height = next.height > 0 && Math.abs(next.height - current.height) > 0.5 ? next.height : current.height
    if (top === current.top && height === current.height) return
    viewportRef.current = { top, height }
    const plan = sizer.plan(top, height)
    const signature = `${sizer.count}|${plan.start}|${plan.end}|${plan.paddingTop}|${plan.paddingBottom}|${plan.totalHeight}|${pinnedRef.current.join(',')}`
    if (signature !== itemsKeyRef.current) setRenderTick((value) => value + 1)
  }, [rootRef, sizer])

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
      let lastHeight = host.clientHeight
      widthObserver = new ResizeObserver(() => {
        const width = host.clientWidth
        const height = host.clientHeight
        if (Math.abs(width - lastWidth) < 0.5 && Math.abs(height - lastHeight) < 0.5) return
        lastWidth = width
        lastHeight = height
        // 列宽变化会改变单元格换行；高度变化来自单元格图片 / 字体晚加载，
        // 都可能改变行高，必须在绘制前同步测量并补偿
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
