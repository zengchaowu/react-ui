import type { Meta, StoryObj } from '@storybook/react'
import CwChatNewConversationDialog from './CwChatNewConversationDialog'

const meta: Meta<typeof CwChatNewConversationDialog> = {
  title: '1. Components/Chat/CwChatNewConversationDialog',
  component: CwChatNewConversationDialog,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '新建会话弹窗内容：输入对端用户 id / 手机号后提交；`onSubmit` 返回 true 时由宿主关闭弹窗（`close`），因此该组件通常放进 `CwDynamicDialog` 渲染。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    onSubmit: { control: false },
    close: { control: false },
  },
  args: {
    onSubmit: async () => true,
    close: () => {},
  },
  render: (args) => (
    <div className="w-[26rem] rounded-xl bg-[var(--bg-color-container)] p-4 shadow">
      <CwChatNewConversationDialog {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}