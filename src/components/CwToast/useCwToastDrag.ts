import { useEffect, useRef, useState } from 'react'
import type {
  CSSProperties,
  PointerEvent as ReactPointerEvent,
  RefObject,
} from 'react'
import { cloneDomSelectionRangesInElement } from '@zengchaowu/shared/functions/dom/domSelectionInElement'
import { asSharedHTMLElement } from '@zengchaowu/shared/functions/browser/browserSharedBridges'

/** 判定为「上滑隐藏」的最小上移距离（px） */
const DISMISS_MIN_PX = 20
/** 拖动多远后完全淡出（px） */
const FADE_DISTANCE_PX = 30
/** 回弹 / 甩出动画时长（ms） */
const ANIMATION_MS = 240
/** 判定手势方向前的最小位移，避免误触（px） */
const DIRECTION_THRESHOLD_PX = 6

export interface UseCwToastDragOptions {
  /** Toast 内容盒子：手势监听绑在此元素上 */
  elRef: RefObject<HTMLElement | null>
  /** 是否可见；不可见时不响应手势 */
  isVisible: boolean
  /** 上滑超过阈值后触发，调用方据此关闭 Toast */
  onDismiss: () => void
}

export interface UseCwToastDragReturn {
  /** 拖动中的位移 / 透明度 / 过渡样式 */
  dragStyle: CSSProperties | undefined
  onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void
}

/**
 * Toast「上滑隐藏」手势：仅纵向向上拖动生效，松手时超过阈值即关闭，否则回弹。
 * 基于 Pointer Events，触摸与指针设备均可用。
 */
