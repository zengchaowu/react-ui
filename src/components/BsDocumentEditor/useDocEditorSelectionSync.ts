/**
 * 选区投影与指针手势（React 绑定）。
 *
 * 模型是选区的唯一来源：状态一变就把选区投影回 DOM；拖选期间例外，
 * 由指针手势接管，松手后一次性采纳 DOM 选区。
 * 手势状态机与滚动计算都在 ui-shared，这里只做 React 生命周期与 ref 绑定。
 */
import { useEffect, useRef, useState } from 'react'
import type { FocusEvent as ReactFocusEvent, PointerEvent as ReactPointerEvent } from 'react'
import type { DocEditorCommand } from '@zengchaowu/shared/functions/editor/doc/docEditorCommands'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import { docPointAtStart } from '@zengchaowu/shared/functions/editor/doc/docPoint'
import { isDocSelectionAll } from '@zengchaowu/shared/functions/editor/doc/docSelection'
import { docCaretMetrics, type DocCaretRect } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomCaret'
import {
  isDocFormControlTarget,
  isDocTableTarget,
  isNestedDocCellEditorTarget,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomFocus'
import { invalidateDocDomGeometryCache } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomLines'
import { keepDocCaretVisible } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomScroll'
import { createDocPointerGesture } from '@zengchaowu/ui-shared/components/BsDocumentEditor/input/createDocPointerGesture'
import type { useDocEditorInput } from './useDocEditorInput'

/** 选区同步依赖 */
export interface DocEditorSelectionSyncOptions {
  bodyRef: { current: HTMLElement | null }
  /** 正文外层滚动容器：光标越界时由它负责滚动 */
  scrollRef: { current: HTMLElement | null }
  state: DocEditorState
  readonly: boolean
  input: ReturnType<typeof useDocEditorInput>
  execute: (command: DocEditorCommand) => void
}

/** 选区投影：焦点状态、指针手势、光标滚动 */
export function useDocEditorSelectionSync(options: DocEditorSelectionSyncOptions) {
  const { bodyRef, scrollRef, input } = options
  const [bodyFocused, setBodyFocused] = useState(false)
  /** 是否正在拖选：拖选期间图片只显示高亮边框，隐藏手柄与上方工具条 */
  const [selecting, setSelecting] = useState(false)
  /**
   * 最近一次 pointerdown 是否落在表格界面里。
   *
   * 表格是正文容器内的不可编辑区域：点它时浏览器仍会把焦点落回外层正文容器，
   * 若照常把 `bodyFocused` 置真，工具栏会先按上一次正文选区（例如文首标题）显示一下，
   * 等 pointerup 进入单元格编辑后才切到单元格状态。
   */
  const pointerDownInsideTableRef = useRef(false)
  /** 抬起后复位表格按下标记的定时器 */
  const pointerResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 上一次投影时的文档引用：仅文档内容变化才需要落帧补量光标 */
  const lastProjectedDocRef = useRef<unknown>(null)
  const scrollFramePendingRef = useRef(false)

  // 全局监听只注册一次，回调里通过 ref 取最新一次渲染的依赖
  const latest = useRef({ state: options.state, readonly: options.readonly, input, execute: options.execute })
  latest.current = { state: options.state, readonly: options.readonly, input, execute: options.execute }

  const [gesture] = useState(() =>
    createDocPointerGesture({
      target: {
        beginPointerGesture: () => latest.current.input.beginPointerGesture(),
        commitSelectionFromDom: () => latest.current.input.commitSelectionFromDom(),
        syncPointerGestureSelection: () => latest.current.input.syncPointerGestureSelection(),
        selectPointerRange: (anchor, pointer) =>
          latest.current.input.selectPointerRange(anchor, pointer),
        syncSelectionToDom: () => latest.current.input.syncSelectionToDom(),
      },
      afterRender: (run) => requestAnimationFrame(run),
      onSelectingChange: setSelecting,
    }),
  )

  function isNestedTarget(target: EventTarget | null): boolean {
    return isNestedDocCellEditorTarget(target, bodyRef.current)
  }

  /** 光标跑出可视区域时把编辑区滚回来；返回是否真的滚动了 */
  function scrollCaretIntoView(metrics?: DocCaretRect | null): boolean {
    const root = bodyRef.current
    if (!root || latest.current.readonly) return false
    const active = document.activeElement
    if (!active || !root.contains(active)) return false
    // 焦点在内嵌单元格编辑器 / 表格界面里时，滚动的是它自己的容器，
    // 外层正文不能拿自己那份过期选区（经常还停在文首）把整篇文档滚回顶部
    if (
      isNestedDocCellEditorTarget(active, root)
      || isDocFormControlTarget(active)
      || isDocTableTarget(active, root)
    ) {
      return false
    }
    const caret = metrics === undefined
      ? docCaretMetrics(root, latest.current.state.selection)
      : metrics
    return keepDocCaretVisible(scrollRef.current, caret)
  }

  /**
   * 状态变化后的投影：写回 DOM 选区，在画光标前趁布局干净完成滚动。
   * 仅文档内容变化时才落帧补量，纯光标移动不重复触发 Range 测量 / 强制 reflow。
   */
  function projectSelection(): void {
    const nextDoc = latest.current.state.doc
    const docChanged = nextDoc !== lastProjectedDocRef.current
    lastProjectedDocRef.current = nextDoc
    if (docChanged) invalidateDocDomGeometryCache()
    /**
     * 全选整篇（Ctrl+A 第二段）：选区焦点在文末，按它滚动会把视口一路带到底部。
     * 这一步只扩大选中范围，滚动位置应当保持不动。
     */
    const wholeDoc = isDocSelectionAll(nextDoc, latest.current.state.selection)
    latest.current.input.syncSelectionToDom(
      (metrics) => (wholeDoc ? false : scrollCaretIntoView(metrics)),
    )
    if (!docChanged || scrollFramePendingRef.current || wholeDoc) return
    scrollFramePendingRef.current = true
    requestAnimationFrame(() => {
      scrollFramePendingRef.current = false
      void scrollCaretIntoView()
    })
  }

  function syncSelectionToDom(): void {
    latest.current.input.syncSelectionToDom()
  }

  function onBodyFocus(event: ReactFocusEvent<HTMLElement>) {
    // 表格单元格里嵌了独立的小编辑器：外层既不画光标也不接管焦点
    if (isNestedTarget(event.target)) {
      setBodyFocused(false)
      latest.current.input.clearEdgeCaretOnBlur()
      return
    }
    // 表格界面（单元格 / 行列操作条 / 表格工具栏）的焦点不属于正文文字选区
    if (
      pointerDownInsideTableRef.current ||
      isDocTableTarget(event.target, bodyRef.current)
    ) {
      setBodyFocused(false)
      latest.current.input.clearEdgeCaretOnBlur()
      return
    }
    setBodyFocused(true)
    // 表格单元格的输入框也在正文容器里：它自己画原生光标，不能覆盖自定义叠加光标
    if (isDocFormControlTarget(event.target)) {
      latest.current.input.clearEdgeCaretOnBlur()
      return
    }
    requestAnimationFrame(() => latest.current.input.syncSelectionToDom())
  }

  function onBodyBlur(event: ReactFocusEvent<HTMLElement>) {
    const next = event.relatedTarget
    if (isNestedTarget(next) || isDocFormControlTarget(next)) {
      latest.current.input.clearEdgeCaretOnBlur()
      setBodyFocused(false)
      return
    }
    // 焦点移到表格工具栏 / 行列操作条这类表格界面元素：同样不算在正文里
    if (isDocTableTarget(next, bodyRef.current)) {
      latest.current.input.clearEdgeCaretOnBlur()
      setBodyFocused(false)
      return
    }
    if (next instanceof Node && bodyRef.current?.contains(next)) return
    latest.current.input.clearEdgeCaretOnBlur()
    setBodyFocused(false)
  }

  /** 正文 pointerdown：先记手势，再让输入内核处理空白区落点 */
  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    // 表格界面上的点击（单元格自己会进入单元格编辑，操作条按钮由表格自己处理）
    // 不启动正文手势，否则 pointerup 会把浏览器落在正文开头的 DOM 选区写回模型
    if (isDocTableTarget(event.target, bodyRef.current)) return
    gesture.begin(event.nativeEvent)
    latest.current.input.onBodyPointerDown(event.nativeEvent)
  }

  /** 从标题进入正文：光标落到正文第一块开头，并把焦点交给正文容器 */
  function focusBodyStart() {
    const point = docPointAtStart(latest.current.state.doc)
    latest.current.execute({ type: 'setSelection', selection: { anchor: point, head: point } })
    // 先聚焦再投影：选区投影要求焦点已经在正文里
    requestAnimationFrame(() => {
      bodyRef.current?.focus()
      latest.current.input.syncSelectionToDom()
    })
  }

  useEffect(() => {
    const clearPointerResetTimer = () => {
      if (pointerResetTimerRef.current != null) {
        clearTimeout(pointerResetTimerRef.current)
        pointerResetTimerRef.current = null
      }
    }
    // 捕获阶段记录按下目标：早于表格自己的 stopPropagation
    const onWindowPointerDown = (event: PointerEvent) => {
      clearPointerResetTimer()
      pointerDownInsideTableRef.current = isDocTableTarget(event.target, bodyRef.current)
    }
    const onWindowPointerUp = () => {
      gesture.end()
      // 等这一轮事件（含 click 与可能的聚焦）走完再复位，
      // 避免聚焦恰好发生在抬起之后、标记已经被清掉
      clearPointerResetTimer()
      pointerResetTimerRef.current = setTimeout(() => {
        pointerResetTimerRef.current = null
        pointerDownInsideTableRef.current = false
      }, 0)
    }
    const onWindowPointerMove = (event: PointerEvent) => gesture.syncDuringMove(event)
    const onWindowResize = () => latest.current.input.syncSelectionToDom()
    window.addEventListener('pointerdown', onWindowPointerDown, true)
    window.addEventListener('pointerup', onWindowPointerUp, true)
    window.addEventListener('pointermove', onWindowPointerMove, true)
    window.addEventListener('resize', onWindowResize)
    return () => {
      clearPointerResetTimer()
      window.removeEventListener('pointerdown', onWindowPointerDown, true)
      window.removeEventListener('pointerup', onWindowPointerUp, true)
      window.removeEventListener('pointermove', onWindowPointerMove, true)
      window.removeEventListener('resize', onWindowResize)
      gesture.destroy()
    }
  }, [gesture])

  /** 首按发生在旧 DOM（表格单元格展示态）时：以按下点补起坐标驱动的手势 */
  function beginPointerGestureAt(point: { clientX: number; clientY: number }): void {
    gesture.beginAt(point)
  }

  /** 取消格内拖选手势：表格接管跨格选区时调用 */
  function cancelPointerGesture(): void {
    gesture.cancel()
  }

  return {
    bodyFocused,
    selecting,
    isSelecting: gesture.isSelecting,
    isNestedTarget,
    projectSelection,
    syncSelectionToDom,
    onBodyFocus,
    onBodyBlur,
    onPointerDown,
    focusBodyStart,
    beginPointerGestureAt,
    cancelPointerGesture,
  }
}
