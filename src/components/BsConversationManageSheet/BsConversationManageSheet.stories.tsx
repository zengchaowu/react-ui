import type { Meta, StoryObj } from '@storybook/react'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import BsConversationManageSheet from './BsConversationManageSheet'

ensureChatKitStoryMocks()

const meta: Meta<typeof BsConversationManageSheet> = {
  title: '1. Components/Chat/BsConversationManageSheet',
  component: BsConversationManageSheet,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '会话管理 Sheet：内部按 `conversationId` 拉取会话 / 成员并复用 `BsConversationManageSettingsBody`，子页（改名 / 历史 / 邀请成员 / 负责人）走内部 stack 导航。Story 使用 mock 请求，数据为空态。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    conversationId: { control: { type: 'text' } },
    title: { control: { type: 'text' } },
    myUserId: { control: { type: 'text' } },
    mobilePageNav: { control: { type: 'boolean' } },
    layoutHost: { control: { type: 'select' }, options: ['sheet', 'dialog', 'fullscreen'] },
  },
  args: {
    conversationId: 'c1',
    title: '设计评审群',
    myUserId: 'u-me',
    mobilePageNav: false,
    layoutHost: 'dialog',
    onClose: () => {},
    onBack: () => {},
    onUpdated: () => {},
    onPrefsChanged: () => {},
    onOpenConversationHistory: () => {},
    onMessagesCleared: () => {},
    onConversationGone: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[26rem] overflow-hidden rounded-xl bg-[var(--bg-color-container)] shadow">
      <BsConversationManageSheet {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Dialog: Story = {}