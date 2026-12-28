import type { ImComposer } from '@zengchaowu/shared/functions/im/createImComposer'
import type { DocNode } from '@zengchaowu/shared/functions/editor/doc/docTypes'
import {
  DOC_COMPOSER_EMOJI_NODE,
  DOC_COMPOSER_FILE_NODE,
  DOC_COMPOSER_IMAGE_NODE,
  DOC_COMPOSER_MENTION_NODE,
  DOC_HARD_BREAK_NODE,
  DOC_TEXT_NODE,
} from '@zengchaowu/shared/functions/editor/doc/docTypes'
import { imComposerDocFromHtml } from '@zengchaowu/shared/functions/im/imComposerDoc'
import { normalizeImRichEditorClipboardHtml } from '@zengchaowu/shared/functions/im/imRichContentHtml'
import { hasImRichClipboardPlainMarkers } from '@zengchaowu/shared/functions/im/imRichClipboardPlain'
import {
  buildEditorContentFromImRichPlainText,
  type ImRichEditorContentNode,
} from '../functions/buildEditorContentFromImRichPlain'

/**
 * 剪贴板里是否带输入框自己的富文本标记。
 *
 * 早期这段判定在 rich-text 包里（需要 tiptap 的 schema），
 * 现在只看 wire 标记，因此可以直接用正则判断。
 */
const IM_RICH_HTML_MARKER = /data-cw-(?:mention|file|inline-image)|\bdata-emoji=/i

/** 输入框内容节点名 → 文档内核节点名 */
const EDITOR_NODE_TYPE: Record<string, string> = {
  text: DOC_TEXT_NODE,
  imMention: DOC_COMPOSER_MENTION_NODE,
  fileRef: DOC_COMPOSER_FILE_NODE,
  inlineImage: DOC_COMPOSER_IMAGE_NODE,
  emoji: DOC_COMPOSER_EMOJI_NODE,
}

/** 把「编辑器内容节点」映射成文档内核节点 */
function toDocNodes(list: ImRichEditorContentNode[]): DocNode[] {
  return list.map((item): DocNode => {
    if (item.type === 'text') return { type: DOC_TEXT_NODE, text: item.text }
    const type = EDITOR_NODE_TYPE[item.type] ?? item.type
    return { type, attrs: { ...item.attrs } }
  })
}

/**
 * wire HTML → 行内节点：每段之间补一个硬换行，粘贴多段内容仍留在当前段落里。
 *
 * @param html wire HTML
 */
function htmlToInlineNodes(html: string): DocNode[] {
  const doc = imComposerDocFromHtml(html)
  const nodes: DocNode[] = []
  doc.content.forEach((block, index) => {
    if (index > 0) nodes.push({ type: DOC_HARD_BREAK_NODE })
    nodes.push(...(block.content ?? []))
  })
  return nodes
}

/** IM 富文本剪贴板粘贴：HTML wire format 与纯文本 marker 两种来源 */
export function useImRichPaste(options: { composer: ImComposer; publicAssetBaseUrl: string }) {
  const { composer, publicAssetBaseUrl } = options

  function insert(nodes: DocNode[]) {
    if (!nodes.length) return
    composer.insertInline(nodes)
  }

  function pasteImRichFromClipboard(event: ClipboardEvent): boolean {
    const rawHtml = event.clipboardData?.getData('text/html') ?? ''
    if (rawHtml.trim()) {
      const html = normalizeImRichEditorClipboardHtml(rawHtml)
      if (IM_RICH_HTML_MARKER.test(html)) {
        event.preventDefault()
        insert(htmlToInlineNodes(html))
        return true
      }
    }
    const text = event.clipboardData?.getData('text/plain') ?? ''
    if (text && hasImRichClipboardPlainMarkers(text)) {
      const nodes = toDocNodes(buildEditorContentFromImRichPlainText(text, publicAssetBaseUrl))
      if (nodes.some((node) => node.type !== DOC_TEXT_NODE)) {
        event.preventDefault()
        insert(nodes)
        return true
      }
    }
    return false
  }

  return { pasteImRichFromClipboard }
}
