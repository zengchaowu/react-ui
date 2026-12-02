import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatForwardConversationPickerRow from './CwChatForwardConversationPickerRow'

const meta: Meta<typeof CwChatForwardConversationPickerRow> = {
  title: '1. Components/Chat/CwChatForwardConversationPickerRow',
  component: CwChatForwardConversationPickerRow,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '转发目标选择列表行：头像 + 会话名 + 最近时间，`selected` 展示选中态，`showBodyInsetDivider` 控制正文缩进分割线。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    name: { control: { type: 'text' } },
    time: { control: { type: 'text' } },
    avatar: { control: { type: 'text' } },
    selected: { control: { type: 'boolean' } },
    showBodyInsetDivider: { control: { type: 'boolean' } },
    onClick: { control: false },
  },
  args: {
    name: '设计评审群',
    time: '12:30',
    avatar: storybookChatDefaultAvatarSrc,
    selected: false,
    showBodyInsetDivider: true,
    onClick: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Selected: Story = {
  args: { selected: true },
}

export const NoAvatarWithDivider: Story = {
  args: { avatar: undefined, showBodyInsetDivider: false },
}