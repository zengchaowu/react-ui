import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react'
import { useCommonDocEditorText } from '../../i18n/domains/commonDocEditor'
import { WORK_DOC_TABLE_MIN_TRACK_SIZE } from '@zengchaowu/shared/functions/work/workDocTable'
import {
  type WorkDocTableLayout,
  emptyWorkDocTableLayout,
  resolveWorkDocTableDotHighlight,
  workDocTableColBoundaries,
  workDocTableRowBoundaries,
  workDocTableRowEdgeItems,
  type WorkDocTableCellAnchor,
} from '@zengchaowu/shared/functions/work/workDocTableLayout'
import {
  type WorkDocTableInteractivityState,
  isWorkDocTableControlsVisible,
} from '@zengchaowu/shared/functions/work/workDocTableInteractivity'
import {
  createWorkDocTableCellMenuItems,
  runWorkDocTableCellMenuAction,
  type WorkDocTableCellMenuHandlers,
} from '@zengchaowu/shared/functions/work/workDocTableCellMenu'
import {
  resolveWorkDocTableBoundaryDrag,
  resolveWorkDocTableBoundaryGuideAt,
} from '@zengchaowu/shared/functions/work/workDocTableDrag'
import {
  createPointerDragSession,
  readBrowserPointerDragSessionDeps,
} from '@zengchaowu/shared/functions/dom/createPointerDragSession'
import {
  createDocTableControlsObserver,
  readDocTableControlsObserverDeps,
  type DocTableControlsObserver,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docTableControlsObserver'
import {
  resolveDocTableColBarStyle,
  resolveDocTableColDotStyle,
  resolveDocTableColHotspotStyle,
  resolveDocTableColPlusLeft,
  resolveDocTableDotHighlightStyle,
  resolveDocTableDragGuideStyle,
  resolveDocTableRowBarStyle,
  resolveDocTableRowDotStyle,
  resolveDocTableRowHotspotStyle,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/table/docTableLayoutStyles'
import { showCwContextMenu } from '../CwContextMenu'

const barClass =
  'pointer-events-auto absolute bg-[var(--bg-color-secondarycontainer)] transition-colors hover:bg-[var(--bg-color-component)]'
const dotClass =
  'pointer-events-auto absolute flex h-3 w-3 cursor-pointer items-center justify-center border-0 bg-transparent p-0'
const dotVisual =
  'h-[5px] w-[5px] rounded-full bg-[color-mix(in_srgb,var(--text-color-secondary)_30%,transparent)]'

function PlusIcon() {
  return (
    <svg width="8" height="8" viewBox="0 0 8 8" fill="none" aria-hidden="true">
      <path d="M4 1v6M1 4h6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  )
}

/** 样式对象来自 ui-shared 的纯函数，键值与 CSSProperties 同名 */
const styleOf = (style: Record<string, string>): CSSProperties => style as CSSProperties

export interface BsDocumentTableAxisControlsProps {
  /** 行数 / 列数：控制条只按格子数量画，尺寸全部从真实 DOM 测量 */
  rowCount: number
  colCount: number
  /** 表格挂载窗口 / 行高变化版本号：变化时重新测量（行窗口化后窗口切换不改宿主尺寸） */
  layoutRevision: number
  /** 表格所在节点容器的选择器，用于测量单元格位置 */
  scopeSelector?: string
  /** 行列控制条 / 插入圆点是否可见；列宽行高拖拽热区不受此开关影响 */
  controlsVisible?: boolean
  /**
   * 正文是否正在拖选。
   *
   * 拖拽热区是压在行列分隔线上的 3px 透明带，拖选经过时它会盖住文字，
   * 浏览器算选区端点就落到这块空 div 上，表现为「拖过表格分隔线选中态消失」。
   */
  selecting?: boolean
  /** 宿主是否提供图片上传能力；没有时禁用「插入图片」菜单项 */
  canInsertImage?: boolean
  onInsertRow?: (at: number) => void
  onDeleteRow?: (at: number) => void
  onInsertColumn?: (at: number) => void
  onDeleteColumn?: (at: number) => void
  onCopyCell?: (row: number, col: number) => void
  onCutCell?: (row: number, col: number) => void
  onPasteCell?: (row: number, col: number) => void
  onClearCell?: (row: number, col: number) => void
  onInsertCellText?: (row: number, col: number) => void
  onInsertCellCode?: (row: number, col: number) => void
  onInsertCellImage?: (row: number, col: number) => void
  /** 拖列边界：只改该列宽度 */
  onResizeColumn?: (index: number, width: number) => void
  /** 拖行边界：只改该行高度 */
  onResizeRow?: (index: number, height: number) => void
}

/**
 * 文档表格的行 / 列控制条（React 版）。
 *
 * 视觉对齐参考实现：列条在表格上方、行条在左侧，都是 12px 的浅灰长条，
 * 边界上的圆点是插入点（点击在该处插入行列）；右键单元格打开行列操作菜单（复制粘贴 / 插入删除行列）。
 *
 * 几何、菜单结构与拖拽起点都在 `@zengchaowu/shared`，测量与交互生命周期在
 * `@zengchaowu/ui-shared` 的 `dom/docTableControlsObserver`，样式换算在 `table/docTableLayoutStyles`；
 * 本组件只把数据绑到模板上。
 */
export function BsDocumentTableAxisControls({
  rowCount,
  colCount,
  layoutRevision,
  scopeSelector,
  controlsVisible,
  selecting = false,
  canInsertImage = true,
  onInsertRow,
  onDeleteRow,
  onInsertColumn,
  onDeleteColumn,
  onCopyCell,
  onCutCell,
  onPasteCell,
  onClearCell,
  onInsertCellText,
  onInsertCellCode,
  onInsertCellImage,
  onResizeColumn,
  onResizeRow,
}: BsDocumentTableAxisControlsProps) {
  const t = useCommonDocEditorText()
  const rootRef = useRef<HTMLDivElement | null>(null)
  /** 最近一次测量得到的行列几何 */
  const [layout, setLayout] = useState<WorkDocTableLayout>(emptyWorkDocTableLayout)
  /** 悬停在插入圆点上：圆点变蓝色加号，并高亮对应整列 / 整行的边框 */
  const [dotHover, setDotHover] = useState<{ axis: 'col' | 'row'; edge: number } | null>(null)
  /** 表格交互状态：悬停 / 聚焦，判定规则来自 shared */
  const [interactivity, setInteractivity] = useState<WorkDocTableInteractivityState>({ focused: false, hovered: false })
  /** 拖拽中的边界参考线：跟随指针移动，松手即清除 */
  const [dragGuide, setDragGuide] = useState<{ axis: 'col' | 'row'; at: number } | null>(null)
  const observerRef = useRef<DocTableControlsObserver | null>(null)
  const closeCellMenuRef = useRef<(() => void) | null>(null)
  const stopBoundaryResizeRef = useRef<(() => void) | null>(null)

  /** 悬停 / 聚焦时自动显示（宿主未显式指定时使用） */
  const autoVisible = isWorkDocTableControlsVisible(interactivity)
  /**
   * 行列条是否显示：宿主显式指定优先（传 `focused` 即「聚焦才显示」），否则按悬停 / 聚焦自动判断。
   * 层本身的可见性只看 `autoVisible`，保证拖拽热区在悬停时能被抓到。
   */
  const showControls = controlsVisible ?? autoVisible

  /**
   * 分隔线热区的指针开关。
   *
   * 正文拖选期间热区必须让开指针：它压在分隔线上、盖住文字，浏览器会把选区端点算到这块空
   * div 上，拖过表格时选中态就会丢失、表格选中框反复闪烁。松手后恢复，列宽行高照常拖拽。
   */
  const hotspotPointerClass = selecting ? 'pointer-events-none' : 'pointer-events-auto'

  const closeCellContextMenu = useCallback(() => {
    closeCellMenuRef.current?.()
    closeCellMenuRef.current = null
  }, [])

  /** 菜单文案：由组件库 i18n 域提供，结构在 shared 里维护 */
  const menuTexts = useMemo(() => ({
    copy: t('commonDocEditor.tableCopy'),
    cut: t('commonDocEditor.tableCut'),
    paste: t('commonDocEditor.tablePaste'),
    clear: t('commonDocEditor.tableClear'),
    insertGroup: t('commonDocEditor.tableInsertGroup'),
    insertRowAbove: t('commonDocEditor.tableInsertRowAbove'),
    insertRowBelow: t('commonDocEditor.tableInsertRowBelow'),
    insertColumnLeft: t('commonDocEditor.tableInsertColumnLeft'),
    insertColumnRight: t('commonDocEditor.tableInsertColumnRight'),
    insertContent: t('commonDocEditor.tableInsertContent'),
    insertText: t('commonDocEditor.tableInsertText'),
    insertCode: t('commonDocEditor.tableInsertCode'),
    insertImage: t('commonDocEditor.tableInsertImage'),
    deleteGroup: t('commonDocEditor.tableDeleteGroup'),
    deleteRow: t('commonDocEditor.tableDeleteRow'),
    deleteColumn: t('commonDocEditor.tableDeleteColumn'),
  }), [t])

  /** 菜单动作 → 宿主回调 */
  const menuHandlers: WorkDocTableCellMenuHandlers = {
    copyCell: (row, col) => onCopyCell?.(row, col),
    cutCell: (row, col) => onCutCell?.(row, col),
    pasteCell: (row, col) => onPasteCell?.(row, col),
    clearCell: (row, col) => onClearCell?.(row, col),
    insertCellText: (row, col) => onInsertCellText?.(row, col),
    insertCellCode: (row, col) => onInsertCellCode?.(row, col),
    insertCellImage: (row, col) => onInsertCellImage?.(row, col),
    insertRow: (at) => onInsertRow?.(at),
    insertColumn: (at) => onInsertColumn?.(at),
    deleteRow: (at) => onDeleteRow?.(at),
    deleteColumn: (at) => onDeleteColumn?.(at),
  }

  /** 打开单元格右键菜单：复制 / 剪切 / 粘贴 / 清除内容，以及插入 / 删除行列 */
  function openCellMenu(cell: WorkDocTableCellAnchor, point: { x: number; y: number; anchorRect?: DOMRect }) {
    closeCellContextMenu()
    let close: () => void = () => {}
    const handle = showCwContextMenu({
      x: point.x,
      y: point.y,
      anchorRect: point.anchorRect,
      anchorOffset: point.anchorRect ? 4 : 0,
      placement: 'bottom-start',
      // 与文档内其它浮层统一使用毛玻璃菜单外观（保留图标）
      appearance: 'glass-frosted',
      items: createWorkDocTableCellMenuItems({ texts: menuTexts, canInsertImage }),
      onSelect: (key) => runWorkDocTableCellMenuAction(key, cell, menuHandlers),
      onClose: () => {
        if (closeCellMenuRef.current === close) closeCellMenuRef.current = null
      },
    })
    close = handle.close
    closeCellMenuRef.current = close
  }

  // 宿主每次渲染都会传入新的回调，`openCellMenu` 的引用随之变化；
  // 用 ref 承接最新实现，避免测量观察者被反复重建。
  const openCellMenuRef = useRef(openCellMenu)
  openCellMenuRef.current = openCellMenu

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
    const drag = resolveWorkDocTableBoundaryDrag(layout, axis, index)
    if (!drag) return
    const deps = readBrowserPointerDragSessionDeps()
    if (!deps) return
    const session = createPointerDragSession(deps, {
      axis: drag.dragAxis,
      startX: event.clientX,
      startY: event.clientY,
      startSize: drag.startSize,
      minSize: WORK_DOC_TABLE_MIN_TRACK_SIZE,
      cursor: drag.cursor,
      onResize: (size) => {
        // 参考线按指针位移走，和表格重排解耦，不会停在初始边界上
        setDragGuide({ axis, at: resolveWorkDocTableBoundaryGuideAt(drag, size) })
        if (axis === 'col') onResizeColumn?.(index, size)
        else onResizeRow?.(index, size)
        // 列宽变化不一定改变宿主尺寸，ResizeObserver 不会触发；渲染完成后主动重新测量
        observerRef.current?.remeasure()
      },
      onActiveChange: (next) => setDragGuide(next ? { axis, at: drag.boundaryAt } : null),
    })
    // 会话自己幂等：拖动结束再调用 stop 是空操作，卸载时统一收口
    stopBoundaryResizeRef.current = () => session.stop()
  }

  useEffect(() => {
    const root = rootRef.current
    const deps = readDocTableControlsObserverDeps()
    if (!root || !deps) return
    const observer = createDocTableControlsObserver(deps, {
      root,
      scopeSelector,
      onLayout: setLayout,
      onInteractivity: setInteractivity,
      onCellContextMenu: (cell, point) => openCellMenuRef.current(cell, point),
    })
    observerRef.current = observer
    return () => {
      observer.destroy()
      observerRef.current = null
      stopBoundaryResizeRef.current?.()
      stopBoundaryResizeRef.current = null
      closeCellContextMenu()
    }
  }, [scopeSelector, closeCellContextMenu])

  useEffect(() => {
    observerRef.current?.remeasure()
  }, [rowCount, colCount, layoutRevision])

  const colBoundaries = useMemo(() => workDocTableColBoundaries(layout.colSegments), [layout])
  const rowBoundaries = useMemo(() => workDocTableRowBoundaries(layout.rowSegments, rowCount), [layout, rowCount])
  /** 行插入圆点：`index` 是真实插入位置（窗口化后仍映射到真实行下标） */
  const rowEdges = useMemo(() => workDocTableRowEdgeItems(layout.rowSegments), [layout])
  const dotHighlight = useMemo(() => resolveWorkDocTableDotHighlight(dotHover, layout), [dotHover, layout])

  const isDotHovered = (axis: 'col' | 'row', edge: number) =>
    dotHover?.axis === axis && dotHover.edge === edge

  return (
    <div
      ref={rootRef}
      className="pointer-events-none absolute inset-0 transition-opacity duration-150"
      style={{
        zIndex: 'calc(var(--z-index-float) + 1)',
        visibility: autoVisible ? 'visible' : 'hidden',
        opacity: autoVisible ? 1 : 0,
      }}
      contentEditable={false}
    >
      {/* 插入位置预览：圆点所在的那条边描蓝 */}
      {dotHighlight?.axis === 'col' ? (
        <div
          className="pointer-events-none absolute bg-[var(--brand-color-6)]"
          style={styleOf(resolveDocTableDotHighlightStyle(dotHighlight, layout.contentWidth))}
        />
      ) : dotHighlight?.axis === 'row' ? (
        <div
          className="pointer-events-none absolute bg-[var(--brand-color-6)]"
          style={styleOf(resolveDocTableDotHighlightStyle(dotHighlight, layout.contentWidth))}
        />
      ) : null}

      {/* 拖拽边界参考线：跟随指针移动 */}
      {dragGuide?.axis === 'col' ? (
        <div
          className="pointer-events-none absolute top-0 h-full w-0.5 -translate-x-1/2 bg-[var(--brand-color-6)]"
          style={styleOf(resolveDocTableDragGuideStyle(dragGuide))}
        />
      ) : dragGuide?.axis === 'row' ? (
        <div
          className="pointer-events-none absolute left-0 h-0.5 w-full -translate-y-1/2 bg-[var(--brand-color-6)]"
          style={styleOf(resolveDocTableDragGuideStyle(dragGuide))}
        />
      ) : null}

      {/* 列 / 行边界拖拽热区：悬停只改光标 */}
      {colBoundaries.map((boundary) => (
        <div
          key={`col-boundary-${boundary.index}`}
          className={`${hotspotPointerClass} absolute top-0 h-full w-[3px] -translate-x-1/2 cursor-col-resize`}
          style={styleOf(resolveDocTableColHotspotStyle(boundary.at))}
          onPointerDown={(event) => beginBoundaryResize('col', boundary.index, event)}
        />
      ))}
      {rowBoundaries.map((boundary) => (
        <div
          key={`row-boundary-${boundary.index}`}
          className={`${hotspotPointerClass} absolute left-0 h-[3px] w-full -translate-y-1/2 cursor-row-resize`}
          style={styleOf(resolveDocTableRowHotspotStyle(boundary.at))}
          onPointerDown={(event) => beginBoundaryResize('row', boundary.index, event)}
        />
      ))}

      {/* 列控制条：表格上方；只在表格内部聚焦时显示 */}
      {showControls ? (
        <div className="absolute left-0 right-0 -top-3 h-3">
          {layout.colSegments.map((segment) => (
            <div
              key={`col-${segment.index}`}
              className={barClass}
              style={styleOf(resolveDocTableColBarStyle(segment))}
            />
          ))}
          {layout.colDots.map((dot) => (
            <button
              key={`col-dot-${dot.index}`}
              type="button"
              tabIndex={-1}
              className={dotClass}
              style={styleOf(resolveDocTableColDotStyle(dot, layout.contentWidth))}
              aria-label={t('commonDocEditor.tableInsertColumn')}
              title={t('commonDocEditor.tableInsertColumn')}
              onPointerEnter={() => setDotHover({ axis: 'col', edge: dot.index })}
              onPointerLeave={() => setDotHover(null)}
              onPointerDown={(event) => {
                event.stopPropagation()
                event.preventDefault()
              }}
              onClick={() => onInsertColumn?.(dot.index)}
            >
              {/* 静止圆点与加号圈是两个图层：圆点常驻，加号圈 hover 时从中心放大盖住它 */}
              <span className={dotVisual} />
              <span
                className="pointer-events-none absolute top-1/2 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--brand-color-6)] text-white shadow-sm transition-all duration-150"
                style={{
                  // 加号圈单独对齐到下方列分割线中心，不受圆点贴边偏移影响
                  left: resolveDocTableColPlusLeft(dot.left, layout.contentWidth),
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
              style={styleOf(resolveDocTableRowBarStyle(segment))}
            />
          ))}
          {rowEdges.map((edge) => (
            <button
              key={`row-dot-${edge.index}`}
              type="button"
              tabIndex={-1}
              className={dotClass}
              style={styleOf(resolveDocTableRowDotStyle(edge.at, edge.index, rowCount + 1))}
              aria-label={t('commonDocEditor.tableInsertRow')}
              title={t('commonDocEditor.tableInsertRow')}
              onPointerEnter={() => setDotHover({ axis: 'row', edge: edge.index })}
              onPointerLeave={() => setDotHover(null)}
              onPointerDown={(event) => {
                event.stopPropagation()
                event.preventDefault()
              }}
              onClick={() => onInsertRow?.(edge.index)}
            >
              {/* 静止圆点与加号圈是两个图层：圆点常驻，加号圈 hover 时从中心放大盖住它 */}
              <span className={dotVisual} />
              <span
                className="pointer-events-none absolute left-1/2 top-1/2 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[var(--brand-color-6)] text-white shadow-sm transition-all duration-150"
                style={{
                  transform: `translate(-50%, -50%) scale(${isDotHovered('row', edge.index) ? 1.6 : 0.3})`,
                  opacity: isDotHovered('row', edge.index) ? 1 : 0,
                }}
              >
                <PlusIcon />
              </span>
              <span
                className="pointer-events-none absolute left-full top-1/2 ml-3 -translate-y-1/2 whitespace-nowrap rounded px-1.5 py-0.5 [font-size:var(--font-size-xs)] leading-none transition-opacity duration-150"
                style={{
                  backgroundColor: 'var(--text-color-primary)',
                  color: 'var(--bg-color-container)',
                  opacity: isDotHovered('row', edge.index) ? 1 : 0,
                  transitionDelay: isDotHovered('row', edge.index) ? '300ms' : '0ms',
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
