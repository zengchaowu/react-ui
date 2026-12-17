/**
 * 文本块行内内容的渲染模型。
 *
 * 把 `content` 拆成「带起始偏移的渲染项」：相邻同格式文字合并成一个片段，
 * atom（图片 / 表格 / 硬换行）单独成项。起始偏移与文档模型的行内偏移一致，
 * DOM 选区 ↔ 文档点的换算直接复用它。
 */
import { docInlineNodeLength, isDocInlineAtom, marksKey } from '@zengchaowu/shared/functions/editor/doc/docTree'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'

/** 一段可渲染的行内内容 */
export interface DocInlineItem {
  kind: 'text' | 'atom'
  /** 文字片段合并后的节点；atom 为自身 */
  node: DocNode
  /** 在文本块里的起始字符偏移 */
  start: number
  /** 占用字符数：文字按字数，atom 固定 1 */
  length: number
  /** 该节点在块 content 里的下标（atom 更新属性时拼路径用） */
  index: number
  /** 渲染用的稳定 key */
  key: string
}

/** 把行内内容拆成渲染项 */
export function buildDocInlineItems(content: readonly DocNode[] | undefined): DocInlineItem[] {
  const items: DocInlineItem[] = []
  let offset = 0
  ;(content ?? []).forEach((node, index) => {
    if (node.type === 'text' && !node.text) return
    const length = docInlineNodeLength(node)
    if (isDocInlineAtom(node)) {
      items.push({ kind: 'atom', node, start: offset, length, index, key: `atom-${offset}` })
      offset += length
      return
    }
    const last = items[items.length - 1]
    if (last && last.kind === 'text' && marksKey(last.node.marks) === marksKey(node.marks)) {
      last.node = { ...last.node, text: `${last.node.text ?? ''}${node.text ?? ''}` }
      last.length += length
      offset += length
      return
    }
    items.push({ kind: 'text', node, start: offset, length, index, key: `text-${offset}` })
    offset += length
  })
  return items
}

/** 代码块里的一段高亮文本 */
export interface DocCodeSegment {
  text: string
  className: string
  start: number
}

/**
 * 按语法高亮区间把代码切成片段。
 *
 * 区间来自宿主注入的高亮函数，边界可能重叠或越界，这里统一裁剪到文本范围内。
 */
export function buildDocCodeSegments(
  text: string,
  ranges: readonly { from: number; to: number; className: string }[],
): DocCodeSegment[] {
  if (!text) return []
  const points = new Set<number>([0, text.length])
  for (const range of ranges) {
    const from = Math.min(Math.max(range.from, 0), text.length)
    const to = Math.min(Math.max(range.to, 0), text.length)
    if (from < to) {
      points.add(from)
      points.add(to)
    }
  }
  const sorted = Array.from(points).sort((a, b) => a - b)
  const segments: DocCodeSegment[] = []
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const start = sorted[index]!
    const end = sorted[index + 1]!
    const covering = ranges.find((range) => range.from <= start && range.to >= end)
    segments.push({
      text: text.slice(start, end),
      className: covering?.className ? `hljs ${covering.className}` : 'hljs',
      start,
    })
  }
  return segments
}
