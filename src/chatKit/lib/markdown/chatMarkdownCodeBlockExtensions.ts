import type { CwMarkdownCodeBlockExtension } from '../../../components/CwMarkdown/types'
import ChatMarkdownMermaidBlock from '../../../components/CwChatMarkdownMermaidBlock/CwChatMarkdownMermaidBlock'

function isMermaidCodeBlockLanguage(language: string | undefined): boolean {
  const lang = String(language ?? '')
    .trim()
    .toLowerCase()
  return lang === '@zengchaowu/ui-shared-visual/mermaid' || lang === 'mmd'
}

/** chat Markdown 围栏代码块扩展（Mermaid 图表） */
export const chatMarkdownCodeBlockExtensions: CwMarkdownCodeBlockExtension[] = [
  {
    match: isMermaidCodeBlockLanguage,
    component: ChatMarkdownMermaidBlock,
  },
]