import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwChatShellMineTabbarIcon from './CwChatShellMineTabbarIcon'
import type { ChatShellTabbarItem } from './types'

const mineItem: ChatShellTabbarItem = {
  key: 'mine',
  label: '我的',
  icon: 'common--user--user-line',
  iconName: 'common--user--user-line',
  useMineAvatar: true,
}

const meta: Meta<typeof CwChatShellMineTabbarIcon> = {
  title: '1. Components/Chat/CwChatShellMineTabbarIcon',
  component: CwChatShellMineTabbarIcon,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '壳层「我的」底栏项：把 mine 头像配置与连接状态圆点透传给 `CwChatShellTabbarIcon`，用于替代普通图标。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    item: { control: false },
    active: { control: { type: 'boolean' } },
    iconStyles: { control: false },
    mineAvatarSrc: { control: { type: 'text' } },
    mineAvatarText: { control: { type: 'text' } },
    mineAvatarFallbackSrc: { control: { type: 'text' } },
    mineAvatarLoading: { control: { type: 'boolean' } },
    connDotState: {
      control: { type: 'select' },
      options: ['connected', 'connecting', 'disconnected', 'muted'],
    },
    connDotTitle: { control: { type: 'text' } },
  },
  args: {
    item: mineItem,
    active: false,
    iconStyles: { size: 1.25 },
    mineAvatarSrc: '',
    mineAvatarText: '我',
    mineAvatarFallbackSrc: storybookChatDefaultAvatarSrc,
    mineAvatarLoading: false,
    connDotState: 'connected',
    connDotTitle: '在线',
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Active: Story = {
  args: { active: true },
}

export const Offline: Story = {
  args: { connDotState: 'disconnected', connDotTitle: '未连接' },
}