/**
 * 文档大纲（React 绑定）：标题清单、展开状态、滚动高亮与点击跳转。
 *
 * 纯逻辑（提取标题、判定激活项）在 `@zengchaowu/shared` 的 `docOutline`，
 * 这里只负责 DOM 测量、滚动容器调度与 React 状态。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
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
import { findDocBlockElement } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomMapping'
import { scrollDocBlockIntoView } from '@zengchaowu/ui-shared/components/BsDocumentEditor/dom/docDomScroll'

/** 阅读线阈值：标题顶部滚到视口上方这个距离内即视为「当前所在章节」 */
const OUTLINE_ACTIVE_THRESHOLD = 96

/** 大纲依赖 */
export interface DocEditorOutlineOptions {
  bodyRef: RefObject<HTMLElement | null>
  scrollRef: RefObject<HTMLElement | null>
  doc: DocDocument
}

/** 文档大纲：默认折叠，只显示浮动图标按钮 */
export function useDocEditorOutline(options: DocEditorOutlineOptions) {
  const { bodyRef, scrollRef, doc } = options
  /** 大纲面板展开状态；默认折叠 */
  const [open, setOpen] = useState(false)
  const [activeId, setActiveId] = useState<string | null>(null)
  const items = useMemo(() => extractDocOutline(doc), [doc])
  const frameRef = useRef<number | null>(null)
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
    const offsets: DocOutlineOffset[] = items.map((item) => {
      const element = findDocBlockElement(body, item.path)
      return {
        id: item.id,
        top: element ? element.getBoundingClientRect().top - viewportTop : Number.POSITIVE_INFINITY,
      }
    })
    setActiveId(pickDocOutlineActiveId(offsets, OUTLINE_ACTIVE_THRESHOLD))
  }, [bodyRef, items, scrollRef])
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
      if (!scrollDocBlockIntoView(bodyRef.current, scrollRef.current, item.path)) return
      if (frameRef.current != null) {
        window.cancelAnimationFrame(frameRef.current)
        frameRef.current = null
      }
      setActiveId(item.id)
      scrollLockRef.current?.lock()
    },
    [bodyRef, scrollRef],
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
