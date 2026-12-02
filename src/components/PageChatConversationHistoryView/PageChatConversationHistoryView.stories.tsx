import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import { chatReadonlyMessageActions } from '../../chatKit/lib/chatReadonlyMessageActions'
import PageChatConversationHistoryView from './PageChatConversationHistoryView'

const meta: Meta<typeof PageChatConversationHistoryView> = {
  title: '1. Components/Chat/PageChatConversationHistoryView',
  component: PageChatConversationHistoryView,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '聊天记录页：顶栏返回 + 筛选字段（宿主外层）+ 只读消息列表；`ChatConversationHistoryContext` 即本组件的 props 类型，便于弹层复用。',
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
    onBack: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[26rem] overflow-hidden rounded-xl bg-[var(--bg-color-page)] shadow">
      <PageChatConversationHistoryView {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Empty: Story = {}