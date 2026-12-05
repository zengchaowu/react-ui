/**
 * 可编辑网格归一化：把宿主传入的网格补齐成矩形网格，并按来源对象缓存结果。
 *
 * 缓存的意义：切回同一张工作表时直接复用，避免每次切换都重新
 * rectangularize + 克隆全表样式（大表这是切换卡顿的主因）。
 */
import type { CwEditableGrid } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import { normalizeSheet } from '@zengchaowu/ui-shared/components/CwEditableTable/functions/workbook'

const normalizedGridCache = new WeakMap<object, CwEditableGrid>()

/** 宿主网格 → 内核网格（同一来源对象命中缓存） */
export function toEditableGrid(value: CwEditableGrid | undefined): CwEditableGrid {
  if (value) {
    const cached = normalizedGridCache.get(value)
    if (cached) return cached
  }
  const normalized = normalizeSheet({
    name: '',
    cells: value?.cells ?? [[null]],
    merges: value?.merges ?? [],
    colWidths: value?.colWidths,
    rowHeights: value?.rowHeights,
    styles: value?.styles,
  })
  const grid: CwEditableGrid = {
    cells: normalized.cells,
    merges: normalized.merges,
    colWidths: normalized.colWidths,
    rowHeights: normalized.rowHeights,
    styles: normalized.styles,
  }
  if (value) normalizedGridCache.set(value, grid)
  return grid
}