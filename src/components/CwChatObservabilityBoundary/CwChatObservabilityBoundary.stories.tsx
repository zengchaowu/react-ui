import type { Meta, StoryObj } from '@storybook/react'
import CwChatObservabilityBoundary from './CwChatObservabilityBoundary'

const meta: Meta<typeof CwChatObservabilityBoundary> = {
  title: '1. Components/Chat/CwChatObservabilityBoundary',
  component: CwChatObservabilityBoundary,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '错误边界：子节点渲染抛错时上报并展示兜底面板（标题 / 说明 / 重新加载），正常时原样渲染 children。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    children: { control: false },
  },
  args: {
    children: (
      <div className="rounded-lg bg-[var(--bg-color-container)] p-4 text-sm text-[var(--text-color-primary)]">
        正常渲染的业务内容
      </div>
    ),
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}