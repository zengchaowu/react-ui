import type { Meta, StoryObj } from '@storybook/react'
import CwChatShellDesktopDownloadEntry from './CwChatShellDesktopDownloadEntry'

const meta: Meta<typeof CwChatShellDesktopDownloadEntry> = {
  title: '1. Components/Chat/CwChatShellDesktopDownloadEntry',
  component: CwChatShellDesktopDownloadEntry,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '宽屏侧栏底部的桌面客户端下载入口：`platformLabel` 为空时回退 i18n 文案，`busy` 时禁用并展示 loading。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    platformLabel: { control: { type: 'text' } },
    busy: { control: { type: 'boolean' } },
    onClick: { control: false },
  },
  args: {
    platformLabel: 'Windows',
    busy: false,
    onClick: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Busy: Story = {
  args: { busy: true },
}

export const NoPlatformLabel: Story = {
  args: { platformLabel: '' },
}