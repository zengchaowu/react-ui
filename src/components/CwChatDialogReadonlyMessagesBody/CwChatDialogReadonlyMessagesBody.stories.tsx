import type { Meta, StoryObj } from '@storybook/react'
import { chatReadonlyMessageActions } from '../../chatKit/lib/chatReadonlyMessageActions'
import CwChatDialogReadonlyMessagesBody from './CwChatDialogReadonlyMessagesBody'

const meta: Meta<typeof CwChatDialogReadonlyMessagesBody> = {
  title: '1. Components/Chat/CwChatDialogReadonlyMessagesBody',
  component: CwChatDialogReadonlyMessagesBody,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '只读消息体：供聊天记录面板、合并转发详情等弹层复用；`layoutLikeForwardBundle` 让全部消息左对齐，下载 / 复制动作由 `actions` 注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    messages: { control: false },
    mentionLabelResolver: { control: false },
    peerAvatarFallbackSrc: { control: { type: 'text' } },
    mediaBubbleMaxSide: { control: { type: 'number', min: 120, max: 480 } },
    listClass: { control: { type: 'text' } },
    layoutLikeForwardBundle: { control: { type: 'boolean' } },
    actions: { control: false },
  },
  args: {
    messages: [],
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