import type { Meta, StoryObj } from '@storybook/react'
import type { CwMarkdownCodeBlockExtension } from '../CwMarkdown/types'
import CwMarkdown from '../CwMarkdown/CwMarkdown'
import CwChatMarkdownMermaidBlock from './CwChatMarkdownMermaidBlock'

/**
 * 该组件依赖 `CwMarkdown` 的上下文（代码块框架通过 context 读取样式与复制/预览能力），
 * 因此 story 按真实用法把它注册为 `codeBlockExtensions` 渲染，而不是单独挂载。
 */
const mermaidExtension: CwMarkdownCodeBlockExtension = {
  match: (language) => (language ?? '').toLowerCase() === 'mermaid',
  component: CwChatMarkdownMermaidBlock,
}

const content = [
  '```mermaid',
  'flowchart LR',
  '  A[消息] --> B{类型}',
  '  B -->|文本| C[气泡]',
  '  B -->|文件| D[附件卡片]',
  '```',
].join('\n')

const meta: Meta<typeof CwChatMarkdownMermaidBlock> = {
  title: '1. Components/Chat/CwChatMarkdownMermaidBlock',
  component: CwChatMarkdownMermaidBlock,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Markdown 中的 mermaid 代码块渲染：由 `CwMarkdown` 通过 `codeBlockExtensions` 匹配 `language="mermaid"` 后调用，内部按需加载 `@zengchaowu/ui-shared-chart` 的 mermaid 并渲染 SVG，失败时回退代码块。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    block: { control: false },
  },
  args: {
    block: { type: 'codeBlock', language: 'mermaid', code: content },
  },
  render: () => (
    <div className="w-[36rem] rounded-xl bg-[var(--bg-color-container)] p-4">
      <CwMarkdown content={content} codeBlockExtensions={[mermaidExtension]} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Flowchart: Story = {}