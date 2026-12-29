import type { Meta, StoryObj } from '@storybook/react'
import type { CwMarkdownCodeBlockExtension } from '../CwMarkdown/types'
import CwMarkdown from '../CwMarkdown/CwMarkdown'
import CwChatMarkdownKlineBlock from './CwChatMarkdownKlineBlock'

/**
 * 该组件依赖 `CwMarkdown` 的上下文（代码块框架通过 context 读取样式与复制能力），
 * 因此 story 按真实用法把它注册为 `codeBlockExtensions` 渲染，而不是单独挂载。
 */
const klineExtension: CwMarkdownCodeBlockExtension = {
  match: (language) => (language ?? '').toLowerCase() === 'kline',
  component: CwChatMarkdownKlineBlock,
}

const sampleKlineCode = [
  'title: Kline sample',
  'date,open,close,high,low',
  '2024-01-02,10.00,10.50,10.80,9.90',
  '2024-01-03,10.50,10.20,10.60,10.10',
  '2024-01-04,10.20,10.85,10.90,10.15',
  '2024-01-05,10.85,11.20,11.30,10.80',
  '2024-01-08,11.20,10.95,11.25,10.85',
].join('\n')

const content = ['```kline', sampleKlineCode, '```'].join('\n')

const meta: Meta<typeof CwChatMarkdownKlineBlock> = {
  title: '1. Components/Chat/CwChatMarkdownKlineBlock',
  component: CwChatMarkdownKlineBlock,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Markdown 中的 kline 代码块渲染：由 `CwMarkdown` 通过 `codeBlockExtensions` 匹配 `language="kline"` 后调用，内部用 SVG 绘制蜡烛图（涨红跌绿），悬停展示单根 OHLC，解析失败时回退代码块。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    block: { control: false },
  },
  args: {
    block: { type: 'codeBlock', language: 'kline', code: sampleKlineCode },
  },
  render: () => (
    <div className="w-[36rem] rounded-xl bg-[var(--bg-color-container)] p-4">
      <CwMarkdown content={content} codeBlockExtensions={[klineExtension]} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Candlestick: Story = {}
