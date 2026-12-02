import type { Meta, StoryObj } from '@storybook/react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import CwChatForwardConversationPickerDialog from './CwChatForwardConversationPickerDialog'

const conversations: ChatConversation[] = [
  {
    id: 'c1',
    name: '设计评审群',
    lastMessage: '明天上午十点评审',
    timestamp: new Date(),
    memberCount: 8,
  },
  { id: 'c2', name: '张工', lastMessage: '收到，我下午处理', memberCount: 2 },
  { id: 'c3', name: '产品同步', lastMessage: '本周五发布', memberCount: 5 },
]

const meta: Meta<typeof CwChatForwardConversationPickerDialog> = {
  title: '1. Components/Chat/CwChatForwardConversationPickerDialog',
  component: CwChatForwardConversationPickerDialog,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '转发目标选择弹窗：列出可转发会话（`excludeConversationId` 排除当前会话），多选后 `onConfirm` 回传会话 id 列表。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    conversations: { control: false },
    excludeConversationId: { control: { type: 'text' } },
    close: { control: false },
    onConfirm: { control: false },
  },
  args: {
    conversations,
    excludeConversationId: 'c1',
    close: () => {},
    onConfirm: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { conversations: [] },
}