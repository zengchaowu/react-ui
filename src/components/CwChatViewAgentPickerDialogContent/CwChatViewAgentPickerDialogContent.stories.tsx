import type { Meta, StoryObj } from '@storybook/react'
import type { ImAiChatAgentOption } from '@zengchaowu/shared/types/im-ai-agent'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatViewAgentPickerDialogContent from './CwChatViewAgentPickerDialogContent'

const agents: ImAiChatAgentOption[] = [
  {
    userId: 'agent-code',
    displayName: '代码助手',
    avatarUrl: storybookChatDefaultAvatarSrc,
    bio: '擅长读写仓库代码、执行命令',
    accountKind: 'agent',
  },
  {
    userId: 'agent-doc',
    displayName: '文档助手',
    avatarUrl: storybookChatDefaultAvatarSrc,
    bio: '整理需求、生成说明文档',
    accountKind: 'agent',
  },
]

const meta: Meta<typeof CwChatViewAgentPickerDialogContent> = {
  title: '1. Components/Chat/CwChatViewAgentPickerDialogContent',
  component: CwChatViewAgentPickerDialogContent,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '新建会话的 Agent 选择弹窗内容：`loadAgents` 由站点注入（拉取 + 映射），加载完成后回调 `onLoaded`；列表为空时回调 `onEmpty` 由父级关闭弹窗。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    submitting: { control: { type: 'boolean' } },
    loadAgents: { control: false },
    onLoaded: { control: false },
    onEmpty: { control: false },
    onPick: { control: false },
  },
  args: {
    submitting: false,
    loadAgents: async () => agents,
    onLoaded: () => {},
    onEmpty: () => {},
    onPick: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Empty: Story = {
  args: { loadAgents: async () => [] },
}

export const Submitting: Story = {
  args: { submitting: true },
}