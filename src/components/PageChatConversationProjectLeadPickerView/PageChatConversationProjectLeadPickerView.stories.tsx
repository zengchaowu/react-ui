import type { Meta, StoryObj } from '@storybook/react'
import type { ImConversationMemberProfile } from '@zengchaowu/shared/types/chat/imConversationMemberProfile'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import PageChatConversationProjectLeadPickerView from './PageChatConversationProjectLeadPickerView'

const members: ImConversationMemberProfile[] = [
  { id: 'u-agent-code', name: '代码助手', avatar: storybookChatDefaultAvatarSrc, accountKind: 'ai_agent' },
  { id: 'u-agent-doc', name: '文档助手', avatar: storybookChatDefaultAvatarSrc, accountKind: 'ai_agent' },
  { id: 'u-zhang', name: '张三', avatar: storybookChatDefaultAvatarSrc, accountKind: 'person' },
]

const meta: Meta<typeof PageChatConversationProjectLeadPickerView> = {
  title: '1. Components/Chat/PageChatConversationProjectLeadPickerView',
  component: PageChatConversationProjectLeadPickerView,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component: '项目群负责人选择页：只列出会话内的 AI 智能体成员，`canClear` 时提供「清除负责人」。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    members: { control: false },
    currentLeadUserId: { control: { type: 'text' } },
    submitting: { control: { type: 'boolean' } },
    canClear: { control: { type: 'boolean' } },
  },
  args: {
    members,
    currentLeadUserId: 'u-agent-code',
    submitting: false,
    canClear: true,
    onBack: () => {},
    onPick: () => {},
    onClear: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[24rem] overflow-hidden rounded-xl bg-[var(--bg-color-page)] shadow">
      <PageChatConversationProjectLeadPickerView {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { members: [], currentLeadUserId: null, canClear: false },
}