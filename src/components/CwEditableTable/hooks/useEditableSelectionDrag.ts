import { useEffect, useRef } from 'react'
import type { MutableRefObject, RefObject } from 'react'
import type { CwEditableSelection } from '@zengchaowu/ui-shared/components/CwEditableTable/types'

/** 拖拽超过这个位移才算框选，避免单击时把选区抖成范围 */
const DRAG_THRESHOLD = 3

/** 正在进行的一次拖选 */
type DragSession = {
  anchor: { row: number; col: number }
  x: number
  y: number
  focusKey: string
  active: boolean
}

/**
 * 鼠标拖选（Excel 式框选）。
 *
 * 只记录按下时的锚点，真正落选区发生在指针移出阈值之后：
 * 单击仍走原来的 click 流程（双击进编辑、单击选中），不会因为加了框选而改变单击手感。
 * Shift+点击在这里直接扩选，并吞掉随后的那次 click。
 *
 * 拖选状态放在 ref 里：落选区会触发重渲染，闭包里的普通变量会被新一次渲染重置。
 */
export function useEditableSelectionDrag(opts: {
  rootRef: RefObject<HTMLDivElement | null>
  previewing: boolean
  editingRef: MutableRefObject<boolean>
  selectionRef: MutableRefObject<CwEditableSelection | null>
  setRange: (
    anchorAt: { row: number; col: number },
    focusAt: { row: number; col: number },
  ) => void
}) {
  const { rootRef, selectionRef } = opts
  const sessionRef = useRef<DragSession | null>(null)
  const settledAtRef = useRef(0)

  /** 命中的单元格坐标：合并块被盖住的格子也算（拖进合并块要把整块纳入选区） */
  function cellAtPoint(x: number, y: number): { row: number; col: number } | null {
    const root = rootRef.current
    if (!root) return null
    const el = document.elementFromPoint(x, y)
    if (!(el instanceof Element) || !root.contains(el)) return null
    const cell = el.closest('[data-excel-row][data-excel-col]')
    if (!(cell instanceof Element)) return null
    if (cell.getAttribute('data-excel-grid') === 'axis') return null
    const row = Number(cell.getAttribute('data-excel-row'))
    const col = Number(cell.getAttribute('data-excel-col'))
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 0 || col < 0) return null
    return { row, col }
  }

  function detach() {
    window.removeEventListener('pointermove', onPointerMove)
    window.removeEventListener('pointerup', onPointerUp)
    window.removeEventListener('pointercancel', onPointerUp)
  }

  function onPointerMove(event: PointerEvent) {
    const session = sessionRef.current
    if (!session) return
    if (!session.active) {
      if (Math.abs(event.clientX - session.x) <= DRAG_THRESHOLD
        && Math.abs(event.clientY - session.y) <= DRAG_THRESHOLD) return
      session.active = true
    }
    const hit = cellAtPoint(event.clientX, event.clientY)
    if (!hit) return
    const key = `${hit.row}:${hit.col}`
    if (key === session.focusKey) return
    session.focusKey = key
    opts.setRange(session.anchor, hit)
  }

  function onPointerUp() {
    const session = sessionRef.current
    if (session?.active) settledAtRef.current = Date.now()
    sessionRef.current = null
    detach()
  }

  /**
   * 按下时接管：Shift+点击直接扩选；普通点击只记录锚点，等移动后再落范围。
   * 由根节点的 pointerdown 调用，调用方已经排除输入框 / 按钮等交互元素。
   */
  function onPointerDown(event: {
    button: number
    clientX: number
    clientY: number
    shiftKey: boolean
  }) {
    if (event.button !== 0 || opts.previewing || opts.editingRef.current) return
    const hit = cellAtPoint(event.clientX, event.clientY)
    if (!hit) return
    const current = selectionRef.current
    if (event.shiftKey && current) {
      // Shift+点击：锚点不变，焦点落到点到的格子；这次 click 不再折叠选区
      opts.setRange({ row: current.row, col: current.col }, hit)
      settledAtRef.current = Date.now()
      return
    }
    sessionRef.current = {
      anchor: { row: hit.row, col: hit.col },
      x: event.clientX,
      y: event.clientY,
      focusKey: `${hit.row}:${hit.col}`,
      active: false,
    }
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    window.addEventListener('pointercancel', onPointerUp)
  }

  /**
   * 刚结束一次拖选：单元格自己的 click 还会再发一次 `select`，
   * 那一下会把范围选区折叠成单格，这里让调用方跳过。
   */
  function justDragged() {
    return Date.now() - settledAtRef.current < 300
  }

  // 卸载时把还挂着的 window 监听摘掉，避免拖到一半组件被移除后继续改选区
  useEffect(() => detach, [])

  return { onPointerDown, justDragged }
}
