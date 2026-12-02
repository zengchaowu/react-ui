import type { Meta, StoryObj } from '@storybook/react'
import { storybookChatDefaultAvatarSrc } from '@zengchaowu/ui-shared/storybook/chatDefaultAvatar'
import CwMemberGridCell from './CwMemberGridCell'

const meta: Meta<typeof CwMemberGridCell> = {
  title: '1. Components/Chat/CwMemberGridCell',
  component: CwMemberGridCell,
  parameters: {
    layout: 'centered',
    docs: {
      description: {
        component:
          '成员九宫格单元：成员头像 + 名称，`variant="add"` 为虚线添加格；`density` 区分会话设置（compact）与选人（comfortable）。',
      },
    },
  },
  tags: ['autodocs'],
  argTypes: {
    label: { control: { type: 'text' } },
    avatarUrl: { control: { type: 'text' } },
    selected: { control: { type: 'boolean' } },
    variant: { control: { type: 'select' }, options: ['member', 'add'] },
    disabled: { control: { type: 'boolean' } },
    density: { control: { type: 'select' }, options: ['compact', 'comfortable'] },
    lead: { control: { type: 'boolean' } },
    showLeadHoverAction: { control: { type: 'boolean' } },
    onClick: { control: false },
    onContextMenu: { control: false },
    onLeadAction: { control: false },
  },
  args: {
    label: '张三',
    avatarUrl: storybookChatDefaultAvatarSrc,
    variant: 'member',
    density: 'compact',
    selected: false,
    disabled: false,
    lead: false,
    onClick: () => {},
  },
}

export default meta
type Story = StoryObj<typeof meta>

export const Member: Story = {}

export const Selected: Story = {
  args: { selected: true },
}

export const Lead: Story = {
  args: { lead: true, showLeadHoverAction: true },
}

export const AddCell: Story = {
  args: { variant: 'add', label: undefined },
}

export const Comfortable: Story = {
  args: { density: 'comfortable' },
}

export const Disabled: Story = {
  args: { disabled: true },
}