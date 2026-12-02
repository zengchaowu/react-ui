import type { Meta, StoryObj } from '@storybook/react'
import type { GroupPickMember } from '@zengchaowu/shared/functions/im/imGroupPickMember'
import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsContactsMemberAddDialog from './BsContactsMemberAddDialog'

const contacts: ImContact[] = [
  {
    id: 'contact-1',
    owner_id: 'u-me',
    peer_user_id: 'u-zhang',
    peer_display_name: '张三',
    peer_avatar: storybookChatDefaultAvatarSrc,
    peer_account_kind: 'person',
  },
  {
    id: 'contact-2',
    owner_id: 'u-me',
    peer_user_id: 'u-li',
    peer_display_name: '李四',
    peer_avatar: storybookChatDefaultAvatarSrc,
    peer_account_kind: 'person',
  },
]

const aiAgents: ImAiChatAgentOption[] = [
  {
    userId: 'agent-code',
    displayName: '代码助手',
    avatarUrl: storybookChatDefaultAvatarSrc,
    bio: '擅长读写仓库代码',
    accountKind: 'ai_agent',
  },
]

const initialMembers: GroupPickMember[] = [
  { userId: 'u-zhang', label: '张三', avatarUrl: storybookChatDefaultAvatarSrc, accountKind: 'person' },
]

const meta: Meta<typeof BsContactsMemberAddDialog> = {
  title: '1. Components/Chat/BsContactsMemberAddDialog',
  component: BsContactsMemberAddDialog,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '添加成员弹窗：通讯录 + AI Agent 统一勾选（`initialMembers` 预勾选），`currentUserId` 用于过滤自己；确认后回传完整成员列表。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    contacts: { control: false },
    aiAgents: { control: false },
    initialMembers: { control: false },
    currentUserId: { control: { type: 'text' } },
    close: { control: false },
    onConfirm: { control: false },
  },
  args: {
    contacts,
    aiAgents,
    initialMembers,
    currentUserId: 'u-me',
    close: () => {},
    onConfirm: () => {},
  },
  render: (args) => (
    <div className="w-[26rem] rounded-xl bg-[var(--bg-color-container)] p-4 shadow">
      <BsContactsMemberAddDialog {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoInitialSelection: Story = {
  args: { initialMembers: [] },
}