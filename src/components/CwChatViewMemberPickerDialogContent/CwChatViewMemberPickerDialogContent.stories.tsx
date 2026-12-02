import type { Meta, StoryObj } from '@storybook/react'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatViewMemberPickerDialogContent from './CwChatViewMemberPickerDialogContent'

const contacts: ImContact[] = [
  {
    id: 'contact-1',
    owner_id: 'u-me',
    peer_user_id: 'u-zhang',
    peer_display_name: '张三',
    peer_avatar: storybookChatDefaultAvatarSrc,
  },
  {
    id: 'contact-2',
    owner_id: 'u-me',
    peer_user_id: 'u-li',
    peer_display_name: '李四',
    peer_avatar: storybookChatDefaultAvatarSrc,
  },
]

const meta: Meta<typeof CwChatViewMemberPickerDialogContent> = {
  title: '1. Components/Chat/CwChatViewMemberPickerDialogContent',
  component: CwChatViewMemberPickerDialogContent,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '新建群聊弹窗内容：会话名称 + 成员多选（通讯录 + AI Agent），传入 `initialContacts` 时跳过 `loadContacts`；提交返回 true 后由宿主关闭弹窗。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    initialContacts: { control: false },
    submitting: { control: { type: 'boolean' } },
    currentUserId: { control: { type: 'text' } },
    loadContacts: { control: false },
    loadAgents: { control: false },
    close: { control: false },
    onSubmit: { control: false },
  },
  args: {
    initialContacts: contacts,
    submitting: false,
    currentUserId: 'u-me',
    close: () => {},
    onSubmit: async () => true,
    loadContacts: async () => contacts,
    loadAgents: async () => [],
    onLoaded: () => {},
    onEmpty: () => {},
  },
  render: (args) => (
    <div className="w-[26rem] rounded-xl bg-[var(--bg-color-container)] p-4 shadow">
      <CwChatViewMemberPickerDialogContent {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Submitting: Story = {
  args: { submitting: true },
}