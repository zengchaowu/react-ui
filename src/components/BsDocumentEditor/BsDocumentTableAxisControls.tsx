import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from 'react'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { designPxToRem } from '@zengchaowu/ui-shared/functions/ui/cwRemSize'
import { WORK_DOC_TABLE_MIN_TRACK_SIZE } from '@zengchaowu/shared/functions/work/workDocTable'
import {
  type WorkDocTableLayout,
  WORK_DOC_TABLE_SCOPE_SELECTOR,
  emptyWorkDocTableLayout,
  isSameWorkDocTableLayout,
  readWorkDocTableLayout,
  resolveWorkDocTableColDotTransform,
  resolveWorkDocTableCellButtonPosition,
  resolveWorkDocTableDotHighlight,
  resolveWorkDocTableRowDotTransform,
  workDocTableColBoundaries,
  workDocTableRowBoundaries,
  workDocTableRowEdges,
  type WorkDocTableCellAnchor,
} from '@zengchaowu/shared/functions/work/workDocTableLayout'
import {
  type WorkDocTableInteractivityState,
  createWorkDocTableInteractivity,
  isWorkDocTableControlsVisible,
} from '@zengchaowu/shared/functions/work/workDocTableInteractivity'
import {
  createPointerDragSession,
  readBrowserPointerDragSessionDeps,
} from '@zengchaowu/shared/functions/dom/createPointerDragSession'
import { showCwContextMenu } from '../CwContextMenu'
import type { CwContextMenuItem } from '../CwContextMenu'

const barClass =
  'pointer-events-auto absolute bg-[var(--bg-color-secondarycontainer)] transition-colors hover:bg-[var(--bg-color-component)]'
const dotClass =
  'pointer-events-auto absolute flex h-3 w-3 cursor-pointer items-center justify-center border-0 bg-transparent p-0'
const dotVisual =
  'h-[5px] w-[5px] rounded-full bg-[color-mix(in_srgb,var(--text-color-secondary)_30%,transparent)]'

/** 从事件目标解析悬停 / 右键命中的单元格下标 */
function readTableCellAnchor(target: EventTarget | null, host: HTMLElement | null): WorkDocTableCellAnchor | null {
  if (!(target instanceof Element) || !host) return null
  const cell = target.closest<HTMLElement>('[data-cw-doc-cell]')
  if (!cell || !host.contains(cell)) return null
  const row = Number(cell.dataset.cwDocRow)
  const col = Number(cell.dataset.cwDocCol)
  return Number.isInteger(row) && Number.isInteger(col) ? { row, col } : null
}

