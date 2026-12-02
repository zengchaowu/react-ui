import type { Meta, StoryObj } from '@storybook/react'
import BsRemoteAssistTypeSheetContent from './BsRemoteAssistTypeSheetContent'

const meta: Meta<typeof BsRemoteAssistTypeSheetContent> = {
  title: '1. Components/Chat/BsRemoteAssistTypeSheetContent',
  component: BsRemoteAssistTypeSheetContent,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '远程协助类型选择弹层内容：`self` = 请求对方协助（我看对方屏幕），`peer` = 协助对方（对方看我屏幕）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    onSelect: { control: false },
    onCancel: { control: false },
  },
  args: {
    onSelect: () => {},
    onCancel: () => {},
  },
  render: (args) => (
    <div className="w-[24rem] rounded-xl bg-[var(--bg-color-container)] p-3">
      <BsRemoteAssistTypeSheetContent {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}