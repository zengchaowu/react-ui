/**
 * 正文顶层块窗口化（React 绑定）。
 *
 * 与 Vue 端 `useDocEditorVirtualScroll` 一一对应：
 * 文档模型是唯一事实来源，窗口外的顶层块整体卸载，只留等高占位顶住滚动高度。
 * 窗口与高度计算在 `@zengchaowu/shared` 的 `docVirtualization`，
 * DOM 读写与坐标换算在 `@zengchaowu/ui-shared` 的 `dom/docDomVirtualization`。
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type { DocDocument } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  buildDocVirtualItems,
  createDocVirtualSizer,
  type DocVirtualItem,
} from '@zengchaowu/shared/functions/editor/doc/docVirtualization'
import {
  DOC_VIRTUAL_SPACER_ATTR,
  docContentOffsetAtClientY,
  measureDocVirtualBlocks,
  readDocVirtualViewport,
  scrollDocContentOffsetIntoView,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomVirtualization'
import { preloadDocImageNaturalSizes } from '@zengchaowu/ui-shared/components/BsDocumentEditor/image/docImageBlock'
import { findDocBlockElement } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import {
  revealDocBlockIntoView,
  type DocBlockScrollController,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomScroll'

/** 首帧用的视口高度（px）：还没量到滚动视口时先挂一批块 */
const DEFAULT_VIEWPORT_HEIGHT = 1600

/**
 * 单帧内允许的高度回写次数。
 *
 * 正常情况一帧最多回写一两次（滚动 / 编辑 / 图片加载）；
 * 超过说明测量的高度还在反向影响窗口（样式或测量口径出问题），
 * 本帧停止回写，保证页面不会因「测量 → 窗口移动 → 再测量」的微任务链锁死。
 */
