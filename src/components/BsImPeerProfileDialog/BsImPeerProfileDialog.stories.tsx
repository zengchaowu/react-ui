import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import BsImPeerProfileDialog from './BsImPeerProfileDialog'

ensureChatKitStoryMocks()

const meta: Meta<typeof BsImPeerProfileDialog> = {
  title: '1. Components/Chat/BsImPeerProfileDialog',
  component: BsImPeerProfileDialog,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          'IM 用户资料卡（弹窗内容）：`seedName` / `seedAvatar` 先展示，随后用接口数据补全；会话管理员可通过 `showRemoveMember` 移除成员。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    peerUserId: { control: { type: 'text' } },
    seedName: { control: { type: 'text' } },
    seedAvatar: { control: { type: 'text' } },
    showRemoveMember: { control: { type: 'boolean' } },
    close: { control: false },
  },
  args: {
    peerUserId: 'u-zhang',
    seedName: '张三',
    seedAvatar: storybookChatDefaultAvatarSrc,
    showRemoveMember: false,
    close: () => {},
    onStartChat: () => {},
  },
  render: (args) => (
    <div className="w-[24rem] rounded-xl bg-[var(--bg-color-container)] p-4 shadow">
      <BsImPeerProfileDialog {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const AdminView: Story = {
  args: { showRemoveMember: true },
}