import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { CSSProperties, HTMLAttributes } from 'react'
import type {
  CwInfiniteLoopScrollExpose,
  CwInfiniteLoopScrollProps,
} from './types'
import { infiniteLoopScrollBase } from '@zengchaowu/ui-shared/components/CwInfiniteLoopScroll/styles'
import { defaultTexts } from '@zengchaowu/ui-shared/components/CwInfiniteLoopScroll/texts'
import { CwDiv } from '../CwDiv'
import type { CwDivHandle } from '../CwDiv'
import { resolveCwDivViewport } from '../CwDiv/resolveCwDivViewport'
import {
  calculateItemPositions,
  calculateItemStyle,
  calculateContentTransform,
  checkAndJumpToMiddle as checkAndJumpToMiddleFn,
  calculateCenterIndex,
} from './functions'
import { loopScrollbarSpan } from '@zengchaowu/ui-shared/components/CwInfiniteLoopScroll/functions/loopScrollbarSpan'
import { useInfiniteLoop } from './hooks/useInfiniteLoop'
import { useScrollPosition } from './hooks/useScrollPosition'
import { useContainerSize } from './hooks/useContainerSize'
import { useVisibleRange } from './hooks/useVisibleRange'
import type { LoopItem } from './hooks/useVisibleRange'
import { usePadding } from './hooks/usePadding'
import { useInfiniteLoopScrollMethods } from './hooks/useInfiniteLoopScrollMethods'
import { useMomentum } from './hooks/useMomentum'
import { usePageSnap } from './hooks/usePageSnap'
import { usePagedHorizontalInteraction } from './hooks/usePagedHorizontalInteraction'
import { useWheel } from './hooks/useWheel'
import { useDrag } from './hooks/useDrag'
import type { DragScrollMeta } from './hooks/useDrag'
import { useInfiniteLoopJump } from './hooks/useInfiniteLoopJump'
import { useInfiniteLoopScrollInit } from './hooks/useInfiniteLoopScrollInit'
import { useInfiniteLoopScrollWatchers } from './hooks/useInfiniteLoopScrollWatchers'

export interface CwInfiniteLoopScrollHandle extends CwInfiniteLoopScrollExpose {}

export interface CwInfiniteLoopScrollComponentProps
  extends CwInfiniteLoopScrollProps,
    Omit<
      HTMLAttributes<HTMLDivElement>,
      'children' | 'className' | 'style' | 'onScroll'
    > {}

export const CwInfiniteLoopScroll = forwardRef<
  CwInfiniteLoopScrollHandle,
  CwInfiniteLoopScrollComponentProps
