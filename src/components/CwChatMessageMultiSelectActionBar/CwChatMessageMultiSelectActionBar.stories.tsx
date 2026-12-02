import type { Meta, StoryObj } from '@storybook/react'
import CwChatMessageMultiSelectActionBar from './CwChatMessageMultiSelectActionBar'

const meta: Meta<typeof CwChatMessageMultiSelectActionBar> = {
  title: '1. Components/Chat/CwChatMessageMultiSelectActionBar',
  component: CwChatMessageMultiSelectActionBar,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '消息多选底部操作条：按选中数量派生可用批量操作（转发 / 复制 / 删除等），`count <= 0` 时全部禁用。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    messages: { control: false },
    count: { control: { type: 'number', min: 0 } },
    onAction: { control: false },
  },
  args: {
    messages: [],
    count: 2,
    onAction: () => {},
  },
  render: (args) => (
    <div className="flex h-40 flex-col justify-end">
      <CwChatMessageMultiSelectActionBar {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Disabled: Story = {
  args: { count: 0 },
}