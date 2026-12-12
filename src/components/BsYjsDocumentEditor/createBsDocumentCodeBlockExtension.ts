import type { Node } from '@zengchaowu/ui-shared-rich-text/core'
import { ReactNodeViewRenderer } from '@zengchaowu/ui-shared-rich-text-react'
import { extendBsDocumentCodeBlock } from '@zengchaowu/ui-shared-rich-text/BsYjsDocumentEditor/codeBlock'
import type { BsDocumentCodeHighlighter } from '@zengchaowu/ui-shared/components/BsYjsDocumentEditor/codeBlock'
import BsDocumentCodeBlockNodeView from './BsDocumentCodeBlockNodeView'

/** 由宿主注入 CodeBlock 与高亮能力，组件库只接管 NodeView 和 ProseMirror 装饰。 */
export function createBsDocumentCodeBlockExtension(deps: {
  codeBlock: Node
  highlightCode?: BsDocumentCodeHighlighter
}) {
  return extendBsDocumentCodeBlock({
    ...deps,
    nodeView: ReactNodeViewRenderer(BsDocumentCodeBlockNodeView),
  })
}
