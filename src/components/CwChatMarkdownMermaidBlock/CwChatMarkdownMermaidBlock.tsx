import { useRef } from 'react'
import './CwChatMarkdownMermaidBlock.css'
import CwLoading from '../CwLoading/CwLoading'
import CwMarkdownCodeBlockFrame from '../CwMarkdown/blocks/CwMarkdownCodeBlockFrame'
import { useCwMarkdownContext } from '../CwMarkdown/context'
import { useMermaidDiagram } from '../../chatKit/lib/markdown/useMermaidDiagram'
import type { CwChatMarkdownMermaidBlockProps } from './types'

/**
 * Mermaid 围栏代码块：进入视口后按主题渲染 SVG，失败时回退源码。
 */
export default function CwChatMarkdownMermaidBlock({
  block,
}: CwChatMarkdownMermaidBlockProps) {
  const ctx = useCwMarkdownContext()
  const rootRef = useRef<HTMLDivElement | null>(null)

  const { svgHtml, loading, error, hasBeenInView } = useMermaidDiagram(
    block.code,
    rootRef,
  )

  return (
    <CwMarkdownCodeBlockFrame
      languageLabel="@zengchaowu/ui-shared-visual/mermaid"
      copyText={block.code}
    >
      <div
        ref={rootRef}
        className={[
          ctx.styles.codeBlockExtensionBody,
          ctx.styles.codeBlockInner,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {!hasBeenInView ? (
          <div className="min-h-[5rem]" aria-hidden="true" />
        ) : loading && !svgHtml ? (
          <div
            className="flex min-h-[5rem] items-center justify-center text-[var(--text-color-secondary)]"
            aria-busy="true"
          >
            <CwLoading type="spinner" size="small" />
          </div>
        ) : svgHtml ? (
          <div
            className="chat-md-mermaid__svg min-w-0 max-w-full overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: svgHtml }}
          />
        ) : error ? (
          <div className="min-w-0 space-y-2">
            <p className="m-0 text-xs text-[var(--text-color-secondary)]">
              {error}
            </p>
            <pre className="m-0 overflow-x-auto whitespace-pre-wrap break-words font-mono text-sm text-[var(--text-color-primary)]">
              <code>{block.code}</code>
            </pre>
          </div>
        ) : null}
      </div>
    </CwMarkdownCodeBlockFrame>
  )
}