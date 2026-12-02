import type { Meta, StoryObj } from '@storybook/react'
import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsConversationManageSettingsBody from './BsConversationManageSettingsBody'

const members: ImConversationMemberProfile[] = [
  { id: 'u-me', name: '我', avatar: storybookChatDefaultAvatarSrc },
  { id: 'u-zhang', name: '张三', avatar: storybookChatDefaultAvatarSrc },
  { id: 'u-agent', name: '代码助手', avatar: storybookChatDefaultAvatarSrc, accountKind: 'ai_agent' },
]

const meta: Meta<typeof BsConversationManageSettingsBody> = {
  title: '1. Components/Chat/BsConversationManageSettingsBody',
  component: BsConversationManageSettingsBody,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '会话设置面板主体：成员九宫格（含搜索 / 添加成员）、会话名称、聊天背景、历史记录与置顶 / 免打扰 / 清空 / 退出等入口；所有动作由宿主注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    loading: { control: { type: 'boolean' } },
    pinned: { control: { type: 'boolean' } },
    muted: { control: { type: 'boolean' } },
    isAdmin: { control: { type: 'boolean' } },
    conversationDisplayName: { control: { type: 'text' } },
    memberCount: { control: { type: 'number' } },
    filteredMembers: { control: false },
    linkedProject: { control: false },
  },
  args: {
    loading: false,
    memberCount: 8,
    showMemberSearch: true,
    memberSearchQuery: '',
    memberSearchActive: false,
    filteredMembers: members,
    showAddMemberInGrid: true,
    clearingMessages: false,
    pinned: true,
    muted: false,
    isAdmin: true,
    conversationDisplayName: '设计评审群',
    myUserId: 'u-me',
    linkedProject: null,
    linkedCodeOwnerDisplay: '',
    linkedCodeLeadDisplay: '',
    canEditProjectLead: false,
    showLinkedProjectLocalPath: false,
    onMemberSearchQueryChange: () => {},
    onOpenInviteMember: () => {},
    onOpenMemberProfile: () => {},
    onOpenConversationNameEdit: () => {},
    onOpenConversationHistory: () => {},
    onOpenChatBackground: () => {},
    onPinnedSwitch: () => {},
    onMutedSwitch: () => {},
    onClearAllMessages: () => {},
    onLeaveConversation: () => {},
    onDeleteConversation: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = {
  args: { loading: true },
}

export const MemberSearch: Story = {
  args: { memberSearchActive: true, memberSearchQuery: '张' },
}

export const NonAdmin: Story = {
  args: { isAdmin: false, showAddMemberInGrid: false, canEditProjectLead: false },
}