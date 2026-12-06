import { useCallback, useEffect, useRef } from 'react'
import type { RefObject, UIEvent as ReactUIEvent } from 'react'

export interface UseExternalRowScrollSyncOptions {
  externalRowRef: RefObject<HTMLElement | null>
  bodyElRef: RefObject<HTMLElement | null>
  scrollLeft: number
}

/**
 * 外部行横向滚动与表体 scrollLeft 双向同步。
 * 表头与表体同处一个滚动容器，不需要在此同步表头。
 *
 * 同步路径里不读 DOM 位置（`el.scrollLeft` 读一次就可能触发强制回流），
 * 改为记住「最近一次写进去的位置」，用数值比较识别自己写出来的滚动事件。
 */
export function useExternalRowScrollSync(options: UseExternalRowScrollSyncOptions) {
  const { externalRowRef, bodyElRef, scrollLeft } = options

  /** 最近一次写入外部行的位置（-1 表示没有写过） */
  const appliedLeftRef = useRef(-1)

  const isSelfApplied = useCallback((left: number) => {
    const applied = appliedLeftRef.current
    return applied >= 0 && Math.abs(left - applied) <= 1
  }, [])

  const handleExternalRowScroll = useCallback(
    (event: ReactUIEvent<HTMLDivElement>) => {
      const left = event.currentTarget.scrollLeft
      // 自己写进去触发的滚动：不回写表体，避免两者互相追
      if (isSelfApplied(left)) return
      appliedLeftRef.current = left
      const body = bodyElRef.current
      if (body) body.scrollLeft = left
    },
    [bodyElRef, isSelfApplied],
  )

  useEffect(() => {
    const el = externalRowRef.current
    if (!el || isSelfApplied(scrollLeft)) return
    appliedLeftRef.current = scrollLeft
    el.scrollLeft = scrollLeft
  }, [externalRowRef, isSelfApplied, scrollLeft])

  return { handleExternalRowScroll }
}