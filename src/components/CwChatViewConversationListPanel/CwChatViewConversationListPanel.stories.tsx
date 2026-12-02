import type { Meta, StoryObj } from '@storybook/react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import CwChatViewConversationListPanel from './CwChatViewConversationListPanel'

const conversations: ChatConversation[] = [
  {
    id: 'c1',
    name: '设计评审群',
    lastMessage: '明天上午十点评审',
    timestamp: new Date(),
    unreadCount: 3,
    memberCount: 8,
  },
  { id: 'c2', name: '张工', lastMessage: '收到，我下午处理', memberCount: 2 },
]

const meta: Meta<typeof CwChatViewConversationListPanel> = {
  title: '1. Components/Chat/CwChatViewConversationListPanel',
  component: CwChatViewConversationListPanel,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '会话列表面板（不含外壳）：`showActiveSelection` 控制选中态（桌面高亮 / 窄屏不高亮），新建会话浮层事件全部由宿主回调接管。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    conversations: { control: false },
    filteredConversations: { control: false },
    listLoading: { control: { type: 'boolean' } },
    showActiveSelection: { control: { type: 'boolean' } },
    variant: { control: { type: 'select' }, options: ['desktop', 'mobile'] },
  },
  args: {
    conversationListClass: 'flex h-full min-h-0 flex-col overflow-hidden',
    conversationListContentClass: 'flex-1 overflow-y-auto',
    newConvSubmitting: false,
    newConvInlinePanel: null,
    newConvPopupPlugins: [],
    filteredConversations: conversations,
    activeId: 'c1',
    showActiveSelection: true,
    newPeerUserIdInput: '',
    onNewPeerUserIdInputChange: () => {},
    onSelectConversation: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[20rem] border-r border-[var(--border-color-light)] bg-[var(--bg-color-container)]">
      <CwChatViewConversationListPanel {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Desktop: Story = {}

export const Mobile: Story = {
  args: { variant: 'mobile', showActiveSelection: false },
}

export const Loading: Story = {
  args: { listLoading: true, filteredConversations: [] },
}

export const Empty: Story = {
  args: { filteredConversations: [], activeId: null },
}