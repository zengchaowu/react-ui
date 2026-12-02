import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import { chatReadonlyMessageActions } from '../../chatKit/lib/chatReadonlyMessageActions'
import PageChatConversationManageView from './PageChatConversationManageView'

ensureChatKitStoryMocks()

const meta: Meta<typeof PageChatConversationManageView> = {
  title: '1. Components/Chat/PageChatConversationManageView',
  component: PageChatConversationManageView,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '会话管理整页（窄屏子页）：内部按 `conversationId` 拉取会话与成员，子页（改名 / 历史 / 邀请 / 负责人）走内部 stack；`historyContext` 透传给聊天记录页。Story 使用 mock 请求，数据为空态。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    conversationId: { control: { type: 'text' } },
    title: { control: { type: 'text' } },
    myUserId: { control: { type: 'text' } },
    historyContext: { control: false },
  },
  args: {
    conversationId: 'c1',
    title: '设计评审群',
    myUserId: 'u-me',
    historyContext: {
      messages: [],
      peerAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
      actions: chatReadonlyMessageActions,
    },
    onBack: () => {},
    onUpdated: () => {},
    onPrefsChanged: () => {},
    onOpenConversationHistory: () => {},
    onMessagesCleared: () => {},
    onConversationGone: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[26rem] overflow-hidden rounded-xl bg-[var(--bg-color-page)] shadow">
      <PageChatConversationManageView {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}