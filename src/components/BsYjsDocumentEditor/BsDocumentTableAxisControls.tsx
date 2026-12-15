import { useCallback, useEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { designPxToRem } from '@zengchaowu/ui-shared/functions/ui/cwRemSize'

const barClass =
  'pointer-events-auto absolute bg-[var(--bg-color-secondarycontainer)] transition-colors hover:bg-[var(--bg-color-component)]'
const dotClass =
  'pointer-events-auto absolute flex h-3 w-3 cursor-pointer items-center justify-center border-0 bg-transparent p-0'
const dotVisual =
  'h-[5px] w-[5px] rounded-full bg-[color-mix(in_srgb,var(--text-color-secondary)_30%,transparent)]'
const deleteClass =
  'pointer-events-auto absolute z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-secondary)] shadow-[var(--shadow-2)] hover:text-[var(--text-color-primary)]'

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.2c.04.6.54 1.05 1.14 1.05h3.52c.6 0 1.1-.45 1.14-1.05l.6-8.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * 量一批格子的真实盒子：`data-cw-doc-row="0"` 取整行列宽、`data-cw-doc-col="0"` 取整列行高，
 * 只查首行 / 首列，避免每次测量都遍历 n×m 个格子。
 */
function readCellBoxes(
  wrapper: HTMLElement,
  base: DOMRect,
  selector: string,
  key: 'cwDocRow' | 'cwDocCol',
  axis: 'x' | 'y',
): [number, { start: number; end: number }][] {
  const boxes = new Map<number, { start: number; end: number }>()
  wrapper.querySelectorAll<HTMLElement>(selector).forEach((cell) => {
    const index = Number(cell.dataset[key])
    const rect = cell.getBoundingClientRect()
    if (!Number.isInteger(index) || index < 0 || rect.width <= 1 || rect.height <= 1) return
    if (axis === 'x') {
      boxes.set(index, { start: rect.left - base.left, end: rect.right - base.left })
    } else {
      boxes.set(index, { start: rect.top - base.top, end: rect.bottom - base.top })
    }
  })
  return [...boxes.entries()].sort((a, b) => a[0] - b[0])
}

export interface BsDocumentTableAxisControlsProps {
  /** 行数 / 列数：控制条只按格子数量画，尺寸全部从真实 DOM 测量 */
  rowCount: number
  colCount: number
  /** 表格所在节点容器的选择器，用于测量单元格位置 */
  scopeSelector?: string
  onInsertRow?: (at: number) => void
  onDeleteRow?: (at: number) => void
  onInsertColumn?: (at: number) => void
  onDeleteColumn?: (at: number) => void
  /** 拖列边界：只改该列宽度 */
  onResizeColumn?: (index: number, width: number) => void
  /** 拖行边界：只改该行高度 */
  onResizeRow?: (index: number, height: number) => void
}

export function BsDocumentTableAxisControls({
  rowCount,
  colCount,
  scopeSelector = '.work-doc-table',
  onInsertRow,
  onDeleteRow,
  onInsertColumn,
  onDeleteColumn,
  onResizeColumn,
  onResizeRow,
}: BsDocumentTableAxisControlsProps) {
  const t = useCommonDocEditorText()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [colSegments, setColSegments] = useState<{ index: number; left: number; width: number }[]>([])
  const [rowSegments, setRowSegments] = useState<{ index: number; top: number; height: number }[]>([])
  /** 列边界（圆点）的真实横坐标：表格横向滚动后按真实位置画，滚出容器的边界不渲染 */
  const [colDots, setColDots] = useState<{ index: number; left: number }[]>([])
  /** 表格容器可视宽度，用来判断首 / 末边界是否贴边 */
  const [contentWidth, setContentWidth] = useState(0)
  const [hover, setHover] = useState<{ axis: 'col' | 'row'; index: number } | null>(null)
  /** 悬停在插入圆点上：圆点变蓝色加号，并高亮对应整列 / 整行的边框 */
  const [dotHover, setDotHover] = useState<{ axis: 'col' | 'row'; edge: number } | null>(null)
  /** 是否在表格内部聚焦：只有聚焦（正在编辑单元格）才浮出控制条 */
  const [focused, setFocused] = useState(false)

  const isDotHovered = (axis: 'col' | 'row', edge: number) =>
    dotHover?.axis === axis && dotHover.edge === edge

  /** 正在拖拽的边界：只有拖动时才高亮整条边，悬停只改光标 */
  const [resizing, setResizing] = useState<{ axis: 'col' | 'row'; index: number } | null>(null)
  const stopBoundaryResizeRef = useRef<(() => void) | null>(null)

  const isResizing = (axis: 'col' | 'row', index: number) =>
    resizing?.axis === axis && resizing.index === index

  useEffect(
    () => () => {
      stopBoundaryResizeRef.current?.()
      stopBoundaryResizeRef.current = null
    },
    [],
  )

  /** 边界拖拽最小尺寸，与 Excel 视图的列宽下限一致 */
  const MIN_BOUNDARY_SIZE = 24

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
    const segment = axis === 'col'
      ? colSegments.find((item) => item.index === index)
      : rowSegments.find((item) => item.index === index)
    const startSize = segment ? ('width' in segment ? segment.width : segment.height) : 0
    if (!startSize) return
    const startX = event.clientX
    const startY = event.clientY
    const previousCursor = document.body.style.cursor
    const previousSelect = document.body.style.userSelect
    document.body.style.cursor = axis === 'col' ? 'col-resize' : 'row-resize'
    document.body.style.userSelect = 'none'
    setResizing({ axis, index })
    let latest = startSize
    let emitted = startSize
    let raf = 0
    const flush = () => {
      raf = 0
      if (latest === emitted) return
      emitted = latest
      if (axis === 'col') onResizeColumn?.(index, latest)
      else onResizeRow?.(index, latest)
    }
    const move = (moveEvent: PointerEvent) => {
      const delta = axis === 'col' ? moveEvent.clientX - startX : moveEvent.clientY - startY
      latest = Math.max(MIN_BOUNDARY_SIZE, Math.round(startSize + delta))
      if (!raf) raf = requestAnimationFrame(flush)
    }
    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf)
        flush()
      }
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', stop)
      window.removeEventListener('pointercancel', stop)
      document.body.style.cursor = previousCursor
      document.body.style.userSelect = previousSelect
      setResizing(null)
      if (stopBoundaryResizeRef.current === stop) stopBoundaryResizeRef.current = null
    }
    stopBoundaryResizeRef.current = stop
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', stop)
    window.addEventListener('pointercancel', stop)
  }

  const measure = useCallback(() => {
    const root = rootRef.current
    const wrapper = root?.closest(scopeSelector) as HTMLElement | null
    if (!root || !wrapper) return
    const base = wrapper.getBoundingClientRect()
    // 表格没有合并单元格：列宽看首行、行高看首列
    const colEntries = readCellBoxes(wrapper, base, '[data-cw-doc-row="0"]', 'cwDocCol', 'x')
    const rowEntries = readCellBoxes(wrapper, base, '[data-cw-doc-col="0"]', 'cwDocRow', 'y')
    setContentWidth(wrapper.clientWidth)
    setColSegments(colEntries
      // 表格出现横向滚动时，列条只画在可见范围内，避免跑到页面外看着错位
      .map(([index, box]) => {
        const start = Math.max(0, box.start)
        return { index, left: start, width: Math.min(wrapper.clientWidth, box.end) - start }
      })
      .filter((segment) => segment.width > 1))
    // 圆点按真实边界排：滚出容器的边界不画，否则可视左边会多出一个假圆点
    setColDots(colEntries
      .map(([index, box]) => ({ index, left: box.start }))
      .filter((dot) => dot.left >= -0.5 && dot.left <= wrapper.clientWidth + 0.5))
    setRowSegments(rowEntries.map(([index, box]) => ({
      index,
      top: box.start,
      height: box.end - box.start,
    })))
  }, [scopeSelector])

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

  /** 焦点在表格内部才显示控制条；拖拽热区始终可用 */
  useEffect(() => {
    const host = rootRef.current?.closest(scopeSelector) as HTMLElement | null
    if (!host) return
    const onFocusIn = () => setFocused(true)
    const onFocusOut = (event: FocusEvent) => {
      const next = event.relatedTarget
      if (next instanceof Node && host.contains(next)) return
      setFocused(false)
    }
    host.addEventListener('focusin', onFocusIn)
    host.addEventListener('focusout', onFocusOut)
    // 编辑器在 mousedown 里会阻止默认行为，首次点击不一定让输入框失焦，
    // 只靠 focusout 会让控制条「点两次外面才消失」
    const onDocumentPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node) || host.contains(target)) return
      setFocused(false)
    }
    document.addEventListener('pointerdown', onDocumentPointerDown, true)
    return () => {
      host.removeEventListener('focusin', onFocusIn)
      host.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('pointerdown', onDocumentPointerDown, true)
    }
  }, [scopeSelector])

  const rowEdges: number[] = []
  for (const segment of rowSegments) {
    if (!rowEdges.length) rowEdges.push(segment.top)
    rowEdges.push(segment.top + segment.height)
  }

  /** 悬停插入圆点时，只高亮圆点所站的那条边（列 → 竖线，行 → 横线） */
  const dotHighlight = (() => {
    if (!dotHover) return null
    if (dotHover.axis === 'col') {
      const dot = colDots.find((item) => item.index === dotHover.edge)
      return dot ? { axis: 'col' as const, at: dot.left } : null
    }
    const at = rowEdges[dotHover.edge]
    return at == null ? null : { axis: 'row' as const, at }
  })()

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 z-[5]"
      contentEditable={false}
    >
      {dotHighlight?.axis === 'col' ? (
        <div
          className="pointer-events-none absolute bg-[var(--brand-color-6)]"
          style={{
            left: `${Math.min(Math.max(dotHighlight.at - 1, 0), Math.max(contentWidth - 2, 0))}px`,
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
      {/* 列 / 行边界拖拽热区：热区沿整条边，悬停整条边变蓝，拖动改列宽 / 行高 */}
      {colSegments.slice(0, -1).map((segment) => (
        <div
          key={`col-boundary-${segment.index}`}
          className="pointer-events-auto absolute top-0 h-full w-[5px] -translate-x-1/2 cursor-col-resize"
          style={{ left: `${segment.left + segment.width}px` }}
          onPointerDown={(event) => beginBoundaryResize('col', segment.index, event)}
        >
          {isResizing('col', segment.index) ? (
            <span className="pointer-events-none absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-[var(--brand-color-6)]" />
          ) : null}
        </div>
      ))}
      {rowSegments.slice(0, -1).map((segment) => (
        <div
          key={`row-boundary-${segment.index}`}
          className="pointer-events-auto absolute left-0 h-[5px] w-full -translate-y-1/2 cursor-row-resize"
          style={{ top: `${segment.top + segment.height}px` }}
          onPointerDown={(event) => beginBoundaryResize('row', segment.index, event)}
        >
          {isResizing('row', segment.index) ? (
            <span className="pointer-events-none absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-[var(--brand-color-6)]" />
          ) : null}
        </div>
      ))}
      {/* 行列控制条与插入圆点只在表格内部聚焦时显示；拖拽热区始终可用 */}
      {focused ? (
      <div className="absolute left-0 right-0 -top-3 h-3">
        {colSegments.map((segment) => (
          <div
            key={`col-${segment.index}`}
            className={barClass}
            style={{ left: `${segment.left}px`, width: `${segment.width}px`, height: '12px' }}
            onPointerEnter={() => setHover({ axis: 'col', index: segment.index })}
            onPointerLeave={() => setHover(null)}
          >
            {hover?.axis === 'col' && hover.index === segment.index ? (
              <button
                type="button"
                tabIndex={-1}
                className={deleteClass}
                style={{ left: '50%', top: '14px', transform: 'translateX(-50%)' }}
                aria-label={t('commonDocEditor.tableDeleteColumn')}
                title={t('commonDocEditor.tableDeleteColumn')}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onDeleteColumn?.(segment.index)}
              >
                <TrashIcon />
              </button>
            ) : null}
          </div>
        ))}
        {colDots.map((dot) => (
          <button
            key={`col-dot-${dot.index}`}
            type="button"
            tabIndex={-1}
            className={dotClass}
            style={{
              left: `${dot.left}px`,
              top: '50%',
              // 贴表格内沿：位于可视左沿时向右展开，位于可视右沿时向左展开，其余居中压在边界上
              transform: `translate(${dot.left <= 0.5 ? '0' : dot.left >= contentWidth - 0.5 ? '-100%' : '-50%'}, -50%)`,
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
              <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true">
                <path d="M4 1v6M1 4h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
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

      {focused ? (
      <div className="absolute top-0 -left-3 w-3">
        {rowSegments.map((segment) => (
          <div
            key={`row-${segment.index}`}
            className={barClass}
            style={{ top: `${segment.top}px`, height: `${segment.height}px`, width: '12px' }}
            onPointerEnter={() => setHover({ axis: 'row', index: segment.index })}
            onPointerLeave={() => setHover(null)}
          >
            {hover?.axis === 'row' && hover.index === segment.index ? (
              <button
                type="button"
                tabIndex={-1}
                className={deleteClass}
                style={{ left: '14px', top: '50%', transform: 'translateY(-50%)' }}
                aria-label={t('commonDocEditor.tableDeleteRow')}
                title={t('commonDocEditor.tableDeleteRow')}
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onDeleteRow?.(segment.index)}
              >
                <TrashIcon />
              </button>
            ) : null}
          </div>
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
              transform: `translate(-50%, ${index === 0 ? '0' : index === rowEdges.length - 1 ? '-100%' : '-50%'})`,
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
              <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true">
                <path d="M4 1v6M1 4h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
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
