import type { Meta, StoryObj } from '@storybook/react'
import type { ChatConversation } from '@zengchaowu/shared/types/im-chat'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import { ensureChatKitStoryMocks } from '../../../.storybook/chatKitStoryMocks'
import CwChatMessageColumn from './CwChatMessageColumn'

ensureChatKitStoryMocks()

const conversation: ChatConversation = {
  id: 'c1',
  name: '设计评审群',
  memberCount: 8,
  isOnline: true,
}

const meta: Meta<typeof CwChatMessageColumn> = {
  title: '1. Components/Chat/CwChatMessageColumn',
  component: CwChatMessageColumn,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '完整消息列：会话头 + 消息列表 + 输入区组合（`PageChatView` 的宽屏右栏就是它）。`headerMode` 控制顶栏形态，`composerVariant="workspace"` 为 Agent 式输入卡片。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    messages: { control: false },
    headerMode: { control: { type: 'select' }, options: ['conversation', 'custom', 'none'] },
    loading: { control: { type: 'boolean' } },
    composerVariant: { control: { type: 'select' }, options: ['default', 'workspace'] },
    showHeaderBack: { control: { type: 'boolean' } },
    showConversationManage: { control: { type: 'boolean' } },
    composerDisabled: { control: { type: 'boolean' } },
  },
  args: {
    messages: [],
    loading: false,
    headerMode: 'conversation',
    conversation,
    showHeaderBack: false,
    showConversationManage: true,
    showVoiceCall: true,
    showRemoteAssist: true,
    composerDisabled: false,
    showToolbar: true,
    mediaBubbleMaxSide: 280,
    mentionItems: [],
    peerAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
    actions: undefined,
    onSubmit: () => {},
    onToolbarTap: () => {},
    onScroll: () => {},
  },
  render: (args) => (
    <div className="flex h-[40rem] w-full min-w-0 flex-col">
      <CwChatMessageColumn {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WorkspaceComposer: Story = {
  args: { composerVariant: 'workspace', headerMode: 'custom', headerTitle: '代码助手' },
}

export const NoHeader: Story = {
  args: { headerMode: 'none' },
}