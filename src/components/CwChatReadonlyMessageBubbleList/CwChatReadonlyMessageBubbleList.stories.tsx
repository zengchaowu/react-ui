import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatReadonlyMessageBubbleList from './CwChatReadonlyMessageBubbleList'
import { chatReadonlyMessageActions } from '../../chatKit/lib/chatReadonlyMessageActions'

const meta: Meta<typeof CwChatReadonlyMessageBubbleList> = {
  title: '1. Components/Chat/CwChatReadonlyMessageBubbleList',
  component: CwChatReadonlyMessageBubbleList,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '只读消息气泡列表（聊天记录 / 合并转发共用）：`layoutLikeForwardBundle` 让全部消息左对齐；下载 / 复制动作由 `actions` 注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    messages: { control: false },
    layoutLikeForwardBundle: { control: { type: 'boolean' } },
    mediaBubbleMaxSide: { control: { type: 'number', min: 120, max: 480 } },
    listClass: { control: { type: 'text' } },
    actions: { control: false },
  },
  args: {
    messages: [],
    peerAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
    mediaBubbleMaxSide: 280,
    layoutLikeForwardBundle: false,
    actions: chatReadonlyMessageActions,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}

export const ForwardBundleLayout: Story = {
  args: { layoutLikeForwardBundle: true },
}