function PlusIcon() {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true">
      <path d="M4 1v6M1 4h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

export interface BsDocumentTableAxisControlsProps {
  /** 行数 / 列数：控制条只按格子数量画，尺寸全部从真实 DOM 测量 */
  rowCount: number
  colCount: number
  /** 表格所在节点容器的选择器，用于测量单元格位置 */
  scopeSelector?: string
  /** 行列控制条 / 插入圆点是否可见；列宽行高拖拽热区不受此开关影响 */
  controlsVisible?: boolean
  onInsertRow?: (at: number) => void
  onDeleteRow?: (at: number) => void
  onInsertColumn?: (at: number) => void
  onDeleteColumn?: (at: number) => void
  /** 拖列边界：只改该列宽度 */
  onResizeColumn?: (index: number, width: number) => void
  /** 拖行边界：只改该行高度 */
  onResizeRow?: (index: number, height: number) => void
}

/**
 * 文档表格的行 / 列控制条（React 版）。
 *
 * 视觉对齐参考实现：列条在表格上方、行条在左侧，都是 12px 的浅灰长条，
 * 边界上的圆点是插入点（点击在该处插入行列）；悬停单元格时在单元格右侧纵向居中显示加号按钮，
 * 点击加号或右键单元格打开行列操作菜单（插入 / 删除行列）。
 *
 * 几何（分段、边界、圆点贴边偏移、悬停高亮）与拖拽会话全部来自
 * `@zengchaowu/shared` 的 `workDocTableLayout` / `createPointerDragSession`，
 * 本组件只负责测量触发时机、画出来，以及把指针事件接到 shared 上。
 */
export function BsDocumentTableAxisControls({
  rowCount,
  colCount,
  scopeSelector = WORK_DOC_TABLE_SCOPE_SELECTOR,
  controlsVisible,
  onInsertRow,
  onDeleteRow,
  onInsertColumn,
  onDeleteColumn,
  onResizeColumn,
  onResizeRow,
}: BsDocumentTableAxisControlsProps) {
  const t = useCommonDocEditorText()
  const rootRef = useRef<HTMLDivElement | null>(null)
  /** 最近一次测量得到的行列几何 */
  const [layout, setLayout] = useState<WorkDocTableLayout>(emptyWorkDocTableLayout)
  /** 指针悬停到的单元格：在其右侧纵向居中位置显示加号按钮 */
  const [hoverCell, setHoverCell] = useState<WorkDocTableCellAnchor | null>(null)
  /** 悬停在插入圆点上：圆点变蓝色加号，并高亮对应整列 / 整行的边框 */
  const [dotHover, setDotHover] = useState<{ axis: 'col' | 'row'; edge: number } | null>(null)
  const closeCellMenuRef = useRef<(() => void) | null>(null)
  /** 表格交互状态：悬停 / 聚焦，判定规则来自 shared */
  const [interactivity, setInteractivity] = useState<WorkDocTableInteractivityState>({ focused: false, hovered: false })
  /** 行列操作条只在表格被悬停或聚焦时显示；拖拽热区不受影响 */
  /** 悬停 / 聚焦时自动显示（宿主未显式指定时使用） */
  const autoVisible = isWorkDocTableControlsVisible(interactivity)
  /**
   * 行列条是否显示：宿主显式指定优先（传 `focused` 即「聚焦才显示」），否则按悬停 / 聚焦自动判断。
   * 层本身的可见性只看 `autoVisible`，保证拖拽热区在悬停时能被抓到。
   */
  const showControls = controlsVisible ?? autoVisible
  /** 拖拽中的边界参考线：跟随指针移动，松手即清除 */
  const [dragGuide, setDragGuide] = useState<{ axis: 'col' | 'row'; at: number } | null>(null)
  const stopBoundaryResizeRef = useRef<(() => void) | null>(null)

  const closeCellContextMenu = useCallback(() => {
    closeCellMenuRef.current?.()
    closeCellMenuRef.current = null
  }, [])

  /** 打开单元格右键菜单：插入 / 删除行列 */
  const openCellMenu = useCallback(
    (cell: WorkDocTableCellAnchor, point: { x: number; y: number; anchorRect?: DOMRect }) => {
      closeCellContextMenu()
      const items: CwContextMenuItem[] = [
        { key: 'insert-row-above', label: t('commonDocEditor.tableInsertRowAbove') },
        { key: 'insert-row-below', label: t('commonDocEditor.tableInsertRowBelow') },
        { key: 'insert-column-left', label: t('commonDocEditor.tableInsertColumnLeft') },
        {
          key: 'insert-column-right',
          label: t('commonDocEditor.tableInsertColumnRight'),
          dividerAfter: true,
        },
        { key: 'delete-row', label: t('commonDocEditor.tableDeleteRow'), danger: true },
        { key: 'delete-column', label: t('commonDocEditor.tableDeleteColumn'), danger: true },
      ]
      let close: () => void = () => {}
      const handle = showCwContextMenu({
        x: point.x,
        y: point.y,
        anchorRect: point.anchorRect,
        anchorOffset: point.anchorRect ? 4 : 0,
        placement: 'bottom-start',
        appearance: 'plain',
        items,
        onSelect: (key) => {
          if (key === 'insert-row-above') onInsertRow?.(cell.row)
          else if (key === 'insert-row-below') onInsertRow?.(cell.row + 1)
          else if (key === 'insert-column-left') onInsertColumn?.(cell.col)
          else if (key === 'insert-column-right') onInsertColumn?.(cell.col + 1)
          else if (key === 'delete-row') onDeleteRow?.(cell.row)
          else if (key === 'delete-column') onDeleteColumn?.(cell.col)
        },
        onClose: () => {
          if (closeCellMenuRef.current === close) closeCellMenuRef.current = null
        },
      })
      close = handle.close
      closeCellMenuRef.current = close
    },
    [closeCellContextMenu, onDeleteColumn, onDeleteRow, onInsertColumn, onInsertRow, t],
  )

  // 宿主每次渲染都会传入新的回调，`openCellMenu` 的引用随之变化；
  // 用 ref 承接最新实现，避免 pointermove / contextmenu 监听被反复解绑重绑。
  const openCellMenuRef = useRef(openCellMenu)
  openCellMenuRef.current = openCellMenu

  /** 点击悬停单元格右侧的加号按钮：在按钮下方打开同一套右键菜单 */
  const openHoverCellMenu = useCallback(
    (event: ReactMouseEvent<HTMLButtonElement>) => {
      if (!hoverCell) return
      event.preventDefault()
      event.stopPropagation()
      const rect = event.currentTarget.getBoundingClientRect()
      openCellMenu(hoverCell, { x: rect.left, y: rect.bottom, anchorRect: rect })
    },
    [hoverCell, openCellMenu],
  )

  const isDotHovered = (axis: 'col' | 'row', edge: number) =>
    dotHover?.axis === axis && dotHover.edge === edge

  const measure = useCallback(() => {
    const wrapper = rootRef.current?.closest(scopeSelector) as HTMLElement | null
    const next = readWorkDocTableLayout(wrapper)
    if (!next) return
    // 结构没变就不写回：ResizeObserver 每帧都可能回调，无脑赋值会让「测量 → 重渲染 → 再测量」抖动
    setLayout((current) => (isSameWorkDocTableLayout(current, next) ? current : next))
  }, [scopeSelector])

  useEffect(
    () => () => {
      stopBoundaryResizeRef.current?.()
      stopBoundaryResizeRef.current = null
      closeCellContextMenu()
    },
    [closeCellContextMenu],
  )

  /**
   * 拖列 / 行边界改尺寸：热区沿整条边（整列高 / 整行宽），
   * 尺寸按帧节流抛给宿主，由宿主写回表格数据。
   */
  const beginBoundaryResize = (
    axis: 'col' | 'row',
    index: number,
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (event.button !== 0) return
    event.preventDefault()
    event.stopPropagation()
    stopBoundaryResizeRef.current?.()
    const colSegment = axis === 'col'
      ? layout.colSegments.find((item) => item.index === index)
      : undefined
    const rowSegment = axis === 'row'
      ? layout.rowSegments.find((item) => item.index === index)
      : undefined
    const startSize = colSegment?.width ?? rowSegment?.height ?? 0
    if (!startSize) return
    const boundaryAt = colSegment
      ? colSegment.left + colSegment.width
      : rowSegment
        ? rowSegment.top + rowSegment.height
        : 0
    const deps = readBrowserPointerDragSessionDeps()
    if (!deps) return
    const session = createPointerDragSession(deps, {
      axis: axis === 'col' ? 'x' : 'y',
      startX: event.clientX,
      startY: event.clientY,
      startSize,
      minSize: WORK_DOC_TABLE_MIN_TRACK_SIZE,
      cursor: axis === 'col' ? 'col-resize' : 'row-resize',
      onResize: (size) => {
        // 参考线按指针位移走，和表格重排解耦，不会停在初始边界上
        setDragGuide({ axis, at: boundaryAt + (size - startSize) })
        if (axis === 'col') onResizeColumn?.(index, size)
        else onResizeRow?.(index, size)
        // 列宽变化不一定改变宿主尺寸，ResizeObserver 不会触发；渲染完成后主动重新测量
        requestAnimationFrame(measure)
      },
      onActiveChange: (next) => setDragGuide(next ? { axis, at: boundaryAt } : null),
    })
    // 会话自己幂等：拖动结束再调用 stop 是空操作，卸载时统一收口
    stopBoundaryResizeRef.current = () => session.stop()
  }

  useEffect(() => {
    const frame = requestAnimationFrame(measure)
    const wrapper = rootRef.current?.closest(scopeSelector)
    const observer = wrapper && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (observer && wrapper) observer.observe(wrapper)
    // 表格内部滚动不改变容器尺寸，ResizeObserver 不会触发，只能捕获 scroll（不冒泡，用 capture）
    let scrollFrame = 0
    const onScroll = () => {
      if (scrollFrame) return
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0
        measure()
      })
    }
    window.addEventListener('scroll', onScroll, true)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('scroll', onScroll, true)
      if (scrollFrame) cancelAnimationFrame(scrollFrame)
    }
  }, [measure, scopeSelector])

  useEffect(() => {
    const frame = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(frame)
  }, [rowCount, colCount, measure])

  /** 悬停 / 聚焦状态交给 shared：点到表格外部收起、焦点在内部保持 */
  useEffect(() => {
    const host = rootRef.current?.closest(scopeSelector) as HTMLElement | null
    if (!host) return
    const subscription = createWorkDocTableInteractivity({ host, document }, setInteractivity)
    return () => subscription.stop()
  }, [scopeSelector])

  /** 单元格悬停跟踪与右键菜单：悬停显示加号，右键单元格打开行列操作菜单 */
  useEffect(() => {
    const host = rootRef.current?.closest(scopeSelector) as HTMLElement | null
    if (!host) return
    const onPointerMove = (event: PointerEvent) => {
      const target = event.target
      // 指针移到浮层按钮 / 热区 / 控制条上时保留当前单元格，否则加号会在点击前消失
      if (target instanceof Node && rootRef.current?.contains(target)) return
      const next = readTableCellAnchor(target, host)
      setHoverCell((current) => {
        if (current && next && current.row === next.row && current.col === next.col) return current
        if (!current && !next) return current
        return next
      })
    }
    const onPointerLeave = () => setHoverCell(null)
    const onContextMenu = (event: MouseEvent) => {
      const target = event.target
      if (target instanceof Node && rootRef.current?.contains(target)) return
      const cell = readTableCellAnchor(target, host)
      if (!cell) return
      event.preventDefault()
      event.stopPropagation()
      openCellMenuRef.current(cell, { x: event.clientX, y: event.clientY })
    }
    host.addEventListener('pointermove', onPointerMove)
    host.addEventListener('pointerleave', onPointerLeave)
    host.addEventListener('contextmenu', onContextMenu)
    return () => {
      host.removeEventListener('pointermove', onPointerMove)
      host.removeEventListener('pointerleave', onPointerLeave)
      host.removeEventListener('contextmenu', onContextMenu)
    }
  }, [scopeSelector])

  const colBoundaries = useMemo(() => workDocTableColBoundaries(layout.colSegments), [layout])
  const rowBoundaries = useMemo(() => workDocTableRowBoundaries(layout.rowSegments), [layout])
  const rowEdges = useMemo(() => workDocTableRowEdges(layout.rowSegments), [layout])
  const dotHighlight = useMemo(() => resolveWorkDocTableDotHighlight(dotHover, layout), [dotHover, layout])
  const hoverCellPosition = useMemo(
    () => (hoverCell ? resolveWorkDocTableCellButtonPosition(layout, hoverCell) : null),
    [hoverCell, layout],
  )

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 z-[var(--z-index-above-top)] transition-opacity duration-150"
      style={{ visibility: autoVisible ? 'visible' : 'hidden', opacity: autoVisible ? 1 : 0 }}
      contentEditable={false}
    >
      {/* 插入位置预览：圆点所在的那条边描蓝 */}
      {dotHighlight?.axis === 'col' ? (
        <div
          className="pointer-events-none absolute bg-[var(--brand-color-6)]"
          style={{
            left: `${Math.min(Math.max(dotHighlight.at - 1, 0), Math.max(layout.contentWidth - 2, 0))}px`,
            top: '0px',
            width: designPxToRem(2),
            height: '100%',
          }}
        />
      ) : dotHighlight?.axis === 'row' ? (
        <div
          className="pointer-events-none absolute bg-[var(--brand-color-6)]"
          style={{ top: `${dotHighlight.at - 1}px`, left: '0px', height: designPxToRem(2), width: '100%' }}
        />
      ) : null}

      {/* 拖拽边界参考线：跟随指针移动 */}
      {dragGuide?.axis === 'col' ? (
        <div
          className="pointer-events-none absolute top-0 h-full w-0.5 -translate-x-1/2 bg-[var(--brand-color-6)]"
          style={{ left: `${dragGuide.at}px` }}
        />
      ) : dragGuide?.axis === 'row' ? (
        <div
          className="pointer-events-none absolute left-0 h-0.5 w-full -translate-y-1/2 bg-[var(--brand-color-6)]"
          style={{ top: `${dragGuide.at}px` }}
        />
      ) : null}

      {/* 列 / 行边界拖拽热区：悬停只改光标 */}
      {colBoundaries.map((boundary) => (
        <div
          key={`col-boundary-${boundary.index}`}
          className="pointer-events-auto absolute top-0 h-full w-[3px] -translate-x-1/2 cursor-col-resize"
          style={{ left: `${boundary.at}px` }}
          onPointerDown={(event) => beginBoundaryResize('col', boundary.index, event)}
        />
      ))}
      {rowBoundaries.map((boundary) => (
        <div
          key={`row-boundary-${boundary.index}`}
          className="pointer-events-auto absolute left-0 h-[3px] w-full -translate-y-1/2 cursor-row-resize"
          style={{ top: `${boundary.at}px` }}
          onPointerDown={(event) => beginBoundaryResize('row', boundary.index, event)}
        />
      ))}

      {/* 悬停单元格：右侧纵向居中显示加号按钮，点击打开行列操作菜单 */}
      {hoverCellPosition && !dragGuide ? (
        <button
          type="button"
          tabIndex={-1}
          className="pointer-events-auto absolute z-[var(--z-index-float)] flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] p-0 text-[var(--text-color-primary)] shadow-[var(--shadow-2)] transition-colors hover:bg-[var(--bg-color-component-hover)]"
          style={{ left: `${hoverCellPosition.left}px`, top: `${hoverCellPosition.top}px` }}
          aria-label={t('commonDocEditor.tableActions')}
          title={t('commonDocEditor.tableActions')}
          onPointerDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          onClick={openHoverCellMenu}
          onContextMenu={openHoverCellMenu}
        >
          <svg width="14" height="14" fill="none" viewBox="0 0 16 16" aria-hidden="true">
            <path
              fill="currentColor"
              fillRule="evenodd"
              d="M8 1.35a.65.65 0 0 0-.65.65v5.35H2a.65.65 0 1 0 0 1.3h5.35V14a.65.65 0 1 0 1.3 0V8.65H14a.65.65 0 1 0 0-1.3H8.65V2A.65.65 0 0 0 8 1.35Z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      ) : null}

      {/* 列控制条：表格上方；只在表格内部聚焦时显示 */}
      {showControls ? (
        <div className="absolute left-0 right-0 -top-3 h-3">
          {layout.colSegments.map((segment) => (
            <div
              key={`col-${segment.index}`}
              className={barClass}
              style={{ left: `${segment.left}px`, width: `${segment.width}px`, height: '0.75rem' }}
            />
          ))}
          {layout.colDots.map((dot) => (
            <button
              key={`col-dot-${dot.index}`}
              type="button"
              tabIndex={-1}
              className={dotClass}
              style={{
                left: `${dot.left}px`,
                top: '50%',
                // 贴表格内沿：位于可视左沿时向右展开，位于可视右沿时向左展开，其余居中压在边界上
                transform: `translate(${resolveWorkDocTableColDotTransform(dot.left, layout.contentWidth)}, -50%)`,
              }}
              aria-label={t('commonDocEditor.tableInsertColumn')}
              title={t('commonDocEditor.tableInsertColumn')}
              onPointerEnter={() => setDotHover({ axis: 'col', edge: dot.index })}
              onPointerLeave={() => setDotHover(null)}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => onInsertColumn?.(dot.index)}
            >
              {/* 静止圆点与加号圈是两个图层：圆点常驻，加号圈 hover 时从中心放大盖住它 */}
              <span className={dotVisual} />
              <span
                className="pointer-events-none absolute left-1/2 top-1/2 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--brand-color-6)] text-white shadow-sm transition-all duration-150"
                style={{
                  transform: `translate(-50%, -50%) scale(${isDotHovered('col', dot.index) ? 1.6 : 0.3})`,
                  opacity: isDotHovered('col', dot.index) ? 1 : 0,
                }}
              >
                <PlusIcon />
              </span>
              <span
                className="pointer-events-none absolute bottom-full left-1/2 mb-3 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-0.5 [font-size:var(--font-size-xs)] leading-none transition-opacity duration-150"
                style={{
                  backgroundColor: 'var(--text-color-primary)',
                  color: 'var(--bg-color-container)',
                  opacity: isDotHovered('col', dot.index) ? 1 : 0,
                  transitionDelay: isDotHovered('col', dot.index) ? '300ms' : '0ms',
                }}
              >
                {t('commonDocEditor.tableInsertColumn')}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {/* 行控制条：表格左侧；只在表格内部聚焦时显示 */}
      {showControls ? (
        <div className="absolute top-0 -left-3 w-3">
          {layout.rowSegments.map((segment) => (
            <div
              key={`row-${segment.index}`}
              className={barClass}
              style={{ top: `${segment.top}px`, height: `${segment.height}px`, width: '0.75rem' }}
            />
          ))}
          {rowEdges.map((edge, index) => (
            <button
              key={`row-dot-${index}`}
              type="button"
              tabIndex={-1}
              className={dotClass}
              style={{
                left: '50%',
                top: `${edge}px`,
                transform: `translate(-50%, ${resolveWorkDocTableRowDotTransform(index, rowEdges.length)})`,
              }}
              aria-label={t('commonDocEditor.tableInsertRow')}
              title={t('commonDocEditor.tableInsertRow')}
              onPointerEnter={() => setDotHover({ axis: 'row', edge: index })}
              onPointerLeave={() => setDotHover(null)}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={() => onInsertRow?.(index)}
            >
              {/* 静止圆点与加号圈是两个图层：圆点常驻，加号圈 hover 时从中心放大盖住它 */}
              <span className={dotVisual} />
              <span
                className="pointer-events-none absolute left-1/2 top-1/2 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--brand-color-6)] text-white shadow-sm transition-all duration-150"
                style={{
                  transform: `translate(-50%, -50%) scale(${isDotHovered('row', index) ? 1.6 : 0.3})`,
                  opacity: isDotHovered('row', index) ? 1 : 0,
                }}
              >
                <PlusIcon />
              </span>
              <span
                className="pointer-events-none absolute left-full top-1/2 ml-3 -translate-y-1/2 whitespace-nowrap rounded px-1.5 py-0.5 [font-size:var(--font-size-xs)] leading-none transition-opacity duration-150"
                style={{
                  backgroundColor: 'var(--text-color-primary)',
                  color: 'var(--bg-color-container)',
                  opacity: isDotHovered('row', index) ? 1 : 0,
                  transitionDelay: isDotHovered('row', index) ? '300ms' : '0ms',
                }}
              >
                {t('commonDocEditor.tableInsertRow')}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default BsDocumentTableAxisControls
