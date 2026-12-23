/**
 * 正文叠加层（React 绑定）：远端协作者光标与 AI 改动提示。
 *
 * 两者都不参与编辑，只是叠在正文上的正交视觉；换算逻辑在 ui-shared，
 * 这里负责测量时机（状态变化 / 视口变化）与闪烁定时器。
 */
import { useEffect, useState } from 'react'
import type { DocEditorState } from '@zengchaowu/shared/functions/editor/doc/docEditorState'
import type {
  BsDocumentAiFlash,
  BsDocumentRemoteCursor,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/types'
import {
  measureDocRemoteCursors,
  type DocRemoteCursorRender,
} from '@zengchaowu/ui-shared/components/BsDocumentEditor/presence/docRemoteCursors'

/** AI 改动提示的闪烁时长 */
const AI_FLASH_DURATION = 1600

/** 叠加层依赖 */
export interface DocEditorOverlayOptions {
  bodyRef: { current: HTMLElement | null }
  /** 光标叠加层：`absolute inset-0` 的独立图层，测量以它的矩形为基准 */
  layerRef: { current: HTMLElement | null }
  state: DocEditorState
  readonly: boolean
  cursors: BsDocumentRemoteCursor[] | undefined
  aiFlash: BsDocumentAiFlash | undefined
  /** 是否启用（单元格内嵌编辑器既没有协作者光标，也不需要 AI 闪烁提示） */
  enabled?: boolean
}

/** 位置与选区都没变时复用上一次的数组，避免每次编辑都重建叠加层 */
function sameCursorRects(current: DocRemoteCursorRender[], next: DocRemoteCursorRender[]): boolean {
  if (current.length !== next.length) return false
  return JSON.stringify(
    current.map((item) => [item.bar, item.selections, item.overlays]),
  ) === JSON.stringify(next.map((item) => [item.bar, item.selections, item.overlays]))
}

/** 远端光标与 AI 改动提示 */
export function useDocEditorOverlay(options: DocEditorOverlayOptions) {
  const { bodyRef, layerRef, state, readonly, cursors, aiFlash, enabled = true } = options
  const [cursorRects, setCursorRects] = useState<DocRemoteCursorRender[]>([])
  const [aiFlashing, setAiFlashing] = useState(false)
  /** 视口尺寸版本号：远端竖线按 DOM 矩形量出来，resize 后必须重量 */
  const [resizeEpoch, setResizeEpoch] = useState(0)

  useEffect(() => {
    const onResize = () => setResizeEpoch((value) => value + 1)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  useEffect(() => {
    if (!enabled) return
    const next = measureDocRemoteCursors({
      root: bodyRef.current,
      layer: layerRef.current,
      cursors: cursors ?? [],
      doc: state.doc,
    })
    setCursorRects((current) => (sameCursorRects(current, next) ? current : next))
  }, [bodyRef, cursors, enabled, layerRef, state, resizeEpoch])

  /** AI 改动提示：正文整体闪一下，提示「这段内容被 AI 改过」 */
  useEffect(() => {
    if (!enabled || !aiFlash || readonly) return
    // token 变了但正文没变（宿主重发同一次改动）：不闪
    if (aiFlash.before === aiFlash.after) return
    setAiFlashing(true)
    const timer = setTimeout(() => setAiFlashing(false), AI_FLASH_DURATION)
    return () => clearTimeout(timer)
  }, [aiFlash, enabled, readonly])

  return { cursorRects, aiFlashing }
}
