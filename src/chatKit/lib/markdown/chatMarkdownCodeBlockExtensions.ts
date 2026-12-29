import type { CwMarkdownCodeBlockExtension } from '../../../components/CwMarkdown/types'
import ChatMarkdownMermaidBlock from '../../../components/CwChatMarkdownMermaidBlock/CwChatMarkdownMermaidBlock'
import ChatMarkdownKlineBlock from '../../../components/CwChatMarkdownKlineBlock/CwChatMarkdownKlineBlock'

function normalizeLanguage(language: string | undefined): string {
  return String(language ?? '')
    .trim()
    .toLowerCase()
}

function isMermaidCodeBlockLanguage(language: string | undefined): boolean {
  const lang = normalizeLanguage(language)
  return lang === '@zengchaowu/ui-shared-visual/mermaid' || lang === 'mmd'
}

function isKlineCodeBlockLanguage(language: string | undefined): boolean {
  const lang = normalizeLanguage(language)
  return lang === 'kline' || lang === 'candlestick' || lang === 'kline-chart'
}

/** chat Markdown 围栏代码块扩展（Mermaid 图表 / K 线图） */
export const chatMarkdownCodeBlockExtensions: CwMarkdownCodeBlockExtension[] = [
  {
    match: isMermaidCodeBlockLanguage,
    component: ChatMarkdownMermaidBlock,
  },
  {
    match: isKlineCodeBlockLanguage,
    component: ChatMarkdownKlineBlock,
  },
]
