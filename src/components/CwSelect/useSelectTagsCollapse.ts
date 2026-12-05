import { useEffect, useState } from 'react'
import { computeVisibleTagCount } from '@zengchaowu/shared/functions/ui/selectMultipleTags'

/** 多选标签折叠的注入项 */
export interface UseSelectTagsCollapseDeps<T extends { label: string }> {
  /** 全部已选标签 */
  selectedTags: T[]
  /** 允许的最大行数；未设置不折叠 */
  maxRows: number | undefined
  /** 是否已折叠为「全选」单标签（此时不展示任何标签） */
  showCollapsedSelectAll: boolean
  /** 标签容器（测量 offsetTop 用） */
  containerRef: { current: HTMLElement | null }
}

/**
 * 多选标签的可视化折叠：超出 `maxRows` 行时只保留能完整放下的标签，其余折成「+N」。
 *
 * 测量（offsetTop / padding）留在组件侧，纯计算走 `computeVisibleTagCount`。
 */
export function useSelectTagsCollapse<T extends { label: string }>(
  deps: UseSelectTagsCollapseDeps<T>,
) {
  const [visibleTags, setVisibleTags] = useState(deps.selectedTags)
  const [showMoreTag, setShowMoreTag] = useState(false)
  const [moreCount, setMoreCount] = useState(0)
  const { selectedTags, maxRows, showCollapsedSelectAll, containerRef } = deps

  useEffect(() => {
    if (showCollapsedSelectAll) {
      setVisibleTags([])
      setShowMoreTag(false)
      setMoreCount(0)
      return
    }
    setVisibleTags(selectedTags)
    setShowMoreTag(false)
    setMoreCount(0)
  }, [selectedTags, showCollapsedSelectAll])

  useEffect(() => {
    if (showCollapsedSelectAll) return
    if (!maxRows || maxRows <= 0) return
    if (visibleTags.length !== selectedTags.length) return

    const container = containerRef.current
    if (!container) return
    const elements = Array.from(
      container.querySelectorAll<HTMLElement>('[data-cw-select-tag]'),
    )
    const first = elements[0]
    if (!first) return
    const tagHeight = first.offsetHeight
    if (!tagHeight) return

    // 与 tagsContainer 的 gap-1（0.25rem）一致
    const gap = 4
    const computedStyle = getComputedStyle(container)
    const paddingY =
      (parseFloat(computedStyle.paddingTop) || 0) +
      (parseFloat(computedStyle.paddingBottom) || 0)

    const visibleCount = computeVisibleTagCount({
      tagOffsets: elements.map((el) => el.offsetTop),
      tagHeight,
      maxRows,
      gap,
      paddingY,
    })
    if (visibleCount >= selectedTags.length) return

    setVisibleTags(selectedTags.slice(0, visibleCount))
    setShowMoreTag(true)
    setMoreCount(selectedTags.length - visibleCount)
  }, [maxRows, showCollapsedSelectAll, visibleTags, selectedTags, containerRef])

  return { visibleTags, showMoreTag, moreCount }
}