import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatForwardBundleDetailDialog from './CwChatForwardBundleDetailDialog'
import { chatReadonlyMessageActions } from '../../chatKit/lib/chatReadonlyMessageActions'

const meta: Meta<typeof CwChatForwardBundleDetailDialog> = {
  title: '1. Components/Chat/CwChatForwardBundleDetailDialog',
  component: CwChatForwardBundleDetailDialog,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '合并转发详情弹窗：按 `items` 分组渲染历史消息（发件人 + 时间 + 只读气泡），下载 / 复制动作由 `actions` 注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    items: { control: false },
    mediaBubbleMaxSide: { control: { type: 'number', min: 120, max: 480 } },
    actions: { control: false },
  },
  args: {
    items: [],
    peerAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
    mediaBubbleMaxSide: 280,
    actions: chatReadonlyMessageActions,
    close: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}