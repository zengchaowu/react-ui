import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsChatTransferMemberPickerPanel from './BsChatTransferMemberPickerPanel'

const members = [
  { userId: 'u-zhang', name: '张三', avatar: storybookChatDefaultAvatarSrc },
  { userId: 'u-li', name: '李四', avatar: storybookChatDefaultAvatarSrc },
  { userId: 'u-wang', name: '王五', avatar: storybookChatDefaultAvatarSrc },
]

const meta: Meta<typeof BsChatTransferMemberPickerPanel> = {
  title: '1. Components/Chat/BsChatTransferMemberPickerPanel',
  component: BsChatTransferMemberPickerPanel,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: '转账收款人选择：列出会话成员（排除自己），点击行回调 `onSelect`。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    layoutHost: { control: { type: 'select' }, options: ['fullscreen', 'dialog'] },
    embedded: { control: { type: 'boolean' } },
    members: { control: false },
  },
  args: {
    layoutHost: 'dialog',
    embedded: true,
    leadingNav: 'close',
    members,
    onCancel: () => {},
    onSelect: () => {},
  },
  render: (args) => (
    <div className="h-[34rem] w-[24rem] overflow-hidden rounded-xl bg-[var(--bg-color-container)] shadow">
      <BsChatTransferMemberPickerPanel {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { members: [] },
}