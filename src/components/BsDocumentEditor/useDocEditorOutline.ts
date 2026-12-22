/**
 * 文档大纲（React 绑定）：标题清单、展开状态、滚动高亮与点击跳转。
 *
 * 纯逻辑（提取标题、判定激活项）在 `@zengchaowu/shared` 的 `docOutline`，
 * 这里只负责 DOM 测量、滚动容器调度与 React 状态。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { DocDocument } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  createDocOutlineScrollLock,
  extractDocOutline,
  pickDocOutlineActiveId,
  type DocOutlineItem,
  type DocOutlineOffset,
  type DocOutlineScrollLock,
} from '@zengchaowu/shared/functions/editor/doc/docOutline'
import { scrollDocBlockIntoView } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomScroll'

/** 阅读线阈值：标题顶部滚到视口上方这个距离内即视为「当前所在章节」 */
const OUTLINE_ACTIVE_THRESHOLD = 96

/** 大纲依赖 */
export interface DocEditorOutlineOptions {
  bodyRef: RefObject<HTMLElement | null>
  scrollRef: RefObject<HTMLElement | null>
  doc: DocDocument
  /**
   * 标题块顶部到视口顶部的距离。
   *
   * 正文做了顶层块窗口化后，窗口外的标题没有 DOM，
   * 由调用方按虚拟高度还原位置；不传时退回真实元素测量。
   */
  blockTop?: (path: readonly number[]) => number | null
  /** 把标题块滚到视口顶部：未挂载的块由调用方按虚拟高度换算 */
  scrollToBlock?: (path: readonly number[]) => boolean
}

/** 文档大纲：默认折叠，只显示浮动图标按钮 */
const OUTLINE_REFRESH_DELAY = 120

export function useDocEditorOutline(options: DocEditorOutlineOptions) {
  const { bodyRef, scrollRef, doc, blockTop, scrollToBlock } = options
  /** 大纲面板展开状态；默认折叠 */
  const [open, setOpen] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [items, setItems] = useState<DocOutlineItem[]>(() => extractDocOutline(doc))
  const refreshTimerRef = useRef<number | null>(null)
  const frameRef = useRef<number | null>(null)
  /** 连续键入时合并大纲提取：停顿后再扫描全文 */
  useEffect(() => {
    if (refreshTimerRef.current != null) window.clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = window.setTimeout(() => {
      refreshTimerRef.current = null
      setItems(extractDocOutline(doc))
    }, OUTLINE_REFRESH_DELAY)
    return () => {
      if (refreshTimerRef.current != null) {
        window.clearTimeout(refreshTimerRef.current)
        refreshTimerRef.current = null
      }
    }
  }, [doc])
  const syncActiveRef = useRef<() => void>(() => {})
  const scrollLockRef = useRef<DocOutlineScrollLock | null>(null)
  if (!scrollLockRef.current) {
    scrollLockRef.current = createDocOutlineScrollLock({
      setTimeout: (handler, timeout) => window.setTimeout(handler, timeout),
      clearTimeout: (handle) => window.clearTimeout(handle as number),
      onSettled: () => syncActiveRef.current(),
    })
  }

  const syncActiveNow = useCallback(() => {
    if (scrollLockRef.current?.isLocked()) return
    const body = bodyRef.current
    const viewport = scrollRef.current
    if (!body || !viewport || !items.length) {
      setActiveId(null)
      return
    }
    const viewportTop = viewport.getBoundingClientRect().top
    // 一次扫描拿到所有已挂载块：每个标题各做一次 querySelector 在大文档里是重复的 DOM 遍历
    const mounted = new Map<string, HTMLElement>()
    body.querySelectorAll<HTMLElement>('[data-doc-path]').forEach((element) => {
      const key = element.dataset.docPath
      if (key) mounted.set(key, element)
    })
    const offsets: DocOutlineOffset[] = items.map((item) => {
      const element = mounted.get(item.path.join('.'))
      if (element) return { id: item.id, top: element.getBoundingClientRect().top - viewportTop }
      const virtualTop = blockTop?.(item.path)
      return { id: item.id, top: virtualTop ?? Number.POSITIVE_INFINITY }
    })
    setActiveId(pickDocOutlineActiveId(offsets, OUTLINE_ACTIVE_THRESHOLD))
  }, [blockTop, bodyRef, items, scrollRef])
  syncActiveRef.current = syncActiveNow

  /** 滚动时按帧合并测量：一帧内多次 scroll 只算一次 DOM 位置 */
  const scheduleSyncActive = useCallback(() => {
    // 点击大纲后的平滑滚动期间忽略滚动位置计算，每次滚动事件给锁定续期
    if (scrollLockRef.current?.isLocked()) {
      scrollLockRef.current.keep()
      return
    }
    if (frameRef.current != null) return
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null
      syncActiveNow()
    })
  }, [syncActiveNow])

  /** 点击大纲条目：把对应标题块滚到视口顶部附近（不抢选区） */
  const jumpTo = useCallback(
    (item: DocOutlineItem) => {
      const scrolled = scrollToBlock?.(item.path)
        ?? scrollDocBlockIntoView(bodyRef.current, scrollRef.current, item.path)
      if (!scrolled) return
      if (frameRef.current != null) {
        window.cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
      setActiveId(item.id)
      scrollLockRef.current?.lock()
    },
    [bodyRef, scrollRef, scrollToBlock],
  )

  /** 标题清单变化后重算当前章节；大纲为空时收起面板 */
  useEffect(() => {
    if (!items.length) setOpen(false)
    scheduleSyncActive()
  }, [items, scheduleSyncActive])

  useEffect(() => {
    if (!open) return
    const frame = window.requestAnimationFrame(syncActiveNow)
    return () => window.cancelAnimationFrame(frame)
  }, [open, syncActiveNow])

  useEffect(
    () => () => {
      if (frameRef.current != null) window.cancelAnimationFrame(frameRef.current)
      scrollLockRef.current?.dispose()
    },
    [],
  )

  return {
    items,
    open,
    setOpen,
    activeId,
    syncActive: scheduleSyncActive,
    jumpTo,
  }
}
