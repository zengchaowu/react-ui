/**
 * 正文顶层块窗口化（React 绑定）。
 *
 * 窗口计算、片段构建、高度采集与跳转滚动都在 ui-shared 的 `dom/docVirtualEngine`，
 * 这里只做 React 侧的时机绑定：渲染期重算片段、提交后测量、`useLayoutEffect` 里
 * 做「编辑后光标块视觉不动」的锚点补偿与跳转目标块的接续。
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocVirtualItem } from '@zengchaowu/shared/functions/editor/doc/docVirtualization'
import { createDocVirtualEngine } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docVirtualEngine'

/** 窗口化依赖 */
export interface DocEditorVirtualOptions {
  bodyRef: RefObject<HTMLElement | null>
  scrollRef: RefObject<HTMLElement | null>
  state: DocEditorState
  /** 是否启用窗口化：表格单元格里的迷你编辑器文档很小，直接整篇渲染 */
  enabled: boolean
  /** 正在输入法合成的块 key：合成期间不动窗口，避免中途卸载 DOM */
  composingKeyRef?: RefObject<string | null>
  /** 点在未挂载区域时把光标落到该顶层块 */
  onSelectBlock?: (index: number) => void
}

/** 正文顶层块窗口化：渲染片段、滚动同步、大纲用的块位置换算 */
export function useDocEditorVirtualScroll(options: DocEditorVirtualOptions) {
  /** 内核只建一次，回调里通过 ref 取最新一次渲染的依赖 */
  const latest = useRef(options)
  latest.current = options

  const [engine] = useState(() =>
    createDocVirtualEngine({
      getBody: () => latest.current.bodyRef.current,
      getScroll: () => latest.current.scrollRef.current,
      getState: () => latest.current.state,
      isEnabled: () => latest.current.enabled,
      getComposingKey: () => latest.current.composingKeyRef?.current ?? null,
      onSelectBlock: (index) => latest.current.onSelectBlock?.(index),
    }),
  )
  /** 测量 / 跳转改了片段：靠它推一次重渲染（片段本身在渲染期取） */
  const [, bump] = useState(0)
  const frameRef = useRef(0)
  /** 跳转目标块：先常驻，提交后再启动对齐滚动 */
  const pendingRevealRef = useRef<readonly number[] | null>(null)
  /** 锚点补偿：上一次提交时的光标块与它的估算坐标 */
  const anchorRef = useRef<{ doc: unknown; index: number; offset: number } | null>(null)

  const items = renderItems(engine)

  useEffect(() => {
    engine.preloadImages()
  }, [engine, options.state.doc, options.enabled])

  /** 片段变了：DOM 已提交，量一次真实高度 */
  useEffect(() => {
    const before = engine.getItems()
    engine.measure()
    if (engine.getItems() !== before) bump((value) => value + 1)
  }, [engine, items])

  /**
   * 编辑后保持光标块视觉不动。
   *
   * 每次提交后记下「光标所在顶层块」的内容坐标；文档换引用且光标块没变时，
   * 按坐标差值补偿 scrollTop，光标不会因上方插入块而被整体推走。
   */
  useLayoutEffect(() => {
    const scroller = latest.current.scrollRef.current
    const state = latest.current.state
    const index = state.selection.head.path[0] ?? 0
    const currentOffset = engine.offsetOf(index)
    const previous = anchorRef.current
    anchorRef.current = { doc: state.doc, index, offset: currentOffset }
    if (!scroller || !latest.current.enabled || !previous || previous.doc === state.doc) return
    if (previous.index !== index) return
    const delta = currentOffset - previous.offset
    if (Math.abs(delta) < 0.5) return
    scroller.scrollTop = Math.max(0, scroller.scrollTop + delta)
    engine.setScrollTop(scroller.scrollTop)
  }, [engine, options.state.doc, options.state.selection, options.enabled])

  const syncViewport = useCallback(() => {
    if (engine.syncViewport()) bump((value) => value + 1)
  }, [engine])

  const onScroll = useCallback(() => {
    if (!latest.current.enabled || typeof window === 'undefined') {
      engine.measure()
      return
    }
    if (frameRef.current) return
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0
      syncViewport()
    })
  }, [engine, syncViewport])

  /**
   * 把块滚到视口顶部。
   *
   * 目标块不在窗口里时先让它临时常驻，由下面的 layout effect 在提交后
   * 启动逐帧对齐滚动；已挂载的目标也走同一套驱动，并在整个跳转期间保持常驻。
   */
  const scrollToBlock = useCallback(
    (path: readonly number[]): boolean => {
      const root = latest.current.bodyRef.current
      if (!root || !latest.current.scrollRef.current) return false
      const index = path[0] ?? 0
      engine.cancelReveal()
      if (engine.hasBlock(path)) {
        if (latest.current.enabled) engine.setRevealIndex(index)
        engine.startRevealScroll(path, index)
        return true
      }
      if (!latest.current.enabled) return false
      pendingRevealRef.current = path
      engine.setRevealIndex(index)
      // 常驻块改了窗口：必须重渲染才会把目标块挂出来
      bump((value) => value + 1)
      return true
    },
    [engine],
  )

  useLayoutEffect(() => {
    const path = pendingRevealRef.current
    if (!path) return
    pendingRevealRef.current = null
    const root = latest.current.bodyRef.current
    const index = path[0] ?? 0
    if (!root || !engine.hasBlock(path)) {
      if (root) engine.scrollToOffset(index)
      engine.setRevealIndex(null)
      return
    }
    engine.startRevealScroll(path, index)
  }, [engine, items])

  const reset = useCallback(() => {
    engine.reset()
    bump((value) => value + 1)
  }, [engine])

  const blockTopVirtual = useCallback(
    (path: readonly number[]) => engine.blockTopVirtual(path),
    [engine],
  )

  const onPointerDownCapture = useCallback(
    (event: PointerEvent) => engine.onPointerDownCapture(event),
    [engine],
  )

  useEffect(() => {
    engine.rebuild()
    engine.syncViewport()
    // 首屏窗口里的块要先量一次真实高度（后续只在窗口变化 / 尺寸变化时再量）
    engine.measure()
    if (typeof window === 'undefined') return
    const onResize = () => engine.measureNow()
    window.addEventListener('resize', onResize)
    let observer: ResizeObserver | null = null
    const body = latest.current.bodyRef.current
    if (typeof ResizeObserver === 'function' && latest.current.enabled && body) {
      observer = new ResizeObserver(() => engine.onBodyResize())
      observer.observe(body)
    }
    return () => {
      window.removeEventListener('resize', onResize)
      observer?.disconnect()
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
      engine.dispose()
    }
  }, [engine])

  return {
    items,
    blockTopVirtual,
    scrollToBlock,
    onScroll,
    syncViewport,
    onPointerDownCapture,
    reset,
  }
}

/** 渲染期重算片段：与原先的 useMemo 等价，滚动 / 编辑同一帧就生效 */
function renderItems(engine: ReturnType<typeof createDocVirtualEngine>): DocVirtualItem[] {
  engine.rebuild()
  return engine.getItems()
}
