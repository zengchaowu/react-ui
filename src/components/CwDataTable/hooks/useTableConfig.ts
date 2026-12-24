import { useMemo } from 'react'
import type { CwDataTableConfig } from '../types'

/**
 * 表格配置提取 Hook
 */
export function useTableConfig(config: CwDataTableConfig) {
  const columns = config.columns
  const showHeader = config.showHeader !== false
  const fixedLeftColumns = config.fixedLeftColumns ?? 0
  const fixedRightColumns = config.fixedRightColumns ?? 0
  const rowHeight = config.rowHeight ?? 50
  const rowHeightKey = config.rowHeightKey
  const virtualScroll = config.virtualScroll ?? false
  const virtualBuffer = config.virtualBuffer ?? 3
  const resizable = config.resizable !== false
  /** 拖动时是否实时改写列宽（大表格可关掉，改由调用方画参考线） */
  const resizeLive = config.resizeLive !== false
  const showOverflowTooltip = config.showOverflowTooltip !== false
  const sortConfig = useMemo(() => config.sort ?? {}, [config.sort])
  const defaultSortable = sortConfig.defaultSortable ?? false
  const rowKey = config.rowKey
  /** 行级属性透传（class / data-* / 事件） */
  const rowAttrs = config.rowAttrs
  const columnSelectConfig = config.columnSelect
  /** 是否从表体同步列宽（默认开启） */
  const syncWidthsFromBody = config.syncColumnWidthsFromBody !== false
  const defaultExpandFillColumns = config.defaultExpandFillColumns === true
  const stretchFitColumnsToContainer = config.stretchFitColumnsToContainer === true
  /** 流式 Markdown 表：只在新行提交时重测列宽 */
  const measureOnRowCommitOnly = config.measureOnRowCommitOnly === true
  /** fitContent 列余量分配策略 */
  const fitRemainderStrategy = config.fitRemainderStrategy ?? 'scale'
  const bodyLayout = config.bodyLayout ?? 'fill'

  return {
    columns,
    showHeader,
    fixedLeftColumns,
    fixedRightColumns,
    rowHeight,
    rowHeightKey,
    virtualScroll,
    virtualBuffer,
    resizable,
    resizeLive,
    showOverflowTooltip,
    sortConfig,
    defaultSortable,
    rowKey,
    rowAttrs,
    columnSelectConfig,
    syncWidthsFromBody,
    defaultExpandFillColumns,
    stretchFitColumnsToContainer,
    measureOnRowCommitOnly,
    fitRemainderStrategy,
    bodyLayout,
  }
}
