import type { Meta, StoryObj } from '@storybook/react'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import PageChatConversationInviteMembersView from './PageChatConversationInviteMembersView'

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

const meta: Meta<typeof PageChatConversationInviteMembersView> = {
  title: '1. Components/Chat/PageChatConversationInviteMembersView',
  component: PageChatConversationInviteMembersView,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '会话「添加成员」页：通讯录选择 + 字母索引 + 底部提交；`excludeUserIds` 过滤已在会话内的成员，`loadContacts` 由宿主注入。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    excludeUserIds: { control: false },
    submitting: { control: { type: 'boolean' } },
    currentUserId: { control: { type: 'text' } },
    loadContacts: { control: false },
  },
  args: {
    excludeUserIds: [],
    submitting: false,
    currentUserId: 'u-me',
    loadContacts: async () => contacts,
    onBack: () => {},
    onConfirm: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[24rem] overflow-hidden rounded-xl bg-[var(--bg-color-page)] shadow">
      <PageChatConversationInviteMembersView {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = {
  args: { submitting: true },
}