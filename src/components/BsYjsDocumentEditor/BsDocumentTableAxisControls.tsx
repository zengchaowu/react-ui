import { useCallback, useEffect, useRef, useState } from 'react'
import type { CwEditableGrid } from '@zengchaowu/ui-shared/components/CwEditableTable/types'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'

const barClass =
  'pointer-events-auto absolute bg-[#F5F6F7] transition-colors hover:bg-[var(--bg-color-component-hover)]'
const dotClass =
  'group/dot pointer-events-auto absolute flex h-[18px] w-[18px] cursor-pointer items-center justify-center border-0 bg-transparent p-0'
const dotVisual =
  'h-[5px] w-[5px] rounded-full bg-[rgba(23,26,29,0.14)] transition-all group-hover/dot:h-[9px] group-hover/dot:w-[9px] group-hover/dot:bg-[var(--brand-color-6)]'
const deleteClass =
  'pointer-events-auto absolute z-10 flex h-6 w-6 cursor-pointer items-center justify-center rounded-md border border-[var(--border-color)] bg-[var(--bg-color-container)] text-[var(--text-color-secondary)] shadow-[var(--shadow-2)] hover:text-[var(--text-color-primary)]'

function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.2c.04.6.54 1.05 1.14 1.05h3.52c.6 0 1.1-.45 1.14-1.05l.6-8.2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export interface BsDocumentTableAxisControlsProps {
  grid: CwEditableGrid
  /** 表格所在节点容器的选择器，用于测量单元格位置 */
  scopeSelector?: string
  onInsertRow?: (at: number) => void
  onDeleteRow?: (at: number) => void
  onInsertColumn?: (at: number) => void
  onDeleteColumn?: (at: number) => void
}

export function BsDocumentTableAxisControls({
  grid,
  scopeSelector = '.work-doc-table',
  onInsertRow,
  onDeleteRow,
  onInsertColumn,
  onDeleteColumn,
}: BsDocumentTableAxisControlsProps) {
  const t = useCommonDocEditorText()
  const rootRef = useRef<HTMLDivElement | null>(null)
  const [colSegments, setColSegments] = useState<{ index: number; left: number; width: number }[]>([])
  const [rowSegments, setRowSegments] = useState<{ index: number; top: number; height: number }[]>([])
  const [hover, setHover] = useState<{ axis: 'col' | 'row'; index: number } | null>(null)

  const measure = useCallback(() => {
    const root = rootRef.current
    const wrapper = root?.closest(scopeSelector) as HTMLElement | null
    if (!root || !wrapper) return
    const base = wrapper.getBoundingClientRect()
    const cols = new Map<number, { left: number; right: number }>()
    const rows = new Map<number, { top: number; bottom: number }>()
    wrapper.querySelectorAll<HTMLElement>('[data-excel-row][data-excel-col]').forEach((cell) => {
      const row = Number(cell.dataset.excelRow)
      const col = Number(cell.dataset.excelCol)
      if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0) return
      const rect = cell.getBoundingClientRect()
      if (rect.width <= 1 || rect.height <= 1) return
      const colBox = cols.get(col)
      if (!colBox || rect.width > colBox.right - colBox.left) {
        cols.set(col, { left: rect.left - base.left, right: rect.right - base.left })
      }
      const rowBox = rows.get(row)
      if (!rowBox || rect.height > rowBox.bottom - rowBox.top) {
        rows.set(row, { top: rect.top - base.top, bottom: rect.bottom - base.top })
      }
    })
    setColSegments([...cols.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([index, box]) => ({ index, left: box.left, width: box.right - box.left })))
    setRowSegments([...rows.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([index, box]) => ({ index, top: box.top, height: box.bottom - box.top })))
  }, [scopeSelector])

  useEffect(() => {
    const frame = requestAnimationFrame(measure)
    const wrapper = rootRef.current?.closest(scopeSelector)
    const observer = wrapper && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null
    if (observer && wrapper) observer.observe(wrapper)
    return () => {
      cancelAnimationFrame(frame)
      observer?.disconnect()
    }
  }, [measure, scopeSelector])

  useEffect(() => {
    const frame = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(frame)
  }, [grid, measure])

  const colEdges: number[] = []
  for (const segment of colSegments) {
    if (!colEdges.length) colEdges.push(segment.left)
    colEdges.push(segment.left + segment.width)
  }
  const rowEdges: number[] = []
  for (const segment of rowSegments) {
    if (!rowEdges.length) rowEdges.push(segment.top)
    rowEdges.push(segment.top + segment.height)
  }

  return (
    <div ref={rootRef} className="absolute inset-0 z-[5] pointer-events-none" contentEditable={false}>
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
        {colEdges.map((edge, index) => (
          <button
            key={`col-dot-${index}`}
            type="button"
            className={dotClass}
            style={{ left: `${edge}px`, top: '50%', transform: 'translate(-50%, -50%)' }}
            aria-label={t('commonDocEditor.tableInsertColumn')}
            title={t('commonDocEditor.tableInsertColumn')}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onInsertColumn?.(index)}
          >
            <span className={dotVisual} />
          </button>
        ))}
      </div>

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
            className={dotClass}
            style={{ left: '50%', top: `${edge}px`, transform: 'translate(-50%, -50%)' }}
            aria-label={t('commonDocEditor.tableInsertRow')}
            title={t('commonDocEditor.tableInsertRow')}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onInsertRow?.(index)}
          >
            <span className={dotVisual} />
          </button>
        ))}
      </div>
    </div>
  )
}

export default BsDocumentTableAxisControls
