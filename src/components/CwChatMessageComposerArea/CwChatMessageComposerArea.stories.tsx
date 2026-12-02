import type { Meta, StoryObj } from '@storybook/react'
import CwChatMessageComposerArea from './CwChatMessageComposerArea'

const meta: Meta<typeof CwChatMessageComposerArea> = {
  title: '1. Components/Chat/CwChatMessageComposerArea',
  component: CwChatMessageComposerArea,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '消息输入区：工具栏（附件 / 表情 / 通话 / 远程协助）+ 富文本编辑器；`composerVariant="workspace"` 为 Agent 式圆角卡片，`disabled` 用于无权限 / 加载中。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    disabled: { control: { type: 'boolean' } },
    showToolbar: { control: { type: 'boolean' } },
    placeholder: { control: { type: 'text' } },
    composerVariant: { control: { type: 'select' }, options: ['default', 'workspace'] },
    splitPaneComposer: { control: { type: 'boolean' } },
    showVoiceCall: { control: { type: 'boolean' } },
    showRemoteAssist: { control: { type: 'boolean' } },
    onSubmit: { control: false },
  },
  args: {
    placeholder: '输入消息…',
    showToolbar: true,
    showVoiceCall: true,
    showRemoteAssist: true,
    composerVariant: 'default',
    onToolbarTap: () => {},
    onToolbarFilesPicked: () => {},
    onSubmit: () => {},
    onStickerPick: () => {},
    onExpressionPanelOpen: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Disabled: Story = {
  args: { disabled: true },
}

export const Workspace: Story = {
  args: { composerVariant: 'workspace', composerPinTop: true },
}

export const NoToolbar: Story = {
  args: { showToolbar: false },
}