export function useCwToastDrag(
  options: UseCwToastDragOptions,
): UseCwToastDragReturn {
  const [dragOffset, setDragOffset] = useState(0)
  const [transitionEnabled, setTransitionEnabled] = useState(false)

  const dragOffsetRef = useRef(0)
  const pointerIdRef = useRef<number | null>(null)
  const startYRef = useRef(0)
  const decidedRef = useRef(false)
  const dragActiveRef = useRef(false)
  const animatingDismissRef = useRef(false)
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set())

  const onDismissRef = useRef(options.onDismiss)
  onDismissRef.current = options.onDismiss
  const elRef = options.elRef
  const isVisible = options.isVisible

  function updateOffset(value: number) {
    dragOffsetRef.current = value
    setDragOffset(value)
  }

  function addTimer(run: () => void, delay: number) {
    const id = setTimeout(() => {
      timersRef.current.delete(id)
      run()
    }, delay)
    timersRef.current.add(id)
  }

  function resetGesture() {
    pointerIdRef.current = null
    decidedRef.current = false
    dragActiveRef.current = false
    // 甩出动画（dismiss）进行中不能清 offset：dismiss 先把 offset 设为视口外的值，
    // 这里若同步清零会把 transform 抹掉，Toast 瞬间跳回原位（用户看到「又跑下来了」）。
    if (!animatingDismissRef.current) updateOffset(0)
  }

  function releasePointerCapture() {
    const el = elRef.current
    const pointerId = pointerIdRef.current
    if (!el || pointerId === null) return
    try {
      if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId)
    } catch {
      // 指针已释放等场景下会抛错；忽略即可
    }
  }

  /**
   * 结算手势：按当前位移决定甩出关闭或回弹，然后清理手势状态。
   * 所有「结束」路径（pointerup / pointercancel / 窗口失焦 / buttons 归零回落）都走这里。
   */
  function finishGesture() {
    releasePointerCapture()
    // 用 dragOffset > 0 判定（而不是 dragActive）：某些时序下 pointercancel 会先于 up 到达，
    // resetGesture 可能被意外触发把 dragActive 清掉，但 offset 还在；只看 dragActive 会
    // 漏掉回弹/隐藏路径，Toast 就停在半透明中间态。
    const off = dragOffsetRef.current
    if (off > 0) {
      if (off >= DISMISS_MIN_PX) dismiss()
      else snapBack()
    }
    resetGesture()
  }

  const finishGestureRef = useRef(finishGesture)
  finishGestureRef.current = finishGesture

  function snapBack() {
    setTransitionEnabled(true)
    updateOffset(0)
    addTimer(() => {
      setTransitionEnabled(false)
    }, ANIMATION_MS)
  }

  function dismiss() {
    if (animatingDismissRef.current) return
    animatingDismissRef.current = true
    setTransitionEnabled(true)
    // 甩出到视口顶部之外，任意 position 均能划出画面
    const rect = elRef.current?.getBoundingClientRect()
    updateOffset(rect ? rect.top + rect.height + 24 : window.innerHeight)
    addTimer(() => {
      onDismissRef.current()
      animatingDismissRef.current = false
      setTransitionEnabled(false)
    }, ANIMATION_MS)
  }

  // 重新显示时复位拖动状态
  useEffect(() => {
    if (!isVisible) return
    dragOffsetRef.current = 0
    setDragOffset(0)
    animatingDismissRef.current = false
    setTransitionEnabled(false)
  }, [isVisible])

  // 卸载时清理定时器
  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((id) => clearTimeout(id))
      timers.clear()
    }
  }, [])

  // 松手位置在浏览器窗口外时浏览器可能不再派发 pointerup / pointercancel：
  // 这里补一层 window 监听（含窗口失焦）兜底，按最后一次有效位移结算手势。
  useEffect(() => {
    function onWindowPointerUp(event: PointerEvent) {
      if (pointerIdRef.current === null) return
      if (pointerIdRef.current !== event.pointerId) return
      finishGestureRef.current()
    }

    function onWindowBlur() {
      if (pointerIdRef.current === null) return
      finishGestureRef.current()
    }

    window.addEventListener('pointerup', onWindowPointerUp, true)
    window.addEventListener('pointercancel', onWindowPointerUp, true)
    window.addEventListener('blur', onWindowBlur)
    return () => {
      window.removeEventListener('pointerup', onWindowPointerUp, true)
      window.removeEventListener('pointercancel', onWindowPointerUp, true)
      window.removeEventListener('blur', onWindowBlur)
    }
  }, [])

  /** 盒子内已有非折叠文本选区：用户正在选中文本（准备复制），不应接管手势 */
  function hasSelectionInBox(): boolean {
    const el = elRef.current
    if (!el) return false
    return cloneDomSelectionRangesInElement(asSharedHTMLElement(el)).length > 0
  }

  function onPointerDown(event: ReactPointerEvent<HTMLElement>) {
    if (!isVisible || animatingDismissRef.current || event.button !== 0) return
    // 已有文本选区时按下：多为拖动选区手柄扩大选择（复制文本），不启动上滑手势
    if (hasSelectionInBox()) return

    pointerIdRef.current = event.pointerId
    startYRef.current = event.clientY
    decidedRef.current = false
    dragActiveRef.current = false
    setTransitionEnabled(false)
  }

  function onPointerMove(event: ReactPointerEvent<HTMLElement>) {
    if (pointerIdRef.current !== event.pointerId) return

    // 松手位置落在浏览器窗口外时，浏览器可能不再派发 pointerup；指针回到窗口内后只会收到
    // buttons 已归零的 pointermove。此时必须按「最后一次有效位移」结算，不能拿本次 clientY
    // 重算 offset——否则上移量被算成 0，Toast 会重新显示回原位。
    if (dragActiveRef.current && event.pointerType !== 'touch' && event.buttons === 0) {
      finishGesture()
      return
    }

    const dy = event.clientY - startYRef.current
    const upDistance = dy < 0 ? -dy : 0

    if (!decidedRef.current) {
      if (Math.abs(dy) < DIRECTION_THRESHOLD_PX) return
      decidedRef.current = true
      if (upDistance <= 0 || hasSelectionInBox()) {
        // 仅向上拖动生效；向下拖动与文本选择中的拖动均不拦截
        resetGesture()
        return
      }
      dragActiveRef.current = true
      try {
        elRef.current?.setPointerCapture(event.pointerId)
      } catch {
        // 指针已释放等场景下 capture 会抛错；忽略即可，元素自身监听仍在
      }
    }

    if (!dragActiveRef.current) return
    event.preventDefault()
    updateOffset(upDistance)
  }

  function onPointerUp(event: ReactPointerEvent<HTMLElement>) {
    if (pointerIdRef.current !== event.pointerId) return
    finishGesture()
  }

  const dragStyle: CSSProperties | undefined =
    dragOffset <= 0
      ? undefined
      : {
          transform: `translate3d(0, -${dragOffset}px, 0)`,
          opacity: String(Math.max(0, 1 - dragOffset / FADE_DISTANCE_PX)),
          transition: transitionEnabled
            ? `transform ${ANIMATION_MS}ms cubic-bezier(0.33, 1, 0.68, 1), opacity ${ANIMATION_MS}ms ease-out`
            : 'none',
        }

  return {
    dragStyle,
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
  }
}
