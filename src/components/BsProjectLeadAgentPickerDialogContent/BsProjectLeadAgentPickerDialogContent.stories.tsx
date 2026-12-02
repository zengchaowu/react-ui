import type { Meta, StoryObj } from '@storybook/react'
import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsProjectLeadAgentPickerDialogContent from './BsProjectLeadAgentPickerDialogContent'

const members: ImConversationMemberProfile[] = [
  {
    id: 'u-agent-code',
    name: '代码助手',
    avatar: storybookChatDefaultAvatarSrc,
    accountKind: 'ai_agent',
  },
  {
    id: 'u-agent-doc',
    name: '文档助手',
    avatar: storybookChatDefaultAvatarSrc,
    accountKind: 'ai_agent',
  },
  { id: 'u-zhang', name: '张三', avatar: storybookChatDefaultAvatarSrc, accountKind: 'person' },
]

const meta: Meta<typeof BsProjectLeadAgentPickerDialogContent> = {
  title: '1. Components/Chat/BsProjectLeadAgentPickerDialogContent',
  component: BsProjectLeadAgentPickerDialogContent,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '项目负责人智能体选择：只列 `accountKind="ai_agent"` 的会话成员，`currentLeadUserId` 高亮当前负责人，可清除负责人。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    members: { control: false },
    currentLeadUserId: { control: { type: 'text' } },
    submitting: { control: { type: 'boolean' } },
    close: { control: false },
    onPick: { control: false },
    onClear: { control: false },
  },
  args: {
    members,
    currentLeadUserId: 'u-agent-code',
    submitting: false,
    close: () => {},
    onPick: () => {},
    onClear: () => {},
  },
  render: (args) => (
    <div className="w-[26rem] rounded-xl bg-[var(--bg-color-container)] p-4 shadow">
      <BsProjectLeadAgentPickerDialogContent {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const NoCurrentLead: Story = {
  args: { currentLeadUserId: null },
}

export const Submitting: Story = {
  args: { submitting: true },
}