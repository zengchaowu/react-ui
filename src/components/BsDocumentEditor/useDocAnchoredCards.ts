/**
 * 侧栏卡片按正文锚点纵向对齐（评论卡片 / AI 建议卡片共用，React 端）。
 *
 * 两段测量都由组件提供：锚点来自编辑器的测量结果，卡片高度来自 DOM；
 * 间距计算在 ui-shared 的 `layoutDocAnchoredCards`，这里只负责排序、测量与重排时机。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { layoutDocAnchoredCards } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docAnchoredCardLayout'

/** 使用锚点对齐的入参 */
export interface UseDocAnchoredCardsInput<T> {
  /** 卡片列表（给出的顺序作为同锚点时的兜底顺序） */
  items: readonly T[]
  /** 取卡片 id：锚点映射与占位映射共用 */
  getId: (item: T) => string
  /** 卡片 id → 锚点视口纵坐标 */
  anchors?: Record<string, number>
}

/**
 * 让侧栏卡片跟随正文锚点。
 *
 * @param input 卡片列表、id 读取与锚点
 * @returns 列表容器 ref、按锚点排序后的卡片、每张卡片前的占位与卡片 ref 绑定
 */
export function useDocAnchoredCards<T>(input: UseDocAnchoredCardsInput<T>) {
  const { items, anchors } = input
  /** 列表容器：把锚点换算到它的内容坐标 */
  const listRef = useRef<HTMLDivElement | null>(null)
  /** 卡片前面插入的占位高度（卡片 id → px） */
  const [cardSpacers, setCardSpacers] = useState<Record<string, number>>({})
  /** 已渲染的卡片：测量高度、观察尺寸变化 */
  const cardEls = useRef(new Map<string, HTMLElement>())
  const observerRef = useRef<ResizeObserver | null>(null)
  /** 最新一次重排：ResizeObserver 回调只转发，避免每次锚点变化都重建观察者 */
  const relayoutRef = useRef<() => void>(() => {})

  /** id 读取函数由调用方内联传入，用 ref 固定，避免每次都重排 */
  const getIdRef = useRef(input.getId)
  getIdRef.current = input.getId

  /** 正文里靠上的卡片排在前面，位置才会跟正文顺序一致 */
  const orderedItems = useMemo(() => {
    const map = anchors ?? {}
    const getId = getIdRef.current
    return [...items].sort((a, b) => {
      const left = map[getId(a)]
      const right = map[getId(b)]
      if (left == null && right == null) return 0
      if (left == null) return 1
      if (right == null) return -1
      return left - right
    })
  }, [anchors, items])

  /** 重算占位：锚点视口坐标 → 列表内容坐标，超出可视范围的贴边，重叠的顺次下推 */
  const relayout = useCallback(() => {
    const list = listRef.current
    if (!list || !anchors) {
      setCardSpacers((previous) => (Object.keys(previous).length ? {} : previous))
      return
    }
    const getId = getIdRef.current
    const listRect = list.getBoundingClientRect()
    const cards = orderedItems.flatMap((item) => {
      const id = getId(item)
      const anchor = anchors[id]
      const el = cardEls.current.get(id)
      if (anchor == null || !el) return []
      const height = el.getBoundingClientRect().height
      const maxTop = Math.max(0, list.clientHeight - height)
      return [{ id, anchorTop: Math.min(Math.max(0, anchor - listRect.top), maxTop), height }]
    })
    setCardSpacers(layoutDocAnchoredCards({ cards }))
  }, [anchors, orderedItems])

  // 卡片顺序或锚点变化后重排（锚点由编辑器在滚动 / 尺寸变化时重新测量后下发）
  useEffect(() => {
    relayoutRef.current = relayout
    relayout()
  }, [relayout])

  useEffect(
    () => () => {
      observerRef.current?.disconnect()
      observerRef.current = null
      cardEls.current.clear()
    },
    [],
  )

  const setCardRef = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      const previous = cardEls.current.get(id)
      if (previous && previous !== el) {
        observerRef.current?.unobserve(previous)
        cardEls.current.delete(id)
      }
      if (!el) return
      cardEls.current.set(id, el)
      if (typeof ResizeObserver === 'undefined') return
      if (!observerRef.current) {
        observerRef.current = new ResizeObserver(() => relayoutRef.current())
      }
      observerRef.current.observe(el)
    },
    [],
  )

  return { listRef, orderedItems, cardSpacers, setCardRef }
}
