import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatViewMobileMessagesShell from './CwChatViewMobileMessagesShell'

const meta: Meta<typeof CwChatViewMobileMessagesShell> = {
  title: '1. Components/Chat/CwChatViewMobileMessagesShell',
  component: CwChatViewMobileMessagesShell,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '窄屏消息壳：`headerSlot` / `footerSlot` 包住消息列表，`shellRootClass` 与 `messagesBackgroundLayerStyle` 控制背景层；内部消息列表通过 ref 暴露给宿主做滚动控制。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    messages: { control: false },
    loading: { control: { type: 'boolean' } },
    messageListRef: { control: false },
    headerSlot: { control: false },
    footerSlot: { control: false },
    downloadByUrl: { control: false },
  },
  args: {
    messages: [],
    loading: false,
    peerAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
    downloadByUrl: async () => {},
    mediaBubbleMaxSide: 280,
    headerSlot: (
      <div className="border-b border-[var(--border-color-light)] px-3 py-2 text-sm">设计评审群</div>
    ),
    footerSlot: (
      <div className="border-t border-[var(--border-color-light)] px-3 py-2 text-xs text-[var(--text-color-secondary)]">
        输入区（由宿主注入）
      </div>
    ),
  },
  render: (args) => (
    <div className="flex h-[36rem] w-full flex-col">
      <CwChatViewMobileMessagesShell {...args} />
    </div>
  ),
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Loading: Story = {
  args: { loading: true },
}