import type { Meta, StoryObj } from '@storybook/react'
import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsContactsMemberPickerDialog from './BsContactsMemberPickerDialog'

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

const meta: Meta<typeof BsContactsMemberPickerDialog> = {
  title: '1. Components/Chat/BsContactsMemberPickerDialog',
  component: BsContactsMemberPickerDialog,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '新建群聊弹窗：会话名称 + 成员多选（通讯录 + AI Agent），`onSubmit` 返回 true 时由宿主关闭弹窗。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    contacts: { control: false },
    aiAgents: { control: false },
    currentUserId: { control: { type: 'text' } },
    close: { control: false },
    onSubmit: { control: false },
  },
  args: {
    contacts,
    aiAgents,
    currentUserId: 'u-me',
    close: () => {},
    onSubmit: async () => true,
  },
  render: (args) => (
    <div className="w-[26rem] rounded-xl bg-[var(--bg-color-container)] p-4 shadow">
      <BsContactsMemberPickerDialog {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const WithoutAgents: Story = {
  args: { aiAgents: [] },
}