import { useEffect, useRef } from 'react'
import type { Editor } from '@zengchaowu/ui-shared-rich-text/core'
import { Plugin, PluginKey } from '@zengchaowu/ui-shared-rich-text/pm-state'
import { Decoration, DecorationSet } from '@zengchaowu/ui-shared-rich-text/pm-view'
import type { BsDocumentAiFlash } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/types'
import {
  findWorkAiFlashRanges,
  resolveWorkAiFlashTargetLines,
} from '@zengchaowu/shared/functions/work/ai/workAiFlashTargets'

const flashKey = new PluginKey<DecorationSet>('cwDocumentAiFlash')

/** 由深到浅的闪烁底色，变量取品牌色，避免写死色值 */
const FLASH_STYLES = [22, 15, 8, 0].map(
  (alpha) =>
    `background-color: color-mix(in srgb, var(--brand-color-6) ${alpha}%, transparent);` +
    'border-radius: 3px;' +
    (alpha > 0
      ? 'box-shadow: 0 0 0 1px color-mix(in srgb, var(--brand-color-6) 12%, transparent);'
      : ''),
)
const FLASH_STEP_MS = 260
/** 协同更新可能比聊天改动事件晚到，定位不到时短暂重试 */
const LOCATE_RETRY_MS = 400
const LOCATE_MAX_ATTEMPTS = 4

function createFlashPlugin() {
  return new Plugin<DecorationSet>({
    key: flashKey,
    state: {
      init: () => DecorationSet.empty,
      apply(tr, value) {
        const next = tr.getMeta(flashKey) as DecorationSet | null | undefined
        if (next !== undefined) return next ?? DecorationSet.empty
        return value.map(tr.mapping, tr.doc)
      },
    },
    props: {
      decorations(state) {
        return flashKey.getState(state)
      },
    },
  })
}

/** 取每个文本块的内容与起始位置，用来把行文本偏移换算成文档位置 */
function collectBlocks(editor: Editor) {
  const texts: string[] = []
  const starts: number[] = []
  editor.state.doc.descendants((node, pos) => {
    if (node.isTextblock) {
      texts.push(node.textContent)
      starts.push(pos + 1)
      return false
    }
    return true
  })
  return { texts, starts }
}

/** 把改动行定位成文档范围；正文还没收到这次改动时返回空数组 */
function locateRanges(editor: Editor, targets: readonly string[]) {
  const { texts, starts } = collectBlocks(editor)
  const size = editor.state.doc.content.size
  return findWorkAiFlashRanges(texts, targets)
    .map(({ block, from, to }) => {
      const base = starts[block]
      if (base === undefined) return null
      return { from: Math.min(base + from, size), to: Math.min(base + to, size) }
    })
    .filter((range): range is { from: number; to: number } => range !== null && range.to > range.from)
}

function applyDecorations(
  editor: Editor,
  ranges: Array<{ from: number; to: number }>,
  style: string,
) {
  if (editor.isDestroyed) return
  const decorations = style
    ? ranges.map(({ from, to }) =>
        Decoration.inline(from, to, { class: 'cw-doc-ai-flash', style }),
      )
    : []
  editor.view.dispatch(
    editor.state.tr.setMeta(flashKey, DecorationSet.create(editor.state.doc, decorations)),
  )
}

function scrollToFirst(editor: Editor, from: number) {
  try {
    const domAtPos = editor.view.domAtPos(from)
    const node = domAtPos.node
    const element = node.nodeType === 1 ? (node as HTMLElement) : node.parentElement
    element?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  } catch {
    // 位置已失效时忽略滚动，不影响高亮
  }
}

/**
 * AI 改动闪烁：编辑器就绪后注册只负责装饰的 ProseMirror 插件，
 * 收到新的改动记录时把新增行定位成装饰，按几档底色渐隐后自动清除（不改内容、不进协同）。
 */
export function useDocumentAiFlash(
  editor: Editor | null,
  change: BsDocumentAiFlash | undefined,
  enabled: boolean,
) {
  const registered = useRef<WeakSet<Editor>>(new WeakSet())
  const timers = useRef<number[]>([])
  const lastToken = useRef<string | null>(null)
  const editorRef = useRef(editor)
  editorRef.current = editor

  const clearTimers = () => {
    for (const timer of timers.current) window.clearTimeout(timer)
    timers.current = []
  }

  useEffect(() => {
    if (!editor || editor.isDestroyed || registered.current.has(editor)) return
    editor.registerPlugin(createFlashPlugin())
    registered.current.add(editor)
  }, [editor])

  useEffect(() => {
    if (!enabled || !editor || !change || change.token === lastToken.current) return
    lastToken.current = change.token
    clearTimers()

    const targets = resolveWorkAiFlashTargetLines(change.before, change.after)
    if (!targets.length) return

    const attempt = (index: number) => {
      const current = editorRef.current
      if (!current || current.isDestroyed) return
      const ranges = locateRanges(current, targets)
      if (!ranges.length) {
        if (index + 1 < LOCATE_MAX_ATTEMPTS) {
          timers.current.push(window.setTimeout(() => attempt(index + 1), LOCATE_RETRY_MS))
        }
        return
      }
      applyDecorations(current, ranges, FLASH_STYLES[0])
      scrollToFirst(current, ranges[0].from)
      for (let step = 1; step < FLASH_STYLES.length; step += 1) {
        timers.current.push(
          window.setTimeout(() => {
            const target = editorRef.current
            if (target && !target.isDestroyed) {
              applyDecorations(target, ranges, FLASH_STYLES[step])
            }
          }, FLASH_STEP_MS * step),
        )
      }
    }
    attempt(0)
    return clearTimers
  }, [editor, change, enabled])

  useEffect(() => () => clearTimers(), [])
}
