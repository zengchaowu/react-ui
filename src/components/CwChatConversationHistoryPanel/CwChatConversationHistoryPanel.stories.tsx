import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatConversationHistoryPanel from './CwChatConversationHistoryPanel'
import { chatReadonlyMessageActions } from '../../chatKit/lib/chatReadonlyMessageActions'

const meta: Meta<typeof CwChatConversationHistoryPanel> = {
  title: '1. Components/Chat/CwChatConversationHistoryPanel',
  component: CwChatConversationHistoryPanel,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '聊天记录面板：筛选条件由宿主放在外层，这里负责按 `messages` 渲染只读气泡列表与空态；@ 解析与下载动作均注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    messages: { control: false },
    mentionItems: { control: false },
    mediaBubbleMaxSide: { control: { type: 'number', min: 120, max: 480 } },
    actions: { control: false },
  },
  args: {
    messages: [],
    mentionItems: [],
    peerAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
    mediaBubbleMaxSide: 280,
    actions: chatReadonlyMessageActions,
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}