import type { AppTheme } from '@zengchaowu/shared/functions/dom/appTheme'
import type mermaidType from '@zengchaowu/ui-shared-chart/mermaid'
import { assertChatMermaidDiagramAllowed } from '@zengchaowu/shared/functions/markdown/mermaidDiagramPolicy'
import {
  mermaidSourceUsesElkLayout,
  sanitizeMermaidSource,
} from '@zengchaowu/shared/functions/markdown/mermaidSourceSanitize'

let mermaidModule: typeof mermaidType | null = null
let initTheme: AppTheme | null = null
let initUsesElk: boolean | null = null
let renderCounter = 0

async function loadMermaid(): Promise<typeof mermaidType> {
  if (!mermaidModule) {
    const mod = await import('@zengchaowu/ui-shared-chart/mermaid')
    mermaidModule = mod.default
  }
  return mermaidModule
}

function ensureMermaidInitialized(
  mermaid: typeof mermaidType,
  theme: AppTheme,
  usesElk: boolean,
): void {
  if (initTheme === theme && initUsesElk === usesElk) return

  mermaid.initialize({
    startOnLoad: false,
    theme: theme === 'dark' ? 'dark' : 'default',
    securityLevel: 'strict',
    fontFamily: 'inherit',
    flowchart: {
      htmlLabels: false,
      defaultRenderer: usesElk ? 'elk' : 'dagre-wrapper',
    },
  })

  initTheme = theme
  initUsesElk = usesElk
}

/** 将 Mermaid 源码渲染为 SVG 字符串 */
export async function renderMermaidSvg(code: string, theme: AppTheme): Promise<string> {
  const source = sanitizeMermaidSource(code)
  if (!source) return ''

  assertChatMermaidDiagramAllowed(source)

  const usesElk = mermaidSourceUsesElkLayout(source)
  const mermaid = await loadMermaid()
  ensureMermaidInitialized(mermaid, theme, usesElk)

  const id = `chat-md-mermaid-${Date.now()}-${++renderCounter}`
  const svg = await mermaid.renderAsync(id, source)
  return svg
}