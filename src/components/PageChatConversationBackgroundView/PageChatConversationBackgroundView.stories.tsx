import type { Meta, StoryObj } from '@storybook/react'
import PageChatConversationBackgroundView from './PageChatConversationBackgroundView'

const meta: Meta<typeof PageChatConversationBackgroundView> = {
  title: '1. Components/Chat/PageChatConversationBackgroundView',
  component: PageChatConversationBackgroundView,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '会话聊天背景设置页：默认背景 / 预设色 / 自定义图片三组选择，保存与清除能力由宿主注入（dexie + storage 组装）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    conversationId: { control: { type: 'text' } },
    initialBackgroundId: { control: { type: 'text' } },
    clearCustomConversationBackground: { control: false },
    saveCustomConversationBackground: { control: false },
  },
  args: {
    conversationId: 'c1',
    initialBackgroundId: '',
    clearCustomConversationBackground: async () => {},
    saveCustomConversationBackground: async () => 'custom-1',
    onBack: () => {},
    onSaved: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[24rem] overflow-hidden rounded-xl bg-[var(--bg-color-page)] shadow">
      <PageChatConversationBackgroundView {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}