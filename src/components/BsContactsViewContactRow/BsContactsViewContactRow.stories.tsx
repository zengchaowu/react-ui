import type { Meta, StoryObj } from '@storybook/react'
import type { ImContact } from '@zengchaowu/shared/types/im-contact'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import BsContactsViewContactRow from './BsContactsViewContactRow'

const contact: ImContact = {
  id: 'contact-1',
  owner_id: 'u-me',
  peer_user_id: 'u-zhang',
  peer_display_name: '张三',
  peer_avatar: storybookChatDefaultAvatarSrc,
}

const meta: Meta<typeof BsContactsViewContactRow> = {
  title: '1. Components/Chat/BsContactsViewContactRow',
  component: BsContactsViewContactRow,
  parameters: {
    layout: 'fullscreen',
    docs: {
      description: {
        component:
          '通讯录联系人行：`contact` 提供数据，`label` 为展示名；多选模式用 `showSelectIndicator` 展示勾选，`density="compact"` 用于会话设置添加成员。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    contact: { control: false },
    label: { control: { type: 'text' } },
    avatarUrl: { control: { type: 'text' } },
    selected: { control: { type: 'boolean' } },
    showSelectIndicator: { control: { type: 'boolean' } },
    density: { control: { type: 'select' }, options: ['default', 'compact'] },
    onClick: { control: false },
  },
  args: {
    contact,
    label: '张三',
    avatarUrl: storybookChatDefaultAvatarSrc,
    selected: false,
    showSelectIndicator: true,
    density: 'default',
    onClick: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Default: Story = {}

export const Selected: Story = {
  args: { selected: true },
}

export const Compact: Story = {
  args: { density: 'compact', showSelectIndicator: false },
}