>(function CwInfiniteLoopScroll(
  {
    items,
    itemHeight = 50,
    itemWidth = 200,
    bufferSize = 3,
    direction = 'vertical',
    disabled = false,
    readonly = false,
    enableMomentum = true,
    momentumDeceleration = 0.95,
    snapToPage = false,
    snapThreshold = 0.2,
    pageHeight,
    pageWidth,
    padding = 0,
    showScrollbar = true,
    texts: textsProp,
    children,
    emptySlot,
    className,
    onScroll,
    onVisibleChange,
    ...rest
  },
  ref,
) {
  const texts = useMemo(
    () => ({ ...defaultTexts, ...(textsProp ?? {}) }),
    [textsProp],
  )

  const cwDivRef = useRef<CwDivHandle>(null)
  const gestureRootRef = useRef<HTMLDivElement | null>(null)
  const contentRef = useRef<HTMLDivElement | null>(null)
  const [containerEl, setContainerEl] = useState<HTMLElement | null>(null)

  const useNativeScroll = !snapToPage
  const isPagedHorizontal = snapToPage && direction === 'horizontal' && items.length > 0

  const scroll = useScrollPosition()
  const {
    scrollTop,
    scrollLeft,
    scrollTopRef,
    scrollLeftRef,
    updateScrollPosition,
    setScrollTop,
    setScrollLeft,
    updateScrollPositionDirect,
    setPendingScrollTop,
    setPendingScrollLeft,
    addPendingDelta,
  } = scroll

  const { containerHeight, containerWidth } = useContainerSize(containerEl)

  const {
    singleCopyHeight,
    singleCopyWidth,
    loopItems,
    middleCopyInfo,
    totalHeight,
    totalWidth,
  } = useInfiniteLoop(
    items,
    direction,
    itemHeight,
    itemWidth,
    containerHeight,
    containerWidth,
  )

  const rawItemPositions = useMemo(
    () => calculateItemPositions(loopItems, direction, itemHeight, itemWidth),
    [loopItems, direction, itemHeight, itemWidth],
  )

  const { itemPositions, totalHeight: paddedHeight, totalWidth: paddedWidth } = usePadding(
    padding,
    rawItemPositions,
    totalHeight,
    totalWidth,
  )

  const { visibleRange, visibleItems } = useVisibleRange({
    items: loopItems,
    itemPositions,
    scrollTop,
    scrollLeft,
    containerHeight,
    containerWidth,
    direction,
    bufferSize,
  })

  /**
   * 手势期间被手指按着的那一项（循环下标）。
   *
   * 虚拟列表按可见区间卸载节点，一旦按着的项被卸载，浏览器就会彻底停止派发
   * touchmove / touchend（document / window 也收不到），手势就地冻结。
   * 多指交替能把同一次手势拖得很远，越过缓冲区后按着的项必然会被移出可见区间，
   * 所以手势期间单独把它钉在渲染列表里：只多渲染 1 项，虚拟化对其余项照常生效。
   */
  const [pressedLoopIndex, setPressedLoopIndex] = useState<number | null>(null)
  const pressedIndexHandlerRef = useRef<(event: TouchEvent | MouseEvent) => void>(() => {})

  function resolveLoopIndexFromEvent(event: TouchEvent | MouseEvent): number | null {
    const target = event.target
    if (!(target instanceof Element)) return null
    const itemElement = target.closest<HTMLElement>('[data-loop-index]')
    if (!itemElement) return null
    const index = Number(itemElement.dataset.loopIndex)
    return Number.isInteger(index) ? index : null
  }

  /** 每次 touchstart（含第二根手指）都刷新按下的项，手指交替时钉住的就是剩下那根手指下的项 */
  pressedIndexHandlerRef.current = (event) => {
    const index = resolveLoopIndexFromEvent(event)
    if (index != null) setPressedLoopIndex(index)
  }

  /** 渲染列表 = 可见项 + 手势期间按着但已移出可见区间的项（最多 1 项，不影响虚拟化） */
  const renderedItems = useMemo(() => {
    if (pressedLoopIndex == null) return visibleItems
    if (visibleItems.some((item) => item.index === pressedLoopIndex)) return visibleItems
    const item = loopItems[pressedLoopIndex]
    const position = itemPositions[pressedLoopIndex]
    if (!item || !position) return visibleItems
    return [
      ...visibleItems,
      { ...item, top: position.top, left: position.left, height: position.height, width: position.width },
    ]
  }, [pressedLoopIndex, visibleItems, loopItems, itemPositions])

  const contentTransform = useMemo(
    () => calculateContentTransform(scrollTop, scrollLeft, direction),
    [scrollTop, scrollLeft, direction],
  )

  const contentSizeStyle: CSSProperties = useMemo(
    () => ({
      height: direction === 'horizontal' ? '100%' : `${paddedHeight}px`,
      width: direction === 'vertical' ? '100%' : `${paddedWidth}px`,
    }),
    [direction, paddedHeight, paddedWidth],
  )

  const scrollbarMap = useMemo(() => {
    const vertical =
      direction === 'horizontal'
        ? undefined
        : loopScrollbarSpan(scrollTop, singleCopyHeight, containerHeight)
    const horizontal =
      direction === 'vertical'
        ? undefined
        : loopScrollbarSpan(scrollLeft, singleCopyWidth, containerWidth)
    if (!vertical && !horizontal) return undefined
    return { vertical, horizontal }
  }, [
    direction,
    scrollTop,
    scrollLeft,
    singleCopyHeight,
    singleCopyWidth,
    containerHeight,
    containerWidth,
  ])

  const pageWidthPx = useMemo(() => {
    if (typeof pageWidth === 'number' && pageWidth > 0) return pageWidth
    return containerWidth
  }, [pageWidth, containerWidth])

  const applyingProgrammaticScrollRef = useRef(false)

  function emitScroll(
    top: number,
    left: number,
    centerIndex: number | null,
    isPreview?: boolean,
  ) {
    onScroll?.(top, left, centerIndex, isPreview)
  }

  function withProgrammaticScroll(run: () => void) {
    applyingProgrammaticScrollRef.current = true
    try {
      run()
    } finally {
      queueMicrotask(() => {
        applyingProgrammaticScrollRef.current = false
      })
    }
  }

  const pagedInteraction = usePagedHorizontalInteraction({
    enabled: isPagedHorizontal,
    itemCount: items.length,
    pageWidth: pageWidthPx,
    snapThreshold,
    scrollTopRef,
    scrollLeftRef,
    middleCopyInfo,
    emitScroll,
  })

  const { setPage: setPagedPage } = pagedInteraction

  function handleScroll(top: number, left: number, dragMeta?: DragScrollMeta) {
    if (pagedInteraction.handleDragScroll(top, left, dragMeta)) return

    emitScroll(
      top,
      left,
      calculateCenterIndex(
        top,
        left,
        containerHeight,
        containerWidth,
        direction,
        itemPositions,
        loopItems,
      ),
    )
  }

  // 无限循环跳转逻辑
  const { checkAndJumpToMiddle } = useInfiniteLoopJump({
    scrollTopRef,
    scrollLeftRef,
    direction,
    singleCopyHeight,
    singleCopyWidth,
    middleCopyInfo,
    containerHeight,
    containerWidth,
    setPendingScrollTop,
    setPendingScrollLeft,
    updateScrollPositionDirect,
    onScroll: handleScroll,
  })

  // 惯性滚动
  const momentum = useMomentum({
    scrollTopRef,
    scrollLeftRef,
    direction,
    momentumDeceleration,
    updateScrollPositionDirect,
    disabled,
    readonly,
    onFrame: () => {
      checkAndJumpToMiddle()
      handleScroll(scrollTopRef.current, scrollLeftRef.current)
    },
  })

  // 分页对齐（动画中间帧不 emit，结束帧再 emit 当前逻辑页）
  const pageSnap = usePageSnap({
    snapToPage,
    snapThreshold,
    pageHeight,
    pageWidth,
    direction,
    containerHeight,
    containerWidth,
    middleCopyInfo,
    scrollTopRef,
    scrollLeftRef,
    applyScroll: (top, left, applyOptions) => {
      updateScrollPositionDirect(top, left, () => {
        checkAndJumpToMiddle({ emitScroll: false })
        if (applyOptions?.emitScroll === false) return
        handleScroll(scrollTopRef.current, scrollLeftRef.current)
      })
    },
  })

  const snapByDrag = (
    startTop: number,
    startLeft: number,
    currentTop: number,
    currentLeft: number,
  ) =>
    isPagedHorizontal
      ? pagedInteraction.snapByDrag(startTop, startLeft, currentTop, currentLeft)
      : pageSnap.snapToNearestPageByDrag(startTop, startLeft, currentTop, currentLeft)

  function normalizeLoopScroll(top: number, left: number) {
    if (draggingRef.current) return { top, left }
    const result = checkAndJumpToMiddleFn(
      top,
      left,
      direction,
      singleCopyHeight,
      singleCopyWidth,
      middleCopyInfo,
      containerHeight,
      containerWidth,
    )
    return { top: result.newTop, left: result.newLeft }
  }

  /**
   * 手势进行中不做循环跳转。
   *
   * 跳转的实现是把 scrollLeft 整体平移 ± 一份副本。平移后可见窗口整段换到另一份副本，
   * 循环项 key 为 `${copyIndex}-${key}`，新旧窗口没有交集，只能卸载旧项、挂载新项
   * （同 key 才会复用，换副本后 key 全变）。若手指正按在其中一项上，触摸目标被移除后
   * 浏览器会彻底停止派发 touchmove / touchend（document / window 也收不到），
   * 于是拖到阈值就"划不动"、松手也不吸附。
   *
   * 手势位移上限约一屏，单份副本至少一屏宽，因此拖拽期间不跳转也不会露出内容边界；
   * 跳转交给松手后的吸附动画 / 惯性帧（那时已无触摸目标）。
   */
  const draggingRef = useRef(false)

  function handleGestureStart() {
    pageSnap.stopSnapAnimation()
    draggingRef.current = true
  }

  function handleGestureEnd() {
    draggingRef.current = false
    setPressedLoopIndex(null)
  }

  // 拖拽：新手势只停吸附动画（勿瞬移页槽，避免连滑卡顿）；松手走绝对页吸附纠偏
  const drag = useDrag({
    scrollTopRef,
    scrollLeftRef,
    direction,
    disabled,
    readonly,
    enableMomentum,
    updateScrollPositionDirect,
    stopMomentum: momentum.stopMomentum,
    startMomentum: momentum.startMomentum,
    snapToPage,
    snapByDrag,
    smoothSnapToPage: pageSnap.smoothSnapToPage,
    onScroll: handleScroll,
    normalizeScroll: normalizeLoopScroll,
    stopSnapAnimation: pageSnap.stopSnapAnimation,
    onGestureStart: handleGestureStart,
    onGestureEnd: handleGestureEnd,
  })

  // 滚轮事件处理
  const wheel = useWheel({
    disabled,
    readonly,
    direction,
    snapToPage,
    scrollTopRef,
    scrollLeftRef,
    stopMomentum: momentum.stopMomentum,
    getPageTarget: pageSnap.getPageTarget,
    setPendingScrollTop,
    setPendingScrollLeft,
    addPendingDelta,
    updateScrollPosition,
    checkAndJumpToMiddle: () => checkAndJumpToMiddle({ emitScroll: false }),
    onScroll: handleScroll,
  })

  function handleWheelEvent(event: WheelEvent) {
    if (disabled || readonly) return

    if (isPagedHorizontal) {
      const delta = event.deltaX || event.deltaY
      const targetLeft = pagedInteraction.commitWheelDelta(delta)
      if (targetLeft == null) return
      event.preventDefault()
      momentum.stopMomentum()
      pageSnap.stopSnapAnimation()
      pageSnap.smoothSnapToPage(scrollTopRef.current, targetLeft)
      return
    }

    wheel.handleWheel(event)
  }

  // 滚动方法
  const methods = useInfiniteLoopScrollMethods({
    items,
    direction,
    itemHeight,
    itemWidth,
    middleCopyInfo,
    scrollTopRef,
    scrollLeftRef,
    loopItems,
    visibleRange,
    setScrollTop,
    setScrollLeft,
    updateScrollPositionDirect,
    checkAndJumpToMiddle: () => checkAndJumpToMiddle({ emitScroll: false }),
    onScroll: handleScroll,
  })

  const scrollToIndex = (index: number) => {
    if (isPagedHorizontal) setPagedPage(index)
    methods.scrollToIndex(index)
  }

  useImperativeHandle(
    ref,
    () => ({
      scrollTo: methods.scrollTo,
      setScrollOffset: methods.setScrollOffset,
      scrollToIndex,
      getScrollTop: methods.getScrollTop,
      getScrollLeft: methods.getScrollLeft,
      getVisibleRange: methods.getVisibleRange,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      methods.scrollTo,
      methods.setScrollOffset,
      methods.getScrollTop,
      methods.getScrollLeft,
      methods.getVisibleRange,
      isPagedHorizontal,
      setPagedPage,
    ],
  )

  // 容器元素：原生滚动取 CwDiv 视口，分页手势取手势根节点
  useLayoutEffect(() => {
    if (useNativeScroll) {
      setContainerEl(resolveCwDivViewport(cwDivRef.current))
    } else {
      setContainerEl(gestureRootRef.current)
    }
  }, [useNativeScroll, items.length, containerHeight, containerWidth])

  function onScrollbarSeek(axis: 'vertical' | 'horizontal', offset: number) {
    const info = middleCopyInfo
    if (!info) return
    if (axis === 'vertical') setScrollTop(info.top + offset)
    else setScrollLeft(info.left + offset)
  }

  function handleNativeScroll() {
    if (applyingProgrammaticScrollRef.current || !useNativeScroll) return
    const viewport = resolveCwDivViewport(cwDivRef.current)
    if (!viewport) return

    const top = viewport.scrollTop
    const left = viewport.scrollLeft
    const result = checkAndJumpToMiddleFn(
      top,
      left,
      direction,
      singleCopyHeight,
      singleCopyWidth,
      middleCopyInfo,
      containerHeight,
      containerWidth,
    )

    if (result.needsUpdate) {
      withProgrammaticScroll(() => {
        if (Math.abs(viewport.scrollTop - result.newTop) >= 0.5) {
          viewport.scrollTop = result.newTop
        }
        if (Math.abs(viewport.scrollLeft - result.newLeft) >= 0.5) {
          viewport.scrollLeft = result.newLeft
        }
        updateScrollPositionDirect(result.newTop, result.newLeft, () => {
          handleScroll(scrollTopRef.current, scrollLeftRef.current)
        })
      })
      return
    }

    updateScrollPositionDirect(top, left, () => {
      handleScroll(scrollTopRef.current, scrollLeftRef.current)
    })
  }

  // 原生滚动：状态变化写回视口
  useEffect(() => {
    if (!useNativeScroll || applyingProgrammaticScrollRef.current) return
    const viewport = resolveCwDivViewport(cwDivRef.current)
    if (!viewport) return
    const topDiff = Math.abs(viewport.scrollTop - scrollTopRef.current)
    const leftDiff = Math.abs(viewport.scrollLeft - scrollLeftRef.current)
    if (topDiff < 0.5 && leftDiff < 0.5) return
    withProgrammaticScroll(() => {
      if (topDiff >= 0.5) viewport.scrollTop = scrollTopRef.current
      if (leftDiff >= 0.5) viewport.scrollLeft = scrollLeftRef.current
    })
  }, [scrollTop, scrollLeft, useNativeScroll, containerEl])

  // 禁用/只读锁定视口
  useEffect(() => {
    const viewport = resolveCwDivViewport(cwDivRef.current)
    if (!viewport || !useNativeScroll) return
    const locked = disabled || readonly
    viewport.style.overflow = locked ? 'hidden' : ''
    viewport.style.pointerEvents = locked ? 'none' : ''
  }, [disabled, readonly, useNativeScroll, containerEl])

  // 初始化滚动位置到中间副本
  useInfiniteLoopScrollInit({
    middleCopyInfo,
    direction,
    snapToPage,
    scrollTopRef,
    scrollLeftRef,
    setScrollTop,
    setScrollLeft,
    onScroll: handleScroll,
  })

  // 可见范围上报 / 列表身份变化回中 / 容器尺寸变化跳中
  useInfiniteLoopScrollWatchers({
    items,
    direction,
    middleCopyInfo,
    containerHeight,
    containerWidth,
    scrollTopRef,
    scrollLeftRef,
    loopItems,
    visibleRange,
    visibleItems,
    setScrollTop,
    setScrollLeft,
    checkAndJumpToMiddle,
    onScroll: handleScroll,
    onVisibleChange,
    onItemsScrollReset: () => setPagedPage(0),
  })

  // 手势模式：非 passive 监听滚轮/触摸（需要 preventDefault）
  const handleWheelEventRef = useRef(handleWheelEvent)
  const dragRef = useRef(drag)
  handleWheelEventRef.current = handleWheelEvent
  dragRef.current = drag

  useEffect(() => {
    if (useNativeScroll) return
    const el = gestureRootRef.current
    if (!el) return

    const onWheel = (event: WheelEvent) => handleWheelEventRef.current(event)
    const onTouchStart = (event: TouchEvent) => {
      pressedIndexHandlerRef.current(event)
      dragRef.current.handleTouchStart(event)
    }
    const onTouchMove = (event: TouchEvent) => dragRef.current.handleTouchMove(event)
    const onTouchEnd = (event: TouchEvent) => dragRef.current.handleTouchEnd(event)
    const onMouseDown = (event: MouseEvent) => dragRef.current.handleMouseDown(event)
    const onMouseMove = (event: MouseEvent) => dragRef.current.handleMouseMove(event)
    const onMouseUp = () => dragRef.current.handleMouseUp()
    const onMouseLeave = () => dragRef.current.handleMouseLeave()

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchstart', onTouchStart, { capture: true, passive: false })
    el.addEventListener('touchmove', onTouchMove, { capture: true, passive: false })
    el.addEventListener('touchend', onTouchEnd, { capture: true })
    el.addEventListener('touchcancel', onTouchEnd, { capture: true })
    el.addEventListener('mousedown', onMouseDown)
    el.addEventListener('mousemove', onMouseMove)
    el.addEventListener('mouseup', onMouseUp)
    el.addEventListener('mouseleave', onMouseLeave)

    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchstart', onTouchStart, true)
      el.removeEventListener('touchmove', onTouchMove, true)
      el.removeEventListener('touchend', onTouchEnd, true)
      el.removeEventListener('touchcancel', onTouchEnd, true)
      el.removeEventListener('mousedown', onMouseDown)
      el.removeEventListener('mousemove', onMouseMove)
      el.removeEventListener('mouseup', onMouseUp)
      el.removeEventListener('mouseleave', onMouseLeave)
    }
  }, [useNativeScroll])

  const rootClass = [
    infiniteLoopScrollBase.root,
    disabled
      ? infiniteLoopScrollBase.rootDisabled
      : readonly
        ? infiniteLoopScrollBase.rootReadonly
        : infiniteLoopScrollBase.rootNormal,
    className,
  ]
    .filter(Boolean)
    .join(' ')

  const getItemStyle = (item: {
    top: number
    left: number
    height: number
    width: number
  }): CSSProperties =>
    calculateItemStyle(item, direction) as unknown as CSSProperties

  const renderItem = (item: LoopItem & {
    top: number
    left: number
    height: number
    width: number
  }) => (
    <div
      key={item.key}
      data-loop-index={item.index}
      className={infiniteLoopScrollBase.item}
      style={getItemStyle(item)}
    >
      {children?.({
        item: item.data,
        index: item.originalIndex,
        disabled,
        readonly,
      })}
    </div>
  )

  return (
    <div className={rootClass} {...rest}>
      {useNativeScroll ? (
        <CwDiv
          ref={cwDivRef}
          className="h-full w-full"
          viewportClass="[overflow-anchor:none]"
          hideScrollbar={!showScrollbar}
          persistScrollbar={showScrollbar}
          scrollbarMap={scrollbarMap}
          onScrollbarSeek={onScrollbarSeek}
          onScroll={handleNativeScroll}
        >
          <div className="relative" style={contentSizeStyle}>
            {visibleItems.map((item) => renderItem(item))}
          </div>
        </CwDiv>
      ) : (
        <div
          ref={gestureRootRef}
          className={[infiniteLoopScrollBase.rootSnap, 'h-full w-full']
            .filter(Boolean)
            .join(' ')}
        >
          <div className={infiniteLoopScrollBase.container}>
            <div
              ref={contentRef}
              className={infiniteLoopScrollBase.content}
              style={{
                height: direction === 'horizontal' ? '100%' : `${paddedHeight}px`,
                width: direction === 'vertical' ? '100%' : `${paddedWidth}px`,
                transform: contentTransform,
              }}
            >
              {renderedItems.map((item) => renderItem(item))}
            </div>
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className={infiniteLoopScrollBase.empty}>
          {emptySlot ?? (
            <div className={infiniteLoopScrollBase.emptyContent}>
              <span className={infiniteLoopScrollBase.emptyText}>{texts.empty}</span>
            </div>
          )}
        </div>
      ) : null}
    </div>
  )
})

export default CwInfiniteLoopScroll
