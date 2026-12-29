import type { AppTheme } from '@zengchaowu/shared/functions/dom/appTheme'
import { createMermaidDiagramRenderer } from '@zengchaowu/shared/functions/markdown/createMermaidDiagramRenderer'

const renderMermaid = createMermaidDiagramRenderer({
  idPrefix: 'chat-md-mermaid',
  loadMermaid: async () => {
    const module = await import('@zengchaowu/ui-shared-chart/mermaid')
    return module.default
  },
})

/** 将 Mermaid 源码渲染为 SVG 字符串 */
export function renderMermaidSvg(code: string, theme: AppTheme): Promise<string> {
  return renderMermaid(code, { theme })
}