const MAX_REVISION_PER_FRAME = 6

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
  const { bodyRef, scrollRef, state, enabled } = options
  const sizerRef = useRef(createDocVirtualSizer())
  const sizer = sizerRef.current
  /** 滚动位置与视口高度存 ref：滚动帧只在这里更新，窗口没变化时不触发 React 重渲染 */
  const scrollTopRef = useRef(0)
  const viewportHeightRef = useRef(DEFAULT_VIEWPORT_HEIGHT)
  /** 高度回写版本号：采集到新高度后让它 +1，驱动占位高度重算 */
  const [revision, setRevision] = useState(0)
  /** 虚拟窗口变化版本号：只有挂载窗口/占位高度真正变化时才重渲染 */
  const [, setRenderTick] = useState(0)
  const doc: DocDocument = state.doc

  /**
   * 跳转目标块：临时常驻。
   *
   * 估算高度有累计误差（长文档里几百像素很常见），直接按 `offsetOf` 滚过去
   * 会落在目标块之外；先把目标块挂载出来，再用它的真实位置滚动才准确。
   */
  const [revealIndex, setRevealIndex] = useState<number | null>(null)
  const pendingRevealRef = useRef<readonly number[] | null>(null)
  const revealScrollRef = useRef<DocBlockScrollController | null>(null)
  const revealTokenRef = useRef(0)

  /**
   * 必须常驻的顶层块下标。
   *
   * 选区锚点与焦点可能在两个不相邻的块上（跨块选择），两个都要挂；
   * 输入法合成期间浏览器直接操作 DOM，正在合成的块一旦被卸载，候选字就丢了。
   */
  const pinned = useMemo(() => {
    const result: number[] = []
    const anchor = state.selection.anchor.path[0]
    const head = state.selection.head.path[0]
    if (Number.isInteger(anchor)) result.push(anchor)
    if (Number.isInteger(head)) result.push(head)
    const composing = options.composingKeyRef?.current
    if (composing) {
      const index = Number(composing.split('.')[0])
      if (Number.isInteger(index)) result.push(index)
    }
    if (revealIndex != null && Number.isInteger(revealIndex)) result.push(revealIndex)
    return result
    // 合成中的块变化不触发重算：它本来就在选区内，选区内一定常驻
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchorKeyOf(state), headKeyOf(state), revealIndex])

  /** 上一次构建的片段与签名：窗口与占位高度都没变时复用同一数组，滚动帧不触发重渲染 */
  const itemsCacheRef = useRef<DocVirtualItem[]>([])
  const itemsKeyRef = useRef('')
  const pinnedRef = useRef(pinned)
  pinnedRef.current = pinned

  useEffect(() => {
    if (enabled) preloadDocImageNaturalSizes(doc.content)
  }, [doc, enabled])

  const items = useMemo<DocVirtualItem[]>(() => {
    const content = doc.content
    if (!enabled) {
      const signature = `off|${content.length}`
      if (signature === itemsKeyRef.current) return itemsCacheRef.current
      itemsKeyRef.current = signature
      itemsCacheRef.current = content.map((_, index) => ({ kind: 'block', key: `block:${index}`, index }))
      return itemsCacheRef.current
    }
    sizer.setBlocks(content)
    void revision
    const plan = sizer.plan(scrollTopRef.current, viewportHeightRef.current)
    const signature = `${content.length}|${plan.start}|${plan.end}|${plan.paddingTop}|${plan.paddingBottom}|${plan.totalHeight}|${pinned.join(',')}`
    if (signature === itemsKeyRef.current) return itemsCacheRef.current
    itemsKeyRef.current = signature
    itemsCacheRef.current = buildDocVirtualItems(sizer, plan, pinned)
    return itemsCacheRef.current
    // revision 参与依赖：实测高度回写后占位高度必须跟着变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc, enabled, pinned, revision, sizer])

  /** 片段签名：窗口没变就不重量块，避免每个字符都触发一次布局读取 */
  const itemsKey = items
    .map((item) => (item.kind === 'spacer' ? `s${item.start}:${item.end}` : `${item.index}`))
    .join(',')

  /** 本帧已回写高度的次数与重置句柄（下一次 rAF 清零） */
  const revisionBudgetRef = useRef(0)
  const revisionFrameRef = useRef(0)
  /** 最新一次渲染的片段：measure 只按它取挂载块下标，自身保持稳定引用 */
  const itemsRef = useRef(items)
  itemsRef.current = items

  const measure = useCallback(() => {
    if (!enabled) return
    if (revisionBudgetRef.current >= MAX_REVISION_PER_FRAME) return
    const root = bodyRef.current
    if (!root) return
    const indices = itemsRef.current.flatMap((item) => (item.kind === 'block' ? [item.index] : []))
    const measured = measureDocVirtualBlocks(root, indices)
    if (!measured.length) return
    if (sizer.measureMany(measured) === 0) return
    // 不在这里改 scrollTop：滚动位置交给浏览器原生 scroll anchoring（overflow-anchor: auto）。
    // 手动写 scrollTop 会打断滚轮平滑滚动动画，连续上滚时遇到上方图片/表格首次挂载撑高会吞掉滚轮、表现为卡顿。
    revisionBudgetRef.current += 1
    if (!revisionFrameRef.current && typeof window !== 'undefined') {
      revisionFrameRef.current = window.requestAnimationFrame(() => {
        revisionFrameRef.current = 0
        revisionBudgetRef.current = 0
      })
    }
    setRevision((value) => value + 1)
  }, [bodyRef, enabled, sizer])

  useEffect(() => {
    measure()
    // itemsKey 变化才重量：同一窗口内的内容编辑不重复读布局
  }, [itemsKey, measure])

  /**
   * 编辑后保持光标块视觉不动。
   *
   * 每次提交后记下「光标所在顶层块」的内容坐标；文档换引用且光标块没变时，
   * 按坐标差值补偿 scrollTop，光标不会因上方插入块而被整体推走。
   */
  const anchorRef = useRef<{ doc: DocDocument; index: number; offset: number } | null>(null)

  useLayoutEffect(() => {
    const index = state.selection.head.path[0] ?? 0
    const currentOffset = sizer.offsetOf(index)
    const previous = anchorRef.current
    anchorRef.current = { doc, index, offset: currentOffset }
    const scroller = scrollRef.current
    if (!scroller || !enabled || !previous || previous.doc === doc) return
    if (previous.index !== index) return
    const delta = currentOffset - previous.offset
    if (Math.abs(delta) < 0.5) return
    scroller.scrollTop = Math.max(0, scroller.scrollTop + delta)
    scrollTopRef.current = scroller.scrollTop
  }, [doc, enabled, scrollRef, sizer, state.selection])

  const frameRef = useRef(0)

  /**
   * 同步滚动视口（按帧合并）。
   *
   * 视口位置先写 ref，再按新的挂载窗口签名判断是否需要重渲染：
   * 在 overscan 缓冲内滚动时窗口与占位都不变，直接跳过 React 渲染。
   */
  const syncViewport = useCallback(() => {
    const viewport = readDocVirtualViewport(scrollRef.current)
    if (!viewport) return
    if (viewport.height > 0) viewportHeightRef.current = viewport.height
    scrollTopRef.current = viewport.scrollTop
    if (!enabled) return
    const plan = sizer.plan(scrollTopRef.current, viewportHeightRef.current)
    const signature = `${sizer.count}|${plan.start}|${plan.end}|${plan.paddingTop}|${plan.paddingBottom}|${plan.totalHeight}|${pinnedRef.current.join(',')}`
    if (signature !== itemsKeyRef.current) setRenderTick((value) => value + 1)
  }, [enabled, scrollRef, sizer])

  const onScroll = useCallback(() => {
    if (!enabled || typeof window === 'undefined') {
      measure()
      return
    }
    if (frameRef.current) return
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = 0
      syncViewport()
    })
  }, [enabled, measure, syncViewport])

  useEffect(() => {
    syncViewport()
    if (typeof window === 'undefined') return
    const onResize = () => measure()
    window.addEventListener('resize', onResize)
    /**
     * 正文自身尺寸监听：图片加载、字体替换、块内换行都会改变块高而不改文档。
     * 高度索引与真实高度一致时直接跳过，避免「测量 → 占位变化 → 再测量」抖动。
     */
    let bodyObserver: ResizeObserver | null = null
    const body = bodyRef.current
    if (typeof ResizeObserver === 'function' && enabled && body) {
      bodyObserver = new ResizeObserver(() => {
        const root = bodyRef.current
        if (!root) return
        const style = typeof getComputedStyle === 'function' ? getComputedStyle(root) : null
        const contentHeight =
          root.getBoundingClientRect().height -
          (parseFloat(style?.paddingTop ?? '0') || 0) -
          (parseFloat(style?.paddingBottom ?? '0') || 0)
        if (Math.abs(contentHeight - sizer.totalHeight()) < 2) return
        // 绘制前同步更新高度索引，避免窗口/占位落后一帧；滚动位置由原生 scroll anchoring 保持
        measure()
      })
      bodyObserver.observe(body)
    }
    return () => {
      window.removeEventListener('resize', onResize)
      bodyObserver?.disconnect()
      if (frameRef.current) window.cancelAnimationFrame(frameRef.current)
      frameRef.current = 0
      if (revisionFrameRef.current) window.cancelAnimationFrame(revisionFrameRef.current)
      revisionFrameRef.current = 0
      revealTokenRef.current += 1
      revealScrollRef.current?.cancel()
      revealScrollRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /**
   * 未挂载块的顶部位置（按虚拟高度还原，不查 DOM）。
   *
   * 大纲高亮用：已挂载的标题由大纲自己一次扫描 DOM 取真实位置，
   * 这里只负责窗口外的标题，避免每个标题各做一次 querySelector。
   */
  const blockTopVirtual = useCallback((path: readonly number[]): number | null => {
    const root = bodyRef.current
    if (!root || !enabled) return null
    const scroller = scrollRef.current
    const viewportTop = scroller ? scroller.getBoundingClientRect().top : 0
    return root.getBoundingClientRect().top - viewportTop + sizer.offsetOf(path[0] ?? 0)
  }, [bodyRef, enabled, scrollRef, sizer])

  const cancelRevealScroll = useCallback(() => {
    revealTokenRef.current += 1
    revealScrollRef.current?.cancel()
    revealScrollRef.current = null
    pendingRevealRef.current = null
    setRevealIndex(null)
  }, [])

  /** 启动跳转动画：目标块常驻期间每帧按真实位置对齐，结束后再解除常驻 */
  const startRevealScroll = useCallback((path: readonly number[], index: number, token: number) => {
    const root = bodyRef.current
    const scroller = scrollRef.current
    if (!root || !scroller) {
      if (token === revealTokenRef.current) setRevealIndex(null)
      return
    }
    const handle = revealDocBlockIntoView(root, scroller, path, {
      onDone: () => {
        if (token !== revealTokenRef.current) return
        revealScrollRef.current = null
        setRevealIndex(null)
      },
    })
    if (!handle) {
      // 目标块仍未挂载：按虚拟高度兜底滚动
      scrollDocContentOffsetIntoView(scroller, root, sizer.offsetOf(index))
      if (token === revealTokenRef.current) setRevealIndex(null)
      return
    }
    if (token !== revealTokenRef.current) {
      handle.cancel()
      return
    }
    revealScrollRef.current = handle
  }, [bodyRef, scrollRef, sizer])

  /**
   * 把块滚到视口顶部。
   *
   * 目标块不在窗口里时先让 `revealIndex` 临时挂载，由下面的 layout effect 在提交后
   * 启动逐帧对齐滚动；已挂载的目标也走同一套驱动，并在整个跳转期间保持常驻。
   */
  const scrollToBlock = useCallback((path: readonly number[]): boolean => {
    const root = bodyRef.current
    if (!root || !scrollRef.current) return false
    const index = path[0] ?? 0
    cancelRevealScroll()
    const token = revealTokenRef.current
    if (findDocBlockElement(root, path)) {
      if (enabled) setRevealIndex(index)
      startRevealScroll(path, index, token)
      return true
    }
    if (!enabled) return false
    pendingRevealRef.current = path
    setRevealIndex(index)
    return true
  }, [bodyRef, cancelRevealScroll, enabled, scrollRef, startRevealScroll])

  useLayoutEffect(() => {
    if (revealIndex == null) return
    const path = pendingRevealRef.current
    if (!path) return
    pendingRevealRef.current = null
    const root = bodyRef.current
    const token = revealTokenRef.current
    if (!root || !findDocBlockElement(root, path)) {
      if (root) scrollDocContentOffsetIntoView(scrollRef.current, root, sizer.offsetOf(revealIndex))
      if (token === revealTokenRef.current) setRevealIndex(null)
      return
    }
    startRevealScroll(path, revealIndex, token)
  }, [revealIndex, bodyRef, scrollRef, sizer, startRevealScroll])

  /**
   * 点在占位块上：按内容坐标换算落点块。
   *
   * 返回 true 表示已处理，调用方要阻止事件继续传递：
   * 否则正文的指针手势会在 pointerup 时把原地的 DOM 选区写回模型。
   */
  const onPointerDownCapture = useCallback((event: { target: EventTarget | null; clientY: number }): boolean => {
    if (!enabled) return false
    const target = event.target
    if (!(target instanceof HTMLElement) || !target.hasAttribute(DOC_VIRTUAL_SPACER_ATTR)) return false
    const offset = docContentOffsetAtClientY(bodyRef.current, event.clientY)
    if (offset == null) return false
    const index = sizer.indexAtOffset(offset)
    if (!Number.isInteger(index)) return false
    options.onSelectBlock?.(index)
    return true
  }, [bodyRef, enabled, options.onSelectBlock, sizer])

  /** 换文档时重置：旧文档的高度不能套到新文档上 */
  const reset = useCallback(() => {
    cancelRevealScroll()
    sizer.setBlocks([])
    itemsCacheRef.current = []
    itemsKeyRef.current = ''
    scrollTopRef.current = 0
    setRevision((value) => value + 1)
    setRenderTick((value) => value + 1)
  }, [cancelRevealScroll, sizer])

  return { items, blockTopVirtual, scrollToBlock, onScroll, syncViewport, onPointerDownCapture, reset }
}

/** 选区锚点的块下标签名 */
function anchorKeyOf(state: DocEditorState): string {
  return state.selection.anchor.path.join('.')
}

/** 选区焦点的块下标签名 */
function headKeyOf(state: DocEditorState): string {
  return state.selection.head.path.join('.')
}
