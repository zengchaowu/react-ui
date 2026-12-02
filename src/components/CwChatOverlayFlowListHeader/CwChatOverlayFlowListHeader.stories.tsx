import type { Meta, StoryObj } from '@storybook/react'
import CwChatOverlayFlowListHeader from './CwChatOverlayFlowListHeader'

const meta: Meta<typeof CwChatOverlayFlowListHeader> = {
  title: '1. Components/Chat/CwChatOverlayFlowListHeader',
  component: CwChatOverlayFlowListHeader,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component: '浮层流程的列表头：标题 + 关闭按钮，供钱包 / 转发等 overlay 栈复用。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    title: { control: { type: 'text' } },
    onClose: { control: false },
  },
  args: {
    title: '选择领取人',
    onClose: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}