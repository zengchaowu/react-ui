/**
 * 表格视口状态的唯一所有者（Vue 版同构）。
 *
 * 滚动位置只允许由这里写入：改内容 / 合并单元格 / 改样式 / 协同回写都是**同一张表的局部变化**，
 * 一律保留用户已经滚过的距离；只有整表替换（切工作表、导入）才复位到左上。
 */
import { useEffect, useRef } from 'react'

export interface UseEditableTableViewportOptions {
  /** 当前表体滚动容器；视口可能被换掉，必须每次现取 */
  getViewport: () => HTMLElement | null
  /** 组件根节点：用于观察视口是否被整体替换 */
  getRoot: () => HTMLElement | null
}

export function useEditableTableViewport(options: UseEditableTableViewportOptions) {
  const optionsRef = useRef(options)
  optionsRef.current = options

  /** 最近一次用户滚动位置：不每帧读 DOM，避免强制布局 */
  const lastRef = useRef({ top: 0, left: 0 })
  const pendingFrameRef = useRef(0)

  /** 表格滚动（含程序化滚动后的回调）：记录用户停留的位置 */
  function rememberScroll(top: number, left: number) {
    lastRef.current = { top, left }
  }

  /**
   * 局部变化后把滚动位置放回去。
   *
   * 内容重排会让浏览器把 scrollTop 夹到新的合法范围，视口被换掉则直接归零；
   * 两种情况都按记录的位移还原。连补两帧：行高与列宽的重排不一定落在同一帧。
   */
  function restore(frames = 2) {
    const { top, left } = lastRef.current
    if (top <= 0 && left <= 0) return
    if (pendingFrameRef.current) return
    pendingFrameRef.current = window.requestAnimationFrame(() => {
      pendingFrameRef.current = 0
      const viewport = optionsRef.current.getViewport()
      if (!viewport) return
      if (Math.abs(viewport.scrollTop - top) > 0.5) viewport.scrollTop = top
      if (Math.abs(viewport.scrollLeft - left) > 0.5) viewport.scrollLeft = left
      if (frames > 1) restore(frames - 1)
    })
  }

  /** 整表替换（切工作表 / 导入）：丢弃记录并回到左上 */
  function reset() {
    lastRef.current = { top: 0, left: 0 }
    if (pendingFrameRef.current) {
      cancelAnimationFrame(pendingFrameRef.current)
      pendingFrameRef.current = 0
    }
    const viewport = optionsRef.current.getViewport()
    if (!viewport) return
    viewport.scrollTop = 0
    viewport.scrollLeft = 0
  }

  /**
   * 观察视口被整体替换（换 key / 条件渲染）。
   *
   * 新容器 scrollTop 从 0 开始，只靠「同一容器内夹取」的还原救不回来，
   * 必须在子节点变化后的下一帧重新取容器并写入记录位置。
   */
  useEffect(() => {
    const root = optionsRef.current.getRoot()
    let observer: MutationObserver | null = null
    if (root && typeof MutationObserver !== 'undefined') {
      observer = new MutationObserver(() => restore(1))
      observer.observe(root, { childList: true, subtree: true })
    }
    return () => {
      observer?.disconnect()
      if (pendingFrameRef.current) cancelAnimationFrame(pendingFrameRef.current)
      pendingFrameRef.current = 0
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return { rememberScroll, restore, reset }
}
