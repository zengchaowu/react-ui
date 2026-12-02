import type { Meta, StoryObj } from '@storybook/react'
import { imChatClass } from '@zengchaowu/ui-shared/constants/chat/chatViewImLayoutClassnames'
import CwChatMessageListArea from './CwChatMessageListArea'

const meta: Meta<typeof CwChatMessageListArea> = {
  title: '1. Components/Chat/CwChatMessageListArea',
  component: CwChatMessageListArea,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '消息列表区：渲染消息气泡列表与空状态 / 加载态，支持多选、长按菜单、滚动加载更早消息与壁纸背景层；消息渲染细节复用 `CwChatMessageCell`。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    messages: { control: false },
    loading: { control: { type: 'boolean' } },
    messageSelectionActive: { control: { type: 'boolean' } },
    enableMessageMultiSelect: { control: { type: 'boolean' } },
    messagesClass: { control: { type: 'text' } },
    messagesContentClass: { control: { type: 'text' } },
    layoutVariant: { control: { type: 'select' }, options: ['default', 'workspace'] },
  },
  args: {
    messages: [],
    loading: false,
    messageListRemountKey: 'story-empty',
    showPeerSender: true,
    mediaBubbleMaxSide: 280,
    narrowLayoutBreakpointPx: 768,
    alwaysFullWidthBubbles: false,
    messageSelectionActive: false,
    enableMessageMultiSelect: true,
    selectedMessageIds: [],
    messagesClass: imChatClass.chatMessages,
    messagesContentClass: imChatClass.chatMessagesContent,
    onScroll: () => {},
    onLoadOlder: () => {},
  },
  render: (args) => (
    <div className={imChatClass.chatArea}>
      <CwChatMessageListArea {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}

export const Loading: Story = {
  args: { loading: true },
}

export const WorkspaceLayout: Story = {
  args: { layoutVariant: 'workspace' },
}