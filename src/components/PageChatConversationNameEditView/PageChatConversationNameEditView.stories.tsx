import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import PageChatConversationNameEditView from './PageChatConversationNameEditView'

const meta: Meta<typeof PageChatConversationNameEditView> = {
  title: '1. Components/Chat/PageChatConversationNameEditView',
  component: PageChatConversationNameEditView,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '会话名称编辑页：头像 + 名称输入 + 保存/取消；`readonly` 时为只读查看态，保存能力由宿主注入 `updateConversationName`。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    conversationId: { control: { type: 'text' } },
    initialName: { control: { type: 'text' } },
    avatarSrc: { control: { type: 'text' } },
    avatarText: { control: { type: 'text' } },
    readonly: { control: { type: 'boolean' } },
    updateConversationName: { control: false },
  },
  args: {
    conversationId: 'c1',
    initialName: '设计评审群',
    avatarSrc: storybookChatDefaultAvatarSrc,
    avatarText: '设',
    readonly: false,
    updateConversationName: async () => {},
    onBack: () => {},
    onSaved: () => {},
  },
  render: (args) => (
    <div className="h-[36rem] w-[24rem] overflow-hidden rounded-xl bg-[var(--bg-color-page)] shadow">
      <PageChatConversationNameEditView {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Readonly: Story = {
  args: { readonly: true },
}