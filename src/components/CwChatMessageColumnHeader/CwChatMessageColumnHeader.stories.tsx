import type { Meta, StoryObj } from '@storybook/react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import CwChatMessageColumnHeader from './CwChatMessageColumnHeader'

const conversation: ChatConversation = {
  id: 'c1',
  name: '设计评审群',
  memberCount: 8,
  isOnline: true,
}

const meta: Meta<typeof CwChatMessageColumnHeader> = {
  title: '1. Components/Chat/CwChatMessageColumnHeader',
  component: CwChatMessageColumnHeader,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '消息列顶栏：会话模式展示名称 / 人数与管理入口，自定义模式用 `headerTitle`；多选态切换为「已选 N 条」工具条。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    mode: { control: { type: 'select' }, options: ['conversation', 'custom', 'none'] },
    conversation: { control: false },
    headerTitle: { control: { type: 'text' } },
    showHeaderBack: { control: { type: 'boolean' } },
    showConversationManage: { control: { type: 'boolean' } },
    messageSelectionActive: { control: { type: 'boolean' } },
    navbarBackground: { control: { type: 'boolean' } },
    onBack: { control: false },
    onConversationManage: { control: false },
    onExitSelection: { control: false },
    onToggleSelectAll: { control: false },
  },
  args: {
    mode: 'conversation',
    conversation,
    showHeaderBack: false,
    showConversationManage: true,
    onConversationManage: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Conversation: Story = {}

export const WithBack: Story = {
  args: { showHeaderBack: true, onBack: () => {} },
}

export const CustomTitle: Story = {
  args: { mode: 'custom', conversation: null, headerTitle: 'AI 工作台' },
}

export const SelectionMode: Story = {
  args: {
    messageSelectionActive: true,
    selectedMessageIds: ['m1', 'm2'],
    totalMessagesCount: 12,
    onExitSelection: () => {},
    onToggleSelectAll: () => {},
  },
}