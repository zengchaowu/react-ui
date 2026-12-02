import type { Meta, StoryObj } from '@storybook/react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import CwChatViewConversationListSlot from './CwChatViewConversationListSlot'

const conversations: ChatConversation[] = [
  {
    id: 'c1',
    name: '设计评审群',
    lastMessage: '明天上午十点评审，记得带上最新稿',
    timestamp: new Date(),
    unreadCount: 3,
    memberCount: 8,
    isOnline: true,
  },
  { id: 'c2', name: '张工', lastMessage: '收到，我下午处理', memberCount: 2 },
]

const baseArgs = {
  newConvSubmitting: false,
  newConvInlinePanel: null,
  newConvPopupPlugins: [],
  filteredConversations: conversations,
  listLoading: false,
  activeId: 'c1',
  newPeerUserIdInput: '',
}

const meta: Meta<typeof CwChatViewConversationListSlot> = {
  title: '1. Components/Chat/CwChatViewConversationListSlot',
  component: CwChatViewConversationListSlot,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '会话列表插槽：`variant` 区分宽屏侧栏与窄屏整页；内置新建会话浮层（Agent 选择 / 对端 id / 选人），`navBarExtraSlot` 承接顶栏右侧扩展。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    variant: { control: { type: 'select' }, options: ['desktop', 'mobile'] },
    filteredConversations: { control: false },
    newConvPopupPlugins: { control: false },
    navBarExtraSlot: { control: false },
    onSelectConversation: { control: false },
  },
  args: {
    ...baseArgs,
    variant: 'desktop',
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Desktop: Story = {}

export const Mobile: Story = {
  args: { variant: 'mobile' },
}

export const Loading: Story = {
  args: { ...baseArgs, variant: 'desktop', listLoading: true, filteredConversations: [] },
}

export const Empty: Story = {
  args: { ...baseArgs, variant: 'desktop', filteredConversations: [], activeId: null },
}