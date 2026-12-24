import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import type { CwDivScrollbarMap } from '@zengchaowu/ui-shared/components/CwDiv/types'

const MIN_THUMB_SIZE = 24
const SCROLLBAR_FADE_DELAY = 600
/** 程序滚动的抑制时长：覆盖 smooth 滚动动画期间的 scroll 事件 */
const PROGRAMMATIC_SCROLL_GRACE_MS = 1000

export type CwDivAxis = 'vertical' | 'horizontal'

export interface CwDivAxisMetrics {
  visible: boolean
  thumbSize: number
  thumbOffset: number
}

type DragState = {
  active: boolean
  axis: CwDivAxis | null
  trackLength: number
  thumbSize: number
  grabOffset: number
}

export interface UseCwDivScrollbarOptions {
  persistScrollbar?: boolean
  scrollbarMap?: CwDivScrollbarMap
  onSeek?: (axis: CwDivAxis, offset: number) => void
  scrollListener?: (event: Event) => void
}

export interface UseCwDivScrollbarResult {
  rootRef: RefObject<HTMLDivElement>
  viewportRef: RefObject<HTMLDivElement>
  contentRef: RefObject<HTMLDivElement>
  verticalTrackRef: RefObject<HTMLDivElement>
  horizontalTrackRef: RefObject<HTMLDivElement>
  verticalThumbRef: RefObject<HTMLDivElement>
  horizontalThumbRef: RefObject<HTMLDivElement>
  vertical: CwDivAxisMetrics
  horizontal: CwDivAxisMetrics
  shouldShowScrollbars: boolean
  verticalThumbStyle: CSSProperties | undefined
  horizontalThumbStyle: CSSProperties | undefined
  handleScroll: (event: Event) => void
  handleTrackPointerDown: (axis: CwDivAxis, event: PointerEvent) => void
  startThumbDrag: (axis: CwDivAxis, event: PointerEvent) => void
  onScrollbarPointerEnter: () => void
  onScrollbarPointerLeave: (event: PointerEvent) => void
  scheduleUpdate: () => void
  getViewport: () => HTMLDivElement | null
  scrollTo: (scrollOptions?: ScrollToOptions | number, y?: number) => void
  scrollBy: (scrollOptions?: ScrollToOptions | number, y?: number) => void
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

/**
 * 只比较尺寸与可见性：滑块位移不进 state（直写 DOM），
 * 否则滚动时每帧 setState 都会让 CwDiv 整体重渲染。
 */
const axisMetricsEqual = (a: CwDivAxisMetrics, b: CwDivAxisMetrics) =>
  a.visible === b.visible && a.thumbSize === b.thumbSize

/**
 * React 版 `useCwDivScrollbar`：自定义滚动条测量、虚拟化映射、拖拽与淡出。
 */
export function useCwDivScrollbar(
  options: UseCwDivScrollbarOptions,
): UseCwDivScrollbarResult {
  const rootRef = useRef<HTMLDivElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const verticalTrackRef = useRef<HTMLDivElement>(null)
  const horizontalTrackRef = useRef<HTMLDivElement>(null)
  const verticalThumbRef = useRef<HTMLDivElement>(null)
  const horizontalThumbRef = useRef<HTMLDivElement>(null)

  const verticalMetricsRef = useRef<CwDivAxisMetrics>({
    visible: false,
    thumbSize: 0,
    thumbOffset: 0,
  })
  const horizontalMetricsRef = useRef<CwDivAxisMetrics>({
    visible: false,
    thumbSize: 0,
    thumbOffset: 0,
  })

  const [vertical, setVertical] = useState<CwDivAxisMetrics>({
    visible: false,
    thumbSize: 0,
    thumbOffset: 0,
  })
  const [horizontal, setHorizontal] = useState<CwDivAxisMetrics>({
    visible: false,
    thumbSize: 0,
    thumbOffset: 0,
  })

  const [isDragging, setIsDragging] = useState(false)
  const [isScrolling, setIsScrolling] = useState(false)
  const [isPointerOverScrollbar, setIsPointerOverScrollbar] = useState(false)

  const dragStateRef = useRef<DragState>({
    active: false,
    axis: null,
    trackLength: 0,
    thumbSize: 0,
    grabOffset: 0,
  })

  const optionsRef = useRef(options)
  const savedUserSelectRef = useRef('')
  const rafIdRef = useRef(0)
  /** 尺寸缓存：滚动路径复用，避免每帧回读 scrollHeight / clientHeight 触发强制重排 */
  const sizeCacheRef = useRef<Record<CwDivAxis, { client: number; size: number; offset: number; trackLength: number }> | null>(null)
  /** 是否需要重新量尺寸（挂载、内容尺寸变化、滚动条映射变化） */
  const remeasureRef = useRef(true)
  /** RO 回调里量好的尺寸快照，下一帧直接用，避免 rAF 里回读布局 */
  const measureSnapshotRef = useRef<Record<CwDivAxis, { client: number; size: number; offset: number; trackLength: number }> | null>(null)
  /** scroll 事件里带出来的位移，下一帧写滑块时直接用掉 */
  const pendingOffsetRef = useRef<{ vertical: number | null; horizontal: number | null }>({
    vertical: null,
    horizontal: null,
  })
  const scrollFadeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** 程序滚动抑制窗口：滚动事件在窗口内不点亮滚动条（平滑滚动可能持续数百毫秒） */
  const programmaticScrollUntilRef = useRef(0)
  const viewportObserverRef = useRef<ResizeObserver | null>(null)
  const contentObserverRef = useRef<ResizeObserver | null>(null)
  const documentMoveRef = useRef<((event: PointerEvent) => void) | null>(null)
  const documentUpRef = useRef<(() => void) | null>(null)

  useLayoutEffect(() => {
    optionsRef.current = options
  })

  const getViewport = () => viewportRef.current

  const axisSpan = (axis: CwDivAxis) => {
    const span =
      axis === 'vertical'
        ? optionsRef.current.scrollbarMap?.vertical
        : optionsRef.current.scrollbarMap?.horizontal
    if (!span || span.extent <= 0) return null
    return span
  }

  /**
   * 滑块位移直接写 DOM：滚动时每帧 setState 会让整个 CwDiv 重渲染，
   * 而列表 / 表格内容都在它的 children 里，等于每帧重建子节点。
   * 只有尺寸（thumbSize）与可见性（visible）变化才走 state / style。
   */
  const applyThumbOffset = (axis: CwDivAxis, offset: number) => {
    const metrics = axis === 'vertical' ? verticalMetricsRef.current : horizontalMetricsRef.current
    metrics.thumbOffset = offset
    const thumb = axis === 'vertical' ? verticalThumbRef.current : horizontalThumbRef.current
    if (!thumb) return
    if (axis === 'vertical') thumb.style.top = `${offset}px`
    else thumb.style.left = `${offset}px`
  }

  const syncMetrics = () => {
    const nextVertical = { ...verticalMetricsRef.current }
    const nextHorizontal = { ...horizontalMetricsRef.current }
    setVertical((prev) => (axisMetricsEqual(prev, nextVertical) ? prev : nextVertical))
    setHorizontal((prev) => (axisMetricsEqual(prev, nextHorizontal) ? prev : nextHorizontal))
  }

  type AxisSource = { client: number; size: number; offset: number }

  /** 轨道长度：量不到时按视口尺寸估算，避免滑块贴不满轨道 */
  const resolveTrackLength = (measured: number, client: number, otherVisible: boolean) =>
    measured > 0 ? measured : Math.max(client - (otherVisible ? 8 : 2), 0)

  /** 由一次测量源构建尺寸缓存（含轨道长度），后续帧只读缓存不再碰布局 */
  const buildCache = (verticalSource: AxisSource, horizontalSource: AxisSource) => {
    const verticalVisible = verticalSource.size > verticalSource.client + 1
    const horizontalVisible = horizontalSource.size > horizontalSource.client + 1
    return {
      vertical: {
        ...verticalSource,
        trackLength: resolveTrackLength(
          verticalTrackRef.current?.clientHeight ?? 0,
          verticalSource.client,
          horizontalVisible,
        ),
      },
      horizontal: {
        ...horizontalSource,
        trackLength: resolveTrackLength(
          horizontalTrackRef.current?.clientWidth ?? 0,
          horizontalSource.client,
          verticalVisible,
        ),
      },
    }
  }

  /**
   * RO 回调里（布局已经算完）先把尺寸读出来存快照，rAF 里只写滑块。
   *
   * 追加行之后内容高度变化会触发 ResizeObserver；如果等到 rAF 里再读 scrollHeight，
   * 前面那次大表格重排会被强制同步完成，一次就是三四十毫秒。
   */
  const captureMeasureSnapshot = () => {
    const viewport = viewportRef.current
    if (!viewport) return
    const verticalSpan = axisSpan('vertical')
    const horizontalSpan = axisSpan('horizontal')
    measureSnapshotRef.current = buildCache(
      {
        client: viewport.clientHeight,
        size: verticalSpan ? verticalSpan.extent : viewport.scrollHeight,
        offset: verticalSpan ? verticalSpan.offset : viewport.scrollTop,
      },
      {
        client: viewport.clientWidth,
        size: horizontalSpan ? horizontalSpan.extent : viewport.scrollWidth,
        offset: horizontalSpan ? horizontalSpan.offset : viewport.scrollLeft,
      },
    )
  }

  const updateMetrics = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return

    // RO 里量到的新尺寸优先：它就是这次内容变化后的结果，不必再读一遍布局
    const snapshot = measureSnapshotRef.current
    if (snapshot) {
      sizeCacheRef.current = snapshot
      measureSnapshotRef.current = null
      remeasureRef.current = false
    }

    /**
     * 只有尺寸可能变化时才量 scrollHeight / clientHeight。
     *
     * 滚动路径用 scroll 事件里带出来的位移 + 上一次量到的尺寸：在 rAF 里回读布局，
     * 前面刚写完样式的长表格会被强制同步重排，一帧 50ms 以上。
     */
    const needMeasure = remeasureRef.current || !sizeCacheRef.current
    const pending = pendingOffsetRef.current
    const readAxis = (axis: CwDivAxis) => {
      const cached = sizeCacheRef.current?.[axis]
      if (!needMeasure && cached) {
        const offset = axis === 'vertical' ? pending.vertical : pending.horizontal
        // 虚拟滚动（有 scrollbarMap）时位移以映射值为准，否则用 scroll 事件带来的值
        return {
          client: cached.client,
          size: cached.size,
          offset: axisSpan(axis) ? cached.offset : offset ?? cached.offset,
        }
      }
      const span = axis === 'vertical'
        ? optionsRef.current.scrollbarMap?.vertical
        : optionsRef.current.scrollbarMap?.horizontal
      const verticalAxis = axis === 'vertical'
      return {
        client: verticalAxis ? viewport.clientHeight : viewport.clientWidth,
        size: span ? span.extent : verticalAxis ? viewport.scrollHeight : viewport.scrollWidth,
        offset: span ? span.offset : verticalAxis ? viewport.scrollTop : viewport.scrollLeft,
      }
    }

    const sources = {
      vertical: readAxis('vertical'),
      horizontal: readAxis('horizontal'),
    }

    // 刚量过的这一帧把轨道长度一起算进缓存，后续帧不再读 track 尺寸
    if (needMeasure) sizeCacheRef.current = buildCache(sources.vertical, sources.horizontal)
    const cache = sizeCacheRef.current

    const verticalMetrics = verticalMetricsRef.current
    const horizontalMetrics = horizontalMetricsRef.current
    verticalMetrics.visible = sources.vertical.size > sources.vertical.client + 1
    horizontalMetrics.visible = sources.horizontal.size > sources.horizontal.client + 1

    const place = (axis: CwDivAxis) => {
      const metrics = axis === 'vertical' ? verticalMetricsRef.current : horizontalMetricsRef.current
      const source = sources[axis]
      if (!metrics.visible) {
        metrics.thumbSize = 0
        applyThumbOffset(axis, 0)
        return
      }
      const trackLength = cache?.[axis].trackLength ?? 0
      const thumbSize = clamp(
        (source.client / source.size) * trackLength,
        MIN_THUMB_SIZE,
        trackLength,
      )
      metrics.thumbSize = thumbSize
      const scrollRange = source.size - source.client
      const movableRange = Math.max(trackLength - thumbSize, 0)
      const offset = Math.min(Math.max(source.offset, 0), Math.max(scrollRange, 0))
      applyThumbOffset(
        axis,
        scrollRange <= 0 ? 0 : clamp((offset / scrollRange) * movableRange, 0, movableRange),
      )
    }

    place('vertical')
    place('horizontal')

    remeasureRef.current = false
    pendingOffsetRef.current = { vertical: null, horizontal: null }

    syncMetrics()
  }, [])

  const scheduleUpdate = useCallback((remeasure = true) => {
    if (remeasure) remeasureRef.current = true
    cancelAnimationFrame(rafIdRef.current)
    rafIdRef.current = requestAnimationFrame(updateMetrics)
  }, [updateMetrics])

  const axisScrollRange = (axis: CwDivAxis, viewport: HTMLElement) => {
    const span = axisSpan(axis)
    const verticalAxis = axis === 'vertical'
    const client = verticalAxis ? viewport.clientHeight : viewport.clientWidth
    const size = span ? span.extent : verticalAxis ? viewport.scrollHeight : viewport.scrollWidth
    return Math.max(0, size - client)
  }

  const writeAxisScroll = (axis: CwDivAxis, viewport: HTMLElement, next: number) => {
    if (axisSpan(axis)) {
      optionsRef.current.onSeek?.(axis, next)
      return
    }
    if (axis === 'vertical') viewport.scrollTop = next
    else viewport.scrollLeft = next
  }

  const applyDraggingStyle = (dragging: boolean) => {
    if (typeof document === 'undefined') return
    const body = document.body
    if (dragging) {
      savedUserSelectRef.current = body.style.userSelect
      body.style.userSelect = 'none'
    } else {
      body.style.userSelect = savedUserSelectRef.current
    }
  }

  const handlePointerMove = (event: PointerEvent) => {
    const dragState = dragStateRef.current
    if (!dragState.active || !dragState.axis) return
    const viewport = getViewport()
    if (!viewport) return
    event.preventDefault()
    event.stopPropagation()
    const track =
      dragState.axis === 'vertical' ? verticalTrackRef.current : horizontalTrackRef.current
    if (!track) return
    const rect = track.getBoundingClientRect()
    const pointer =
      dragState.axis === 'vertical' ? event.clientY - rect.top : event.clientX - rect.left
    const movableRange = dragState.trackLength - dragState.thumbSize
    if (movableRange <= 0) return
    const scrollRange = axisScrollRange(dragState.axis, viewport)
    const offset = clamp(pointer - dragState.grabOffset, 0, movableRange)
    const next = (offset / movableRange) * scrollRange
    writeAxisScroll(dragState.axis, viewport, next)
  }

  const removeDocumentDragListeners = () => {
    if (typeof document === 'undefined') return
    if (documentMoveRef.current) {
      document.removeEventListener('pointermove', documentMoveRef.current)
      documentMoveRef.current = null
    }
    if (documentUpRef.current) {
      document.removeEventListener('pointerup', documentUpRef.current, true)
      documentUpRef.current = null
    }
  }

  const handlePointerUp = () => {
    dragStateRef.current.active = false
    dragStateRef.current.axis = null
    setIsDragging(false)
    applyDraggingStyle(false)
    removeDocumentDragListeners()
  }

  const startThumbDrag = (axis: CwDivAxis, event: PointerEvent) => {
    const viewport = getViewport()
    const verticalTrack = verticalTrackRef.current
    const horizontalTrack = horizontalTrackRef.current
    if (!viewport) return

    const trackLength =
      axis === 'vertical'
        ? verticalTrack?.clientHeight ?? 0
        : horizontalTrack?.clientWidth ?? 0
    const thumbSize =
      axis === 'vertical' ? verticalMetricsRef.current.thumbSize : horizontalMetricsRef.current.thumbSize
    const scrollRange = axisScrollRange(axis, viewport)

    if (trackLength <= 0 || thumbSize <= 0 || scrollRange <= 0) return

    const dragState = dragStateRef.current
    dragState.active = true
    dragState.axis = axis
    const pointer = axis === 'vertical' ? event.clientY : event.clientX
    const trackRect = (axis === 'vertical' ? verticalTrack : horizontalTrack)?.getBoundingClientRect()
    const pointerInTrack = trackRect
      ? pointer - (axis === 'vertical' ? trackRect.top : trackRect.left)
      : 0
    const axisState = axis === 'vertical' ? verticalMetricsRef.current : horizontalMetricsRef.current
    dragState.grabOffset = pointerInTrack - axisState.thumbOffset
    dragState.trackLength = trackLength
    dragState.thumbSize = thumbSize
    setIsDragging(true)
    applyDraggingStyle(true)

    if (typeof document !== 'undefined') {
      const onMove = (moveEvent: PointerEvent) => handlePointerMove(moveEvent)
      const onUp = () => handlePointerUp()
      documentMoveRef.current = onMove
      documentUpRef.current = onUp
      document.addEventListener('pointermove', onMove, { passive: false })
      document.addEventListener('pointerup', onUp, { passive: false, capture: true })
    }

    event.preventDefault()
  }

  const handleTrackPointerDown = (axis: CwDivAxis, event: PointerEvent) => {
    const viewport = getViewport()
    const track = axis === 'vertical' ? verticalTrackRef.current : horizontalTrackRef.current
    const thumb = axis === 'vertical' ? verticalThumbRef.current : horizontalThumbRef.current
    if (!viewport || !track || !thumb) return

    const rect = track.getBoundingClientRect()
    const pointer = axis === 'vertical' ? event.clientY - rect.top : event.clientX - rect.left
    const metrics = axis === 'vertical' ? verticalMetricsRef.current : horizontalMetricsRef.current
    const thumbSize = metrics.thumbSize
    const trackLength = axis === 'vertical' ? track.clientHeight : track.clientWidth
    const movableRange = Math.max(trackLength - thumbSize, 0)
    const scrollRange = axisScrollRange(axis, viewport)

    if (movableRange > 0 && scrollRange > 0) {
      const targetOffset = clamp(pointer - thumbSize / 2, 0, movableRange)
      const ratio = targetOffset / movableRange
      const targetScroll = ratio * scrollRange
      if (axisSpan(axis)) applyThumbOffset(axis, targetOffset)
      writeAxisScroll(axis, viewport, targetScroll)
    }

    startThumbDrag(axis, event)
  }

  const isInsideAnyScrollbarTrack = (node: Node | null) => {
    if (!node) return false
    const vertical = verticalTrackRef.current
    const tracker = horizontalTrackRef.current
    return !!(vertical?.contains(node) || tracker?.contains(node))
  }

  const onScrollbarPointerEnter = () => {
    setIsPointerOverScrollbar(true)
  }

  const onScrollbarPointerLeave = (event: PointerEvent) => {
    const next = event.relatedTarget as Node | null
    if (isInsideAnyScrollbarTrack(next)) return
    setIsPointerOverScrollbar(false)
  }

  const handleScroll = (event: Event) => {
    optionsRef.current.scrollListener?.(event)
    // 位移在 scroll 事件里读一次（此时上一帧的写入已经落版，不触发重排），rAF 里只写滑块位置
    const target = event.target
    if (target instanceof HTMLElement) {
      pendingOffsetRef.current.vertical = target.scrollTop
      pendingOffsetRef.current.horizontal = target.scrollLeft
    }
    scheduleUpdate(false)
    // 程序滚动（scrollTo / scrollBy，如 tab 居中）不唤起滚动条，只有用户手势滚动才显示
    if (Date.now() < programmaticScrollUntilRef.current) return
    setIsScrolling(true)
    if (scrollFadeTimerRef.current) clearTimeout(scrollFadeTimerRef.current)
    scrollFadeTimerRef.current = setTimeout(() => {
      setIsScrolling(false)
    }, SCROLLBAR_FADE_DELAY)
  }

  const shouldShowScrollbars = useMemo(() => {
    if (!vertical.visible && !horizontal.visible) return false
    if (options.persistScrollbar) return true
    return isDragging || isScrolling || isPointerOverScrollbar
  }, [
    vertical.visible,
    horizontal.visible,
    options.persistScrollbar,
    isDragging,
    isScrolling,
    isPointerOverScrollbar,
  ])

  /** 只保留尺寸：位移由 applyThumbOffset 直接写 DOM，避免滚动时触发 CwDiv 重渲染 */
  const verticalThumbStyle = useMemo<CSSProperties | undefined>(() => {
    if (!vertical.visible) return undefined
    return {
      height: `${vertical.thumbSize}px`,
    }
  }, [vertical.visible, vertical.thumbSize])

  const horizontalThumbStyle = useMemo<CSSProperties | undefined>(() => {
    if (!horizontal.visible) return undefined
    return {
      width: `${horizontal.thumbSize}px`,
    }
  }, [horizontal.visible, horizontal.thumbSize])

  useEffect(() => {
    scheduleUpdate()
  }, [options.scrollbarMap, scheduleUpdate])

  useLayoutEffect(() => {
    scheduleUpdate()
    const rafId = requestAnimationFrame(() => {
      scheduleUpdate()
      const viewport = viewportRef.current
      if (viewport) {
        const originalTop = viewport.scrollTop
        const originalLeft = viewport.scrollLeft
        viewport.scrollTop = originalTop > 0 ? originalTop : 1
        viewport.scrollLeft = originalLeft > 0 ? originalLeft : 1
        scheduleUpdate()
        viewport.scrollTop = originalTop
        viewport.scrollLeft = originalLeft
      }
    })

    if (typeof ResizeObserver !== 'undefined') {
      const viewport = viewportRef.current
      const content = contentRef.current
      if (viewport) {
        viewportObserverRef.current = new ResizeObserver(() => {
          // 布局已在 RO 回调前算完，此时量尺寸最便宜；rAF 里只写滑块
          captureMeasureSnapshot()
          scheduleUpdate(false)
        })
        viewportObserverRef.current.observe(viewport)
      }
      if (content) {
        contentObserverRef.current = new ResizeObserver(() => {
          captureMeasureSnapshot()
          scheduleUpdate(false)
        })
        contentObserverRef.current.observe(content)
      }
    }

    return () => {
      cancelAnimationFrame(rafId)
      cancelAnimationFrame(rafIdRef.current)
      if (scrollFadeTimerRef.current) {
        clearTimeout(scrollFadeTimerRef.current)
        scrollFadeTimerRef.current = null
      }
      viewportObserverRef.current?.disconnect()
      viewportObserverRef.current = null
      contentObserverRef.current?.disconnect()
      contentObserverRef.current = null
      if (dragStateRef.current.active) handlePointerUp()
    }
  }, [scheduleUpdate])

  // scrollTo / scrollBy 只读 ref，保持稳定引用：它们会进入 CwDiv 的
  // useImperativeHandle 依赖，若每次渲染新建会导致 handle 每帧重建，
  // 回调 ref 反复 setState → Maximum update depth exceeded。
  /** 程序触发的滚动：立即收起滚动条，并在窗口期内忽略 scroll 事件 */
  const runProgrammaticScroll = (run: () => void) => {
    programmaticScrollUntilRef.current = Date.now() + PROGRAMMATIC_SCROLL_GRACE_MS
    setIsScrolling(false)
    if (scrollFadeTimerRef.current) {
      clearTimeout(scrollFadeTimerRef.current)
      scrollFadeTimerRef.current = null
    }
    run()
  }

  const scrollTo = useCallback((scrollOptions?: ScrollToOptions | number, y?: number) => {
    const viewport = viewportRef.current
    if (!viewport) return
    runProgrammaticScroll(() => {
      if (typeof scrollOptions === 'number') {
        viewport.scrollTo(scrollOptions, y ?? 0)
      } else {
        viewport.scrollTo(scrollOptions)
      }
    })
  }, [])

  const scrollBy = useCallback((scrollOptions?: ScrollToOptions | number, y?: number) => {
    const viewport = viewportRef.current
    if (!viewport) return
    runProgrammaticScroll(() => {
      if (typeof scrollOptions === 'number') {
        viewport.scrollBy(scrollOptions, y ?? 0)
      } else {
        viewport.scrollBy(scrollOptions)
      }
    })
  }, [])

  return {
    rootRef,
    viewportRef,
    contentRef,
    verticalTrackRef,
    horizontalTrackRef,
    verticalThumbRef,
    horizontalThumbRef,
    vertical,
    horizontal,
    shouldShowScrollbars,
    verticalThumbStyle,
    horizontalThumbStyle,
    handleScroll,
    handleTrackPointerDown,
    startThumbDrag,
    onScrollbarPointerEnter,
    onScrollbarPointerLeave,
    scheduleUpdate,
    getViewport,
    scrollTo,
    scrollBy,
  }
}
