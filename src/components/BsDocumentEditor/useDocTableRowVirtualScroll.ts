/**
 * 表格行窗口化（React 绑定）。
 *
 * sizer、行高缓存、测量预算与视口换算都在 ui-shared 的 `dom/docTableRowVirtualizer`。
 * 这里保持「渲染期算片段、提交后量行高」的时序：数据行高变化时同一帧就渲染新片段，
 * 不会先渲染一帧旧片段再补；测量回来后再推一次重渲染，把实测占位高度落下去。
 */
import { useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { WorkDocTableRowItem } from '@zengchaowu/shared/functions/work/workDocTableRowVirtualization'
import { createDocTableRowVirtualizer } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docTableRowVirtualizer'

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
  /**
   * 关闭窗口化、整表渲染。
   *
   * 有跨行合并时必须走这条：合并格要跨过相邻行，而窗口化会把中间行换成占位行，
   * 浏览器无法把 rowspan 落到占位行上。
   */
  disabled?: boolean
  /** 挂载窗口或行高变化：宿主据此让行列控制条重新测量 */
  onLayoutChange?: () => void
}

/** 表格行窗口化：渲染片段、滚动同步、行高实测校正 */
export function useDocTableRowVirtualScroll(options: DocTableRowVirtualOptions) {
  const { heights } = options

  /** 控制器只建一次，回调里通过 ref 取最新一次渲染的依赖 */
  const latest = useRef(options)
  latest.current = options

  const [virtualizer] = useState(() =>
    createDocTableRowVirtualizer({
      getRoot: () => latest.current.rootRef.current,
      getHeights: () => latest.current.heights,
      getCacheKey: () => latest.current.cacheKey ?? null,
      getPinnedRows: () => latest.current.pinnedRows,
      onLayoutChange: () => latest.current.onLayoutChange?.(),
    }),
  )
  /** 测量回来改了片段：靠它推一次重渲染（片段本身在渲染期取） */
  const [, bumpItems] = useState(0)

  const items = options.disabled ? fullRowItems(heights.length) : renderItems(virtualizer)

  useEffect(() => {
    const before = virtualizer.getItems()
    virtualizer.measure()
    if (virtualizer.getItems() !== before) bumpItems((value) => value + 1)
    latest.current.onLayoutChange?.()
    // items 变化即窗口 / 占位高度变化：量一次真实行高
  }, [virtualizer, items])

  useEffect(() => {
    virtualizer.measure()
  }, [virtualizer, heights])

  useEffect(() => {
    virtualizer.attach()
    return () => virtualizer.destroy()
  }, [virtualizer])

  return { items }
}

/** 渲染期重算片段：与原先的 useMemo 等价，数据行高变化同一帧就生效 */
function renderItems(virtualizer: ReturnType<typeof createDocTableRowVirtualizer>) {
  virtualizer.rebuild()
  return virtualizer.getItems()
}

/** 关闭窗口化时的片段：整表逐行输出，跨行合并才能落到真实行上 */
function fullRowItems(count: number): WorkDocTableRowItem[] {
  return Array.from({ length: Math.max(count, 0) }, (_, index) => ({
    kind: 'row' as const,
    key: `row:${index}`,
    index,
  }))